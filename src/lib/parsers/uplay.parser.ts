import { ParserInfo, GenericParser, ParsedData } from "../../models";
import { APP } from "../../variables";
import * as crypto from "crypto";
import { spawn } from "child_process";
import * as fs from "fs-extra";
import * as yaml from "js-yaml";
import Registry from "winreg";
import * as path from "path";
import * as os from "os";

const DEFAULT_UBISOFT_DIR = "C:\\Program Files (x86)\\Ubisoft";
const UPLAY_POWERSHELL_EXE =
  "C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
const VDAT_KEY_ID_RE = /^[a-zA-Z0-9]{32}$/;
const MAX_DPAPI_KEY_BYTES = 16 * 1024;
const CONFIG_FILENAMES = ["configurations.vdat", "configurations"] as const;

type ProtobufField =
  | {
      fieldNumber: number;
      wireType: 0;
      varint: bigint;
    }
  | {
      fieldNumber: number;
      wireType: 1 | 2 | 5;
      bytes: Buffer;
    };

export interface VdatEnvelope {
  version: number;
  algorithm: number;
  keyId: string;
  nonce: Buffer;
  tag: Buffer;
  ciphertext: Buffer;
}

function readVarint(
  buf: Buffer,
  offset: number,
): { value: bigint; nextOffset: number } {
  let result = 0n;
  let shift = 0n;
  let pos = offset;
  while (pos < buf.length) {
    if (shift >= 70n) {
      throw new Error("Protobuf varint exceeds 64 bits");
    }
    const byte = buf[pos++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result, nextOffset: pos };
    }
    shift += 7n;
  }
  throw new Error("Unexpected end of protobuf buffer while reading varint");
}

function readProtobufFields(buf: Buffer): ProtobufField[] {
  const fields: ProtobufField[] = [];
  let pos = 0;
  while (pos < buf.length) {
    const tagRes = readVarint(buf, pos);
    pos = tagRes.nextOffset;
    const fieldNumber = Number(tagRes.value >> 3n);
    const wireType = Number(tagRes.value & 7n);
    if (fieldNumber <= 0) {
      throw new Error(`Invalid protobuf field number: ${fieldNumber}`);
    }
    if (wireType === 0) {
      const valRes = readVarint(buf, pos);
      pos = valRes.nextOffset;
      fields.push({ fieldNumber, wireType, varint: valRes.value });
    } else if (wireType === 1) {
      if (pos + 8 > buf.length) {
        throw new Error(
          "Unexpected end of protobuf buffer while reading 64-bit field",
        );
      }
      fields.push({ fieldNumber, wireType, bytes: buf.subarray(pos, pos + 8) });
      pos += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(buf, pos);
      pos = lenRes.nextOffset;
      if (lenRes.value > BigInt(buf.length - pos)) {
        throw new Error(
          "Protobuf length-delimited field exceeds buffer bounds",
        );
      }
      const len = Number(lenRes.value);
      fields.push({
        fieldNumber,
        wireType,
        bytes: buf.subarray(pos, pos + len),
      });
      pos += len;
    } else if (wireType === 5) {
      if (pos + 4 > buf.length) {
        throw new Error(
          "Unexpected end of protobuf buffer while reading 32-bit field",
        );
      }
      fields.push({ fieldNumber, wireType, bytes: buf.subarray(pos, pos + 4) });
      pos += 4;
    } else {
      throw new Error(`Unsupported protobuf wire type: ${wireType}`);
    }
  }
  return fields;
}

export function resolveUPlayConfigPath(
  uplayDir?: string,
  localAppData: string = process.env.LOCALAPPDATA ||
    path.join(os.homedir(), "AppData", "Local"),
  existsSync: (p: string) => boolean = fs.existsSync,
): string | undefined {
  const overrideDir = typeof uplayDir === "string" ? uplayDir.trim() : "";
  const rawRoots = overrideDir
    ? [
        overrideDir,
        path.join(overrideDir, "Ubisoft Game Launcher"),
        path.join(localAppData, "Ubisoft Game Launcher"),
      ]
    : [
        path.join(localAppData, "Ubisoft Game Launcher"),
        path.join(DEFAULT_UBISOFT_DIR, "Ubisoft Game Launcher"),
      ];

  const seen = new Set<string>();
  const roots: string[] = [];
  for (const root of rawRoots) {
    if (!root) continue;
    const normalized = path.normalize(root).replace(/[\\/]+$/, "");
    if (!seen.has(normalized)) {
      seen.add(normalized);
      roots.push(root);
    }
  }

  for (const root of roots) {
    for (const filename of CONFIG_FILENAMES) {
      const candidate = path.join(root, "cache", "configuration", filename);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

export function parseVdatEnvelope(buffer: Buffer): VdatEnvelope {
  let envelopeBytes: Buffer | undefined;
  for (const field of readProtobufFields(buffer)) {
    if (field.fieldNumber === 1 && field.wireType === 2) {
      envelopeBytes = field.bytes;
    }
  }
  if (!envelopeBytes) {
    throw new Error("Invalid configurations.vdat: missing outer envelope");
  }

  let headerBytes: Buffer | undefined;
  let ciphertext: Buffer | undefined;
  for (const field of readProtobufFields(envelopeBytes)) {
    if (field.fieldNumber === 1 && field.wireType === 2) {
      headerBytes = field.bytes;
    } else if (field.fieldNumber === 2 && field.wireType === 2) {
      ciphertext = field.bytes;
    }
  }
  if (!headerBytes) {
    throw new Error("Invalid configurations.vdat: missing envelope header");
  }
  if (ciphertext === undefined) {
    throw new Error("Invalid configurations.vdat: missing ciphertext");
  }

  let version: number | undefined;
  let cryptoInfoBytes: Buffer | undefined;
  for (const field of readProtobufFields(headerBytes)) {
    if (field.fieldNumber === 1 && field.wireType === 0) {
      version = Number(field.varint);
    } else if (field.fieldNumber === 2 && field.wireType === 2) {
      cryptoInfoBytes = field.bytes;
    }
  }
  if (version !== 1) {
    throw new Error(
      `Unsupported configurations.vdat version: ${version ?? "missing"}`,
    );
  }
  if (!cryptoInfoBytes) {
    throw new Error("Invalid configurations.vdat: missing crypto info");
  }

  let algorithm: number | undefined;
  let keyId: string | undefined;
  let nonce: Buffer | undefined;
  let tag: Buffer | undefined;
  for (const field of readProtobufFields(cryptoInfoBytes)) {
    if (field.fieldNumber === 1 && field.wireType === 0) {
      algorithm = Number(field.varint);
    } else if (field.fieldNumber === 2 && field.wireType === 2) {
      keyId = field.bytes.toString("utf8");
    } else if (field.fieldNumber === 3 && field.wireType === 2) {
      nonce = field.bytes;
    } else if (field.fieldNumber === 4 && field.wireType === 2) {
      tag = field.bytes;
    }
  }
  if (algorithm !== 1) {
    throw new Error(
      `Unsupported configurations.vdat cipher algorithm: ${algorithm ?? "missing"}`,
    );
  }
  if (!keyId || !VDAT_KEY_ID_RE.test(keyId)) {
    throw new Error("Invalid configurations.vdat: invalid key ID");
  }
  if (!nonce || nonce.length !== 12) {
    throw new Error(
      `Invalid configurations.vdat: expected 12-byte nonce, got ${nonce ? nonce.length : 0}`,
    );
  }
  if (!tag || tag.length !== 16) {
    throw new Error(
      `Invalid configurations.vdat: expected 16-byte auth tag, got ${tag ? tag.length : 0}`,
    );
  }

  return {
    version,
    algorithm,
    keyId,
    nonce,
    tag,
    ciphertext,
  };
}

export async function unprotectDpapiKey(keyPath: string): Promise<Buffer> {
  const psCommand =
    "$ErrorActionPreference = 'Stop'; " +
    "Add-Type -AssemblyName System.Security; " +
    "$bytes = [System.IO.File]::ReadAllBytes($env:SRM_DPAPI_KEY_PATH); " +
    "$plain = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Console]::Write([Convert]::ToBase64String($plain))";

  const { stdout, stderr, code } = await new Promise<{
    stdout: string;
    stderr: string;
    code: number;
  }>((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        psCommand,
      ],
      {
        windowsHide: true,
        shell: false,
        env: {
          ...process.env,
          SRM_DPAPI_KEY_PATH: keyPath,
        },
      },
    );
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    child.on("error", reject);
    child.on("close", (exitCode) =>
      resolve({
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
        code: exitCode ?? -1,
      }),
    );
    child.stdin?.end();
  });

  const text = stdout.replace(/^\uFEFF/, "").trim();
  if (code !== 0 || !text) {
    throw new Error(
      `Failed to unprotect Ubisoft Connect DPAPI key: ${stderr.trim() || `PowerShell exited with code ${code}`}`,
    );
  }
  if (!/^[A-Za-z0-9+/]+=*$/.test(text)) {
    throw new Error(
      "Failed to unprotect Ubisoft Connect DPAPI key: unexpected output format",
    );
  }
  const key = Buffer.from(text, "base64");
  if (key.length !== 32) {
    throw new Error(
      `Invalid Ubisoft Connect AES key length: expected 32 bytes, got ${key.length}`,
    );
  }
  return key;
}

export async function decryptVdat(
  configPath: string,
  options?: {
    localAppData?: string;
    unprotectKey?: (keyPath: string) => Promise<Buffer>;
  },
): Promise<Buffer> {
  const raw = await fs.readFile(configPath);
  const envelope = parseVdatEnvelope(raw);

  const localAppData =
    options?.localAppData ??
    (process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"));
  const siblingStoreDir = path.resolve(
    path.dirname(configPath),
    "..",
    "..",
    "store",
  );
  const fallbackStoreDir = path.join(
    localAppData,
    "Ubisoft Game Launcher",
    "store",
  );

  const candidateKeyPaths = [
    path.join(siblingStoreDir, `${envelope.keyId}.bin`),
  ];
  const fallbackKeyPath = path.join(fallbackStoreDir, `${envelope.keyId}.bin`);
  if (
    path.normalize(fallbackKeyPath) !== path.normalize(candidateKeyPaths[0])
  ) {
    candidateKeyPaths.push(fallbackKeyPath);
  }

  const keyPath = candidateKeyPaths.find((p) => fs.existsSync(p));
  if (!keyPath) {
    throw new Error(
      `Missing Ubisoft Connect DPAPI key file (${envelope.keyId}.bin) in store directory`,
    );
  }

  const stat = await fs.stat(keyPath);
  if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_DPAPI_KEY_BYTES) {
    throw new Error(
      `Invalid Ubisoft Connect DPAPI key file size (${stat.size} bytes): ${keyPath}`,
    );
  }

  const unprotect = options?.unprotectKey ?? unprotectDpapiKey;
  const key = await unprotect(keyPath);
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error(
      `Invalid Ubisoft Connect AES key length: expected 32 bytes, got ${Buffer.isBuffer(key) ? key.length : 0}`,
    );
  }

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, envelope.nonce);
  decipher.setAuthTag(envelope.tag);
  try {
    return Buffer.concat([
      decipher.update(envelope.ciphertext),
      decipher.final(),
    ]);
  } catch (err) {
    throw new Error(
      `Failed to decrypt configurations.vdat: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function extractRootYaml(yamlText: string): any | null {
  const game: string[] = ["root:"];
  let end = false;
  for (const line of yamlText.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (line.startsWith("localizations:")) {
      end = true;
      continue;
    }
    if (line.trim() === "root:") {
      end = false;
      continue;
    }
    if (!end && line.startsWith("  ") && !line.includes("sort_string:")) {
      game.push(line);
    }
  }
  if (game.length <= 1) {
    return null;
  }
  try {
    return yaml.load(game.join("\n"), { json: true });
  } catch {
    return null;
  }
}

export function parseUPlayConfigurations(
  configBuffer: Buffer,
  installDirDict: Record<string, string>,
): ParsedData {
  const parsedData: ParsedData = {
    executableLocation: UPLAY_POWERSHELL_EXE,
    success: [],
    failed: [],
  };

  for (const outerField of readProtobufFields(configBuffer)) {
    if (outerField.fieldNumber !== 1 || outerField.wireType !== 2) {
      continue;
    }

    let uplayId: string | undefined;
    let installId: string | undefined;
    let yamlText: string | undefined;

    for (const field of readProtobufFields(outerField.bytes)) {
      if (field.fieldNumber === 1 && field.wireType === 0) {
        if (field.varint > 0n) {
          uplayId = field.varint.toString();
        }
      } else if (field.fieldNumber === 2 && field.wireType === 0) {
        if (field.varint > 0n) {
          installId = field.varint.toString();
        }
      } else if (field.fieldNumber === 3 && field.wireType === 2) {
        yamlText = field.bytes.toString("utf8");
      }
    }

    if (!yamlText) {
      continue;
    }

    const gameParsed = extractRootYaml(yamlText);
    const item = gameParsed?.root;
    if (!item || !item.start_game || item.third_party_platform) {
      continue;
    }

    const basePath =
      (item.start_game.offline || item.start_game.online)?.executables?.[0]
        ?.path?.relative ??
      item.start_game.online?.executables?.[0]?.path?.relative;
    const appId = uplayId || installId;
    const installDir =
      (uplayId ? installDirDict[uplayId] : undefined) ||
      (installId ? installDirDict[installId] : undefined);
    const gameTitle = item.installer?.game_identifier;

    if (gameTitle && appId && installDir && basePath) {
      parsedData.success.push({
        extractedTitle: String(gameTitle),
        extractedAppId: appId,
        launchOptions: `-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/${appId}\\""`,
        filePath: path.join(installDir, String(basePath)),
      });
    }
  }

  return parsedData;
}

export class UPlayParser implements GenericParser {
  private get lang() {
    return APP.lang.uplayParser;
  }

  private processRegKey(key: any) {
    return new Promise((resolve) => {
      const id = path.basename(key.key);
      key.get("InstallDir", (err: string, installDir: any) => {
        resolve({
          id,
          installDir: installDir ? installDir.value : "",
        });
      });
    });
  }

  private getRegInstalled() {
    return new Promise<{ [key: string]: string }>((resolve, reject) => {
      const reg = new Registry({
        hive: Registry.HKLM,
        arch: "x86",
        key: "\\SOFTWARE\\Ubisoft\\Launcher\\Installs",
      });
      reg.keys((err: Error, keys: any[]) => {
        if (err) {
          return reject(err);
        }
        if (keys) {
          const promiseArr = keys.map((key: any) => this.processRegKey(key));
          Promise.all(promiseArr).then((resultsArray) => {
            const out: { [k: string]: string } = {};
            resultsArray.forEach((item: any) => {
              if (item.installDir) {
                out[String(item.id)] = item.installDir;
              }
            });
            return resolve(out);
          });
        } else {
          return resolve({});
        }
      });
    });
  }

  getParserInfo(): ParserInfo {
    return {
      title: "UPlay",
      info: this.lang.docs__md.self.join(""),
      inputs: {
        uplayDir: {
          label: this.lang.uplayDirTitle,
          placeholder: this.lang.uplayDirPlaceholder[APP.osType],
          inputType: "dir",
          info: this.lang.docs__md.input.join(""),
        },
        uplayLauncherMode: {
          label: this.lang.launcherModeInputTitle,
          inputType: "toggle",
          info: this.lang.docs__md.input.join(""),
        },
      },
    };
  }

  execute(
    directories: string[],
    inputs: { [key: string]: any },
    cache?: { [key: string]: any },
  ) {
    return new Promise<ParsedData>(async (resolve, reject) => {
      if (os.type() !== "Windows_NT") {
        return reject(this.lang.errors.uplayNotCompatible);
      }

      const localAppData =
        process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
      const configPath = resolveUPlayConfigPath(inputs.uplayDir, localAppData);
      if (!configPath) {
        return reject(this.lang.errors.uplayNotInstalled);
      }

      try {
        const [installDirDict, configBuffer] = await Promise.all([
          this.getRegInstalled(),
          configPath.toLowerCase().endsWith(".vdat")
            ? decryptVdat(configPath, { localAppData })
            : fs.readFile(configPath),
        ]);
        return resolve(parseUPlayConfigurations(configBuffer, installDirDict));
      } catch (err) {
        return reject(
          this.lang.errors.fatalError__i.interpolate({ error: err }),
        );
      }
    });
  }
}
