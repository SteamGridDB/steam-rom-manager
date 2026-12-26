import * as fs from "fs";
import * as path from "path";
import * as bvdf from "binary-vdf-2";

// Binary appinfo v42 (December 2026 Steam client): sharded into 256 files
// under <steam>/appcache/appinfo/appinfo_00.vdf..appinfo_ff.vdf.
export const SHARDED_APPINFO_MAGIC = 0x0756442a;

const SHARD_HEADER_SIZE = 44;
const APP_RECORD_FIXED_SIZE = 16;
const BINARY_HASH_SIZE = 20;
const SHARD_FILENAME_RE = /^appinfo_[0-9a-f]+\.vdf$/i;

const enum BinaryVdfType {
  Map = 0x00,
  String = 0x01,
  UInt32 = 0x02,
  Float32 = 0x03,
  Pointer = 0x04,
  WString = 0x05,
  Color = 0x06,
  UInt64 = 0x07,
  End = 0x08,
  Int64 = 0x0a,
}

export class AppInfoReadError extends Error {
  public readonly file: string;
  public readonly cause: unknown;

  constructor(cause: unknown, file: string) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "AppInfoReadError";
    this.file = file;
    this.cause = cause;
  }
}

function readUtf8CString(
  buf: Buffer,
  state: { pos: number },
  limit: number,
  label: string,
): string {
  const nul = buf.indexOf(0, state.pos);
  if (nul === -1 || nul >= limit) {
    throw new Error(`Truncated ${label} in sharded appinfo VDF`);
  }
  const value = buf.toString("utf8", state.pos, nul);
  state.pos = nul + 1;
  return value;
}

function readUtf16CString(
  buf: Buffer,
  state: { pos: number },
  limit: number,
): string {
  const start = state.pos;
  while (state.pos + 2 <= limit) {
    if (buf.readUInt16LE(state.pos) === 0) {
      const value = buf.toString("utf16le", start, state.pos);
      state.pos += 2;
      return value;
    }
    state.pos += 2;
  }
  throw new Error("Truncated wide string in sharded appinfo VDF");
}

function deserializeMap(
  buf: Buffer,
  stringPool: string[],
  state: { pos: number },
  limit: number,
): Record<string, any> {
  const entries: Record<string, any> = {};
  while (state.pos < limit) {
    const type = buf[state.pos++];
    if (type === BinaryVdfType.End) {
      return entries;
    }
    if (state.pos + 4 > limit) {
      throw new Error("Truncated key index in sharded appinfo VDF");
    }
    const keyIndex = buf.readUInt32LE(state.pos);
    state.pos += 4;
    const key = stringPool[keyIndex];
    if (key === undefined) {
      throw new Error(`Invalid string table index ${keyIndex}`);
    }

    switch (type) {
      case BinaryVdfType.Map:
        entries[key] = deserializeMap(buf, stringPool, state, limit);
        break;
      case BinaryVdfType.String:
        entries[key] = readUtf8CString(buf, state, limit, "string value");
        break;
      case BinaryVdfType.UInt32:
      case BinaryVdfType.Pointer:
      case BinaryVdfType.Color:
        if (state.pos + 4 > limit) {
          throw new Error("Truncated 32-bit value in sharded appinfo VDF");
        }
        entries[key] = buf.readUInt32LE(state.pos);
        state.pos += 4;
        break;
      case BinaryVdfType.Float32:
        if (state.pos + 4 > limit) {
          throw new Error("Truncated float value in sharded appinfo VDF");
        }
        entries[key] = buf.readFloatLE(state.pos);
        state.pos += 4;
        break;
      case BinaryVdfType.WString:
        entries[key] = readUtf16CString(buf, state, limit);
        break;
      case BinaryVdfType.UInt64:
        if (state.pos + 8 > limit) {
          throw new Error("Truncated uint64 value in sharded appinfo VDF");
        }
        entries[key] = buf.readBigUInt64LE(state.pos).toString();
        state.pos += 8;
        break;
      case BinaryVdfType.Int64:
        if (state.pos + 8 > limit) {
          throw new Error("Truncated int64 value in sharded appinfo VDF");
        }
        entries[key] = buf.readBigInt64LE(state.pos).toString();
        state.pos += 8;
        break;
      default:
        throw new Error(
          `Unknown entry type: 0x${type.toString(16).toUpperCase().padStart(2, "0")}`,
        );
    }
  }
  throw new Error("Unterminated map in sharded appinfo VDF");
}

/** Parse a single binary appinfo v42 (`0x0756442A`) shard buffer. */
export function parseShardedAppInfoBuffer(buf: Buffer): any[] {
  if (buf.length < SHARD_HEADER_SIZE) {
    throw new Error(`Truncated appinfo VDF header (${buf.length} bytes)`);
  }
  const magic = buf.readUInt32LE(0);
  if (magic !== SHARDED_APPINFO_MAGIC) {
    throw new Error(
      `Unknown magic header: 0x${magic.toString(16).toUpperCase().padStart(8, "0")}`,
    );
  }

  const appCount = buf.readUInt32LE(16);
  const appTableSize = buf.readUInt32LE(20);
  const stringCount = buf.readUInt32LE(24);
  const stringTableSize = buf.readUInt32LE(28);
  const payloadSize = buf.readUInt32LE(32);

  const stringTableStart = SHARD_HEADER_SIZE + appTableSize;
  const payloadStart = stringTableStart + stringTableSize;
  const payloadEnd = payloadStart + payloadSize;
  if (payloadEnd > buf.length) {
    throw new Error("Sharded appinfo VDF section bounds exceed file length");
  }

  const stringPool: string[] = [];
  const strState = { pos: stringTableStart };
  for (let i = 0; i < stringCount; i++) {
    stringPool.push(
      readUtf8CString(buf, strState, payloadStart, "string table"),
    );
  }

  const appinfos: any[] = [];
  let entryPos = SHARD_HEADER_SIZE;
  for (let i = 0; i < appCount; i++) {
    if (entryPos + APP_RECORD_FIXED_SIZE > stringTableStart) {
      throw new Error("App record header exceeds appinfo table bounds");
    }
    const payloadOffset = buf.readUInt32LE(entryPos + 4);
    const entrySize = buf.readUInt32LE(entryPos + 8);
    const metaSize = buf.readUInt32LE(entryPos + 12);
    entryPos += APP_RECORD_FIXED_SIZE + metaSize;
    if (entryPos > stringTableStart) {
      throw new Error("App record exceeds appinfo table bounds");
    }
    if (entrySize === 0) {
      continue;
    }
    if (entrySize < BINARY_HASH_SIZE) {
      throw new Error(`Invalid appinfo entry size (${entrySize} bytes)`);
    }
    const start = payloadStart + payloadOffset;
    const end = start + entrySize;
    if (end > payloadEnd) {
      throw new Error("App payload exceeds sharded appinfo VDF bounds");
    }

    const vdfState = { pos: start + BINARY_HASH_SIZE };
    const parsed = deserializeMap(buf, stringPool, vdfState, end);
    if (vdfState.pos !== end) {
      throw new Error(
        `Expected 0x${end.toString(16)} byte offset, but got 0x${vdfState.pos.toString(16)}`,
      );
    }
    appinfos.push(parsed);
  }
  return appinfos;
}

async function readMagic(filePath: string): Promise<number | null> {
  const handle = await fs.promises.open(filePath, "r");
  try {
    const header = Buffer.alloc(4);
    const { bytesRead } = await handle.read(header, 0, 4, 0);
    return bytesRead === 4 ? header.readUInt32LE(0) : null;
  } finally {
    await handle.close();
  }
}

async function readLegacyAppInfoFile(filePath: string): Promise<any[]> {
  try {
    const magic = await readMagic(filePath);
    if (magic === SHARDED_APPINFO_MAGIC) {
      const buf = await fs.promises.readFile(filePath);
      return parseShardedAppInfoBuffer(buf);
    }
    return await bvdf.readBinaryVDF(fs.createReadStream(filePath));
  } catch (error) {
    throw new AppInfoReadError(error, filePath);
  }
}

async function listShardFiles(
  shardsDir: string,
): Promise<{ filePath: string; mtimeMs: number }[]> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(shardsDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const names = entries
    .filter((e) => e.isFile() && SHARD_FILENAME_RE.test(e.name))
    .map((e) => e.name)
    .sort();
  return Promise.all(
    names.map(async (name) => {
      const filePath = path.join(shardsDir, name);
      const stat = await fs.promises.stat(filePath);
      return { filePath, mtimeMs: stat.mtimeMs };
    }),
  );
}

/**
 * Read Steam's appinfo cache from either the December 2026+ sharded directory
 * (`<appcache>/appinfo/appinfo_*.vdf`) or legacy single-file `appinfo.vdf`.
 * When both coexist, the newer on-disk cache wins.
 */
export async function readAppInfo(appcacheDir: string): Promise<any[]> {
  const legacyPath = path.join(appcacheDir, "appinfo.vdf");
  const shardsDir = path.join(appcacheDir, "appinfo");

  let legacyMtime: number | null = null;
  try {
    const stat = await fs.promises.stat(legacyPath);
    if (stat.isFile()) {
      legacyMtime = stat.mtimeMs;
    }
  } catch {
    legacyMtime = null;
  }

  const shards = await listShardFiles(shardsDir);
  if (shards.length === 0) {
    return readLegacyAppInfoFile(legacyPath);
  }

  if (legacyMtime !== null) {
    const newestShardMtime = Math.max(...shards.map((s) => s.mtimeMs));
    if (legacyMtime > newestShardMtime) {
      return readLegacyAppInfoFile(legacyPath);
    }
  }

  const appinfos: any[] = [];
  for (const { filePath } of shards) {
    try {
      const buf = await fs.promises.readFile(filePath);
      appinfos.push(...parseShardedAppInfoBuffer(buf));
    } catch (error) {
      throw new AppInfoReadError(error, filePath);
    }
  }
  return appinfos;
}
