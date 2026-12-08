import { afterAll, describe, expect, it } from "vitest";
import * as crypto from "crypto";
import { spawnSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  decryptVdat,
  parseUPlayConfigurations,
  parseVdatEnvelope,
  resolveUPlayConfigPath,
} from "../../src/lib/parsers/uplay.parser";
import { tempDir } from "../helpers/fixtures";

// Minimal protobuf wire-format encoders for building test fixtures.
function encodeVarint(value: number | bigint): Buffer {
  let n = typeof value === "bigint" ? value : BigInt(value);
  const bytes: number[] = [];
  do {
    let byte = Number(n & 0x7fn);
    n >>= 7n;
    if (n > 0n) byte |= 0x80;
    bytes.push(byte);
  } while (n > 0n);
  return Buffer.from(bytes);
}

function encodeVarintField(
  fieldNumber: number,
  value: number | bigint,
): Buffer {
  const tag = encodeVarint((BigInt(fieldNumber) << 3n) | 0n);
  return Buffer.concat([tag, encodeVarint(value)]);
}

function encodeBytesField(fieldNumber: number, data: Buffer | string): Buffer {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  const tag = encodeVarint((BigInt(fieldNumber) << 3n) | 2n);
  return Buffer.concat([tag, encodeVarint(buf.length), buf]);
}

function encodeConfigEntry(
  uplayId: number,
  installId: number,
  yamlContent: string,
): Buffer {
  const entry = Buffer.concat([
    encodeVarintField(1, uplayId),
    encodeVarintField(2, installId),
    encodeBytesField(3, yamlContent),
  ]);
  return encodeBytesField(1, entry);
}

function buildVdatBuffer(opts: {
  version?: number;
  algorithm?: number;
  keyId: string;
  nonce: Buffer;
  tag: Buffer;
  ciphertext: Buffer;
}): Buffer {
  const cryptoInfo = Buffer.concat([
    ...(opts.algorithm !== undefined
      ? [encodeVarintField(1, opts.algorithm)]
      : []),
    encodeBytesField(2, opts.keyId),
    encodeBytesField(3, opts.nonce),
    encodeBytesField(4, opts.tag),
  ]);
  const header = Buffer.concat([
    ...(opts.version !== undefined ? [encodeVarintField(1, opts.version)] : []),
    encodeBytesField(2, cryptoInfo),
  ]);
  const envelope = Buffer.concat([
    encodeBytesField(1, header),
    encodeBytesField(2, opts.ciphertext),
  ]);
  return encodeBytesField(1, envelope);
}

function encryptAsVdat(
  plaintext: Buffer,
  key: Buffer,
  keyId: string,
): { vdat: Buffer; nonce: Buffer; tag: Buffer } {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const vdat = buildVdatBuffer({
    version: 1,
    algorithm: 1,
    keyId,
    nonce,
    tag,
    ciphertext,
  });
  return { vdat, nonce, tag };
}

function makeGameYaml(opts: {
  title: string;
  exe: string;
  mode?: "offline" | "online";
  thirdParty?: boolean;
  includeSortString?: boolean;
  includeLocalizations?: boolean;
}): string {
  const mode = opts.mode ?? "online";
  const lines = [
    "version: 2.0",
    "root:",
    `  name: ${opts.title}`,
    ...(opts.thirdParty ? ["  third_party_platform:", "    name: steam"] : []),
    "  start_game:",
    `    ${mode}:`,
    "      executables:",
    "        - path:",
    `            relative: ${opts.exe}`,
    "  installer:",
    `    game_identifier: ${opts.title}`,
    ...(opts.includeSortString
      ? ["  sort_string: bad: unquoted: yaml: value"]
      : []),
    ...(opts.includeLocalizations
      ? [
          "localizations:",
          "  default:",
          "    bad_key: [unclosed bracket",
          "    game_identifier: Wrong Localized Name",
        ]
      : []),
  ];
  return lines.join("\n") + "\n";
}

function writeFile(filePath: string, content: Buffer | string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

describe("UPlay parser: resolveUPlayConfigPath", () => {
  const root = tempDir("uplay-resolve");
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it("prefers configurations.vdat over legacy configurations in the same root", () => {
    const localAppData = path.join(root, "both-local");
    const cfgDir = path.join(
      localAppData,
      "Ubisoft Game Launcher",
      "cache",
      "configuration",
    );
    const legacy = path.join(cfgDir, "configurations");
    const vdat = path.join(cfgDir, "configurations.vdat");
    writeFile(legacy, "legacy");
    writeFile(vdat, "vdat");

    expect(resolveUPlayConfigPath(undefined, localAppData)).toBe(vdat);
  });

  it("falls back to legacy configurations when configurations.vdat is absent", () => {
    const localAppData = path.join(root, "legacy-only");
    const legacy = path.join(
      localAppData,
      "Ubisoft Game Launcher",
      "cache",
      "configuration",
      "configurations",
    );
    writeFile(legacy, "legacy");

    expect(resolveUPlayConfigPath("", localAppData)).toBe(legacy);
  });

  it("honors uplayDir pointed at the parent Ubisoft directory over localAppData", () => {
    const localAppData = path.join(root, "parent-override-local");
    const overrideParent = path.join(root, "parent-override-custom");
    const localVdat = path.join(
      localAppData,
      "Ubisoft Game Launcher",
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const overrideVdat = path.join(
      overrideParent,
      "Ubisoft Game Launcher",
      "cache",
      "configuration",
      "configurations.vdat",
    );
    writeFile(localVdat, "local");
    writeFile(overrideVdat, "override");

    expect(resolveUPlayConfigPath(overrideParent, localAppData)).toBe(
      overrideVdat,
    );
  });

  it("honors uplayDir pointed directly at Ubisoft Game Launcher", () => {
    const localAppData = path.join(root, "direct-override-local");
    const launcherDir = path.join(
      root,
      "direct-override-custom",
      "Ubisoft Game Launcher",
    );
    const localVdat = path.join(
      localAppData,
      "Ubisoft Game Launcher",
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const directVdat = path.join(
      launcherDir,
      "cache",
      "configuration",
      "configurations.vdat",
    );
    writeFile(localVdat, "local");
    writeFile(directVdat, "direct");

    expect(resolveUPlayConfigPath(launcherDir, localAppData)).toBe(directVdat);
  });

  it("returns undefined when no configuration cache exists", () => {
    const emptyLocal = path.join(root, "absent-local");
    const emptyOverride = path.join(root, "absent-override");
    expect(
      resolveUPlayConfigPath(emptyOverride, emptyLocal, () => false),
    ).toBeUndefined();
  });
});

describe("UPlay parser: parseVdatEnvelope & decryptVdat", () => {
  const root = tempDir("uplay-vdat");
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  const validKeyId = "AbCdEf0123456789AbCdEf0123456789";

  it("parses and decrypts a valid AES-256-GCM VDAT envelope", async () => {
    const launcherRoot = path.join(root, "valid-install");
    const vdatPath = path.join(
      launcherRoot,
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const storeKeyPath = path.join(launcherRoot, "store", `${validKeyId}.bin`);
    const key = crypto.randomBytes(32);
    const plaintext = encodeConfigEntry(
      5059,
      5059,
      makeGameYaml({ title: "Trackmania", exe: "Trackmania.exe" }),
    );
    const { vdat, nonce, tag } = encryptAsVdat(plaintext, key, validKeyId);
    writeFile(vdatPath, vdat);
    writeFile(storeKeyPath, Buffer.from("dpapi-protected-placeholder"));

    const envelope = parseVdatEnvelope(vdat);
    expect(envelope.version).toBe(1);
    expect(envelope.algorithm).toBe(1);
    expect(envelope.keyId).toBe(validKeyId);
    expect(envelope.nonce).toEqual(nonce);
    expect(envelope.tag).toEqual(tag);

    let receivedKeyPath = "";
    const decrypted = await decryptVdat(vdatPath, {
      localAppData: path.join(root, "unused-local"),
      unprotectKey: async (kp) => {
        receivedKeyPath = kp;
        return key;
      },
    });
    expect(receivedKeyPath).toBe(storeKeyPath);
    expect(decrypted).toEqual(plaintext);
  });

  it("falls back to localAppData store directory when sibling store lacks key file", async () => {
    const overrideRoot = path.join(root, "fallback-override");
    const localAppData = path.join(root, "fallback-local");
    const vdatPath = path.join(
      overrideRoot,
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const fallbackKeyPath = path.join(
      localAppData,
      "Ubisoft Game Launcher",
      "store",
      `${validKeyId}.bin`,
    );
    const key = crypto.randomBytes(32);
    const plaintext = Buffer.from("decrypted-payload");
    const { vdat } = encryptAsVdat(plaintext, key, validKeyId);
    writeFile(vdatPath, vdat);
    writeFile(fallbackKeyPath, Buffer.from("dpapi-blob"));

    const decrypted = await decryptVdat(vdatPath, {
      localAppData,
      unprotectKey: async (kp) => {
        expect(kp).toBe(fallbackKeyPath);
        return key;
      },
    });
    expect(decrypted).toEqual(plaintext);
  });

  it("rejects unsupported VDAT version", () => {
    const vdat = buildVdatBuffer({
      version: 2,
      algorithm: 1,
      keyId: validKeyId,
      nonce: crypto.randomBytes(12),
      tag: crypto.randomBytes(16),
      ciphertext: Buffer.from("data"),
    });
    expect(() => parseVdatEnvelope(vdat)).toThrow(/version/i);
  });

  it("rejects unsupported VDAT cipher algorithm", () => {
    const vdat = buildVdatBuffer({
      version: 1,
      algorithm: 2,
      keyId: validKeyId,
      nonce: crypto.randomBytes(12),
      tag: crypto.randomBytes(16),
      ciphertext: Buffer.from("data"),
    });
    expect(() => parseVdatEnvelope(vdat)).toThrow(/algorithm/i);
  });

  it("rejects invalid or path-traversal keyId values", () => {
    for (const badKeyId of [
      "short",
      "../../etc/passwd",
      "../0123456789abcdef0123456789abc",
      "AbCdEf0123456789AbCdEf012345678!",
    ]) {
      const vdat = buildVdatBuffer({
        version: 1,
        algorithm: 1,
        keyId: badKeyId,
        nonce: crypto.randomBytes(12),
        tag: crypto.randomBytes(16),
        ciphertext: Buffer.from("data"),
      });
      expect(() => parseVdatEnvelope(vdat)).toThrow(/key ID/i);
    }
  });

  it("rejects when store/<keyId>.bin is missing", async () => {
    const launcherRoot = path.join(root, "missing-key");
    const vdatPath = path.join(
      launcherRoot,
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const key = crypto.randomBytes(32);
    const { vdat } = encryptAsVdat(Buffer.from("hello"), key, validKeyId);
    writeFile(vdatPath, vdat);

    await expect(
      decryptVdat(vdatPath, {
        localAppData: path.join(root, "missing-key-local"),
        unprotectKey: async () => key,
      }),
    ).rejects.toThrow(/Missing Ubisoft Connect DPAPI key file/i);
  });

  it("rejects DPAPI key files larger than 16 KiB", async () => {
    const launcherRoot = path.join(root, "oversized-key");
    const vdatPath = path.join(
      launcherRoot,
      "cache",
      "configuration",
      "configurations.vdat",
    );
    const storeKeyPath = path.join(launcherRoot, "store", `${validKeyId}.bin`);
    const key = crypto.randomBytes(32);
    const { vdat } = encryptAsVdat(Buffer.from("hello"), key, validKeyId);
    writeFile(vdatPath, vdat);
    writeFile(storeKeyPath, Buffer.alloc(16 * 1024 + 1, 0xaa));

    await expect(
      decryptVdat(vdatPath, {
        localAppData: path.join(root, "oversized-key-local"),
        unprotectKey: async () => key,
      }),
    ).rejects.toThrow(/size/i);
  });

  it("rejects tampered auth tag and tampered ciphertext", async () => {
    const launcherRoot = path.join(root, "tampered");
    const storeKeyPath = path.join(launcherRoot, "store", `${validKeyId}.bin`);
    const key = crypto.randomBytes(32);
    const plaintext = Buffer.from("authentic-config-payload");
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    writeFile(storeKeyPath, Buffer.from("dpapi-blob"));

    const badTag = Buffer.from(tag);
    badTag[0] ^= 0xff;
    const badTagPath = path.join(
      launcherRoot,
      "cache",
      "configuration",
      "bad-tag.vdat",
    );
    writeFile(
      badTagPath,
      buildVdatBuffer({
        version: 1,
        algorithm: 1,
        keyId: validKeyId,
        nonce,
        tag: badTag,
        ciphertext,
      }),
    );
    await expect(
      decryptVdat(badTagPath, {
        localAppData: path.join(root, "tampered-local"),
        unprotectKey: async () => key,
      }),
    ).rejects.toThrow(/Failed to decrypt configurations\.vdat/i);

    const badCiphertext = Buffer.from(ciphertext);
    badCiphertext[0] ^= 0xff;
    const badCtPath = path.join(
      launcherRoot,
      "cache",
      "configuration",
      "bad-ct.vdat",
    );
    writeFile(
      badCtPath,
      buildVdatBuffer({
        version: 1,
        algorithm: 1,
        keyId: validKeyId,
        nonce,
        tag,
        ciphertext: badCiphertext,
      }),
    );
    await expect(
      decryptVdat(badCtPath, {
        localAppData: path.join(root, "tampered-local"),
        unprotectKey: async () => key,
      }),
    ).rejects.toThrow(/Failed to decrypt configurations\.vdat/i);
  });
});

describe("UPlay parser: parseUPlayConfigurations", () => {
  it("parses a single-entry protobuf payload (including the final entry)", () => {
    const payload = encodeConfigEntry(
      5059,
      5059,
      makeGameYaml({
        title: "Trackmania",
        exe: "Trackmania.exe",
        includeSortString: true,
        includeLocalizations: true,
      }),
    );

    const result = parseUPlayConfigurations(payload, {
      "5059": "C:\\Games\\Trackmania",
    });

    expect(result).toEqual({
      executableLocation:
        "C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
      failed: [],
      success: [
        {
          extractedTitle: "Trackmania",
          extractedAppId: "5059",
          launchOptions:
            '-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/5059\\""',
          filePath: path.join("C:\\Games\\Trackmania", "Trackmania.exe"),
        },
      ],
    });
  });

  it("handles varints containing byte 0x10, filters third-party/uninstalled games, and resolves install_id", () => {
    // 16 encodes as [0x10]; 2048 encodes as [0x80, 0x10].
    const payload = Buffer.concat([
      encodeConfigEntry(
        16,
        16,
        makeGameYaml({
          title: "Game Sixteen",
          exe: "sixteen.exe",
          mode: "offline",
        }),
      ),
      encodeConfigEntry(
        2048,
        9001,
        makeGameYaml({
          title: "Install ID Game",
          exe: "bin/install-id.exe",
          includeSortString: true,
          includeLocalizations: true,
        }),
      ),
      encodeConfigEntry(
        3000,
        3000,
        makeGameYaml({
          title: "Steam Linked Game",
          exe: "steam.exe",
          thirdParty: true,
        }),
      ),
      encodeConfigEntry(
        4000,
        4000,
        makeGameYaml({
          title: "Uninstalled Game",
          exe: "uninstalled.exe",
        }),
      ),
      encodeConfigEntry(
        5000,
        5000,
        "version: 2.0\nroot:\n  start_game:\n    online: {}\n  installer:\n    game_identifier: Missing Exe\n",
      ),
      encodeConfigEntry(
        6000,
        6000,
        makeGameYaml({
          title: "Final Entry Game",
          exe: "final.exe",
        }),
      ),
    ]);

    const result = parseUPlayConfigurations(payload, {
      "16": "D:\\Ubisoft\\Sixteen",
      "9001": "D:\\Ubisoft\\ByInstallId",
      "3000": "D:\\Ubisoft\\SteamLinked",
      "5000": "D:\\Ubisoft\\MissingExe",
      "6000": "D:\\Ubisoft\\Final",
    });

    expect(result.failed).toEqual([]);
    expect(result.success).toEqual([
      {
        extractedTitle: "Game Sixteen",
        extractedAppId: "16",
        launchOptions:
          '-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/16\\""',
        filePath: path.join("D:\\Ubisoft\\Sixteen", "sixteen.exe"),
      },
      {
        extractedTitle: "Install ID Game",
        extractedAppId: "2048",
        launchOptions:
          '-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/2048\\""',
        filePath: path.join("D:\\Ubisoft\\ByInstallId", "bin/install-id.exe"),
      },
      {
        extractedTitle: "Final Entry Game",
        extractedAppId: "6000",
        launchOptions:
          '-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/6000\\""',
        filePath: path.join("D:\\Ubisoft\\Final", "final.exe"),
      },
    ]);
  });
});

describe.runIf(os.type() === "Windows_NT")(
  "UPlay parser: Windows DPAPI decryption",
  () => {
    const root = tempDir("uplay-dpapi");
    afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

    it("unprotects a real DPAPI CurrentUser key blob and parses the decrypted VDAT cache", async () => {
      const keyId = "0123456789abcdefABCDEF0123456789";
      const key = crypto.randomBytes(32);
      const plaintext = encodeConfigEntry(
        2048,
        2048,
        makeGameYaml({
          title: "Assassin's Creed",
          exe: "AC.exe",
          includeLocalizations: true,
        }),
      );
      const { vdat } = encryptAsVdat(plaintext, key, keyId);

      const launcherRoot = path.join(root, "Ubisoft Game Launcher");
      const vdatPath = path.join(
        launcherRoot,
        "cache",
        "configuration",
        "configurations.vdat",
      );
      const keyPath = path.join(launcherRoot, "store", `${keyId}.bin`);
      writeFile(vdatPath, vdat);
      fs.mkdirSync(path.dirname(keyPath), { recursive: true });

      const protectCmd =
        "$ErrorActionPreference = 'Stop'; " +
        "Add-Type -AssemblyName System.Security; " +
        "$plain = [Convert]::FromBase64String($env:SRM_TEST_KEY_B64); " +
        "$protected = [System.Security.Cryptography.ProtectedData]::Protect($plain, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
        "[System.IO.File]::WriteAllBytes($env:SRM_TEST_KEY_PATH, $protected)";

      const proc = spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-Command",
          protectCmd,
        ],
        {
          windowsHide: true,
          shell: false,
          encoding: "utf8",
          env: {
            ...process.env,
            SRM_TEST_KEY_B64: key.toString("base64"),
            SRM_TEST_KEY_PATH: keyPath,
          },
        },
      );
      expect(proc.status).toBe(0);

      const decrypted = await decryptVdat(vdatPath, {
        localAppData: path.join(root, "unused-local"),
      });
      expect(decrypted).toEqual(plaintext);

      const parsed = parseUPlayConfigurations(decrypted, {
        "2048": "C:\\Games\\AssassinsCreed",
      });
      expect(parsed.success).toEqual([
        {
          extractedTitle: "Assassin's Creed",
          extractedAppId: "2048",
          launchOptions:
            '-windowStyle hidden -NoProfile -ExecutionPolicy Bypass -Command "&Start-Process \\"uplay://launch/2048\\""',
          filePath: path.join("C:\\Games\\AssassinsCreed", "AC.exe"),
        },
      ]);
    });
  },
);
