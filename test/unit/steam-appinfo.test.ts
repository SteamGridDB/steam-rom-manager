import { afterAll, describe, expect, it } from "vitest";
import * as fs from "fs";
import * as path from "path";
import {
  AppInfoReadError,
  SHARDED_APPINFO_MAGIC,
  readAppInfo,
} from "../../src/lib/helpers/steam/read-appinfo";
import { parsers } from "../../src/lib/parsers";
import type { SteamParser } from "../../src/lib/parsers/steam.parser";
import { tempDir } from "../helpers/fixtures";

function buildShardedAppInfo(
  bucketIndex: number,
  apps: { appid: number; name: string; type: string; metaSize?: number }[],
): Buffer {
  const stringPool: string[] = [];
  const keyIndex = (key: string): number => {
    let idx = stringPool.indexOf(key);
    if (idx === -1) {
      idx = stringPool.length;
      stringPool.push(key);
    }
    return idx;
  };

  const payloads: Buffer[] = [];
  const recordOffsets: number[] = [];
  let cursor = 0;

  const u32 = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n, 0);
    return b;
  };
  const cstr = (s: string) =>
    Buffer.concat([Buffer.from(s, "utf8"), Buffer.from([0])]);

  for (const app of apps) {
    const body = Buffer.concat([
      Buffer.from([0x00]),
      u32(keyIndex("appinfo")),
      Buffer.from([0x02]),
      u32(keyIndex("appid")),
      u32(app.appid),
      Buffer.from([0x00]),
      u32(keyIndex("common")),
      Buffer.from([0x01]),
      u32(keyIndex("name")),
      cstr(app.name),
      Buffer.from([0x01]),
      u32(keyIndex("type")),
      cstr(app.type),
      Buffer.from([0x08, 0x08, 0x08]),
    ]);
    const payload = Buffer.concat([Buffer.alloc(20, 0xab), body]);
    recordOffsets.push(cursor);
    payloads.push(payload);
    cursor += payload.length;
  }

  const appRecords = apps.map((app, i) => {
    const metaSize = app.metaSize ?? 64;
    const rec = Buffer.alloc(16 + metaSize);
    rec.writeUInt32LE(app.appid, 0);
    rec.writeUInt32LE(recordOffsets[i], 4);
    rec.writeUInt32LE(payloads[i].length, 8);
    rec.writeUInt32LE(metaSize, 12);
    return rec;
  });

  const appTable = Buffer.concat(appRecords);
  const strTable = Buffer.concat(stringPool.map(cstr));
  const payBuf = Buffer.concat(payloads);

  const header = Buffer.alloc(44);
  header.writeUInt32LE(SHARDED_APPINFO_MAGIC, 0);
  header.writeUInt32LE(1, 4);
  header.writeUInt32LE(bucketIndex, 8);
  header.writeUInt32LE(256, 12);
  header.writeUInt32LE(apps.length, 16);
  header.writeUInt32LE(appTable.length, 20);
  header.writeUInt32LE(stringPool.length, 24);
  header.writeUInt32LE(strTable.length, 28);
  header.writeUInt32LE(payBuf.length, 32);

  return Buffer.concat([header, appTable, strTable, payBuf]);
}

function buildLegacyV29AppInfo(
  apps: { appid: number; name: string; type: string }[],
): Buffer {
  const stringPool = ["appinfo", "appid", "common", "name", "type"];
  const idx = (k: string) => stringPool.indexOf(k);
  const u32 = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n, 0);
    return b;
  };
  const cstr = (s: string) =>
    Buffer.concat([Buffer.from(s, "utf8"), Buffer.from([0])]);

  const chunks: Buffer[] = [];
  for (const app of apps) {
    const body = Buffer.concat([
      Buffer.from([0x00]),
      u32(idx("appinfo")),
      Buffer.from([0x02]),
      u32(idx("appid")),
      u32(app.appid),
      Buffer.from([0x00]),
      u32(idx("common")),
      Buffer.from([0x01]),
      u32(idx("name")),
      cstr(app.name),
      Buffer.from([0x01]),
      u32(idx("type")),
      cstr(app.type),
      Buffer.from([0x08, 0x08, 0x08]),
    ]);
    // Binary-vdf-2 v29 per-app metadata before serialized VDF:
    // infoState(4) + lastUpdated(4) + token(8) + hash(20) + changeNumber(4) + binaryDataHash(20) = 60 bytes
    const meta = Buffer.alloc(60);
    const entrySize = meta.length + body.length;
    chunks.push(u32(app.appid), u32(entrySize), meta, body);
  }
  chunks.push(u32(0)); // appid == 0 terminator

  const entriesBuf = Buffer.concat(chunks);
  const headerSize = 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt32LE(0x07564429, 0);
  header.writeUInt32LE(1, 4);
  header.writeBigInt64LE(BigInt(headerSize + entriesBuf.length), 8);

  const strTable = Buffer.concat([
    u32(stringPool.length),
    ...stringPool.map(cstr),
  ]);
  return Buffer.concat([header, entriesBuf, strTable]);
}

function makeSteamInstall(prefix: string, appIds: string[]) {
  const root = tempDir(prefix);
  const accountDir = path.join(root, "userdata", "1001");
  const configDir = path.join(accountDir, "config");
  const steamAppsDir = path.join(root, "steamapps");
  const appcacheDir = path.join(root, "appcache");
  fs.mkdirSync(configDir, { recursive: true });
  fs.mkdirSync(steamAppsDir, { recursive: true });
  fs.mkdirSync(appcacheDir, { recursive: true });

  const tickets = appIds.map((id) => `\t\t"${id}"\t\t"1"`).join("\n");
  fs.writeFileSync(
    path.join(configDir, "localconfig.vdf"),
    `"UserLocalConfigStore"\n{\n\t"apptickets"\n\t{\n${tickets}\n\t}\n}\n`,
  );
  const installed = appIds.map((id) => `\t\t\t"${id}"\t\t"1"`).join("\n");
  fs.writeFileSync(
    path.join(steamAppsDir, "libraryfolders.vdf"),
    `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"${root.replace(/\\/g, "\\\\")}"\n\t\t"apps"\n\t\t{\n${installed}\n\t\t}\n\t}\n}\n`,
  );

  return { root, accountDir, appcacheDir };
}

describe("Steam parser: sharded V42 and legacy appinfo caches", () => {
  const createdRoots: string[] = [];
  afterAll(() => {
    for (const dir of createdRoots) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("parses sharded V42 appinfo_xx.vdf files when appinfo.vdf does not exist", async () => {
    const { root, accountDir, appcacheDir } = makeSteamInstall("steam-v42", [
      "480",
      "570940",
      "223710",
    ]);
    createdRoots.push(root);

    const shardsDir = path.join(appcacheDir, "appinfo");
    fs.mkdirSync(shardsDir, { recursive: true });
    fs.writeFileSync(
      path.join(shardsDir, "appinfo_03.vdf"),
      buildShardedAppInfo(3, []),
    );
    fs.writeFileSync(
      path.join(shardsDir, "appinfo_05.vdf"),
      buildShardedAppInfo(5, [
        { appid: 480, name: "Spacewar", type: "Game", metaSize: 68 },
        { appid: 570940, name: "DARK SOULS: REMASTERED", type: "Game" },
      ]),
    );
    fs.writeFileSync(
      path.join(shardsDir, "appinfo_aa.vdf"),
      buildShardedAppInfo(0xaa, [
        { appid: 223710, name: "Wallpaper Helper", type: "Application" },
      ]),
    );

    const steamParser = parsers.Steam as unknown as SteamParser;
    const result = await steamParser.execute([accountDir], {
      parseStrategy: "installed",
      appTypes: ["game"],
      onlyInstalled: true,
    });
    expect(result.success).toEqual([
      { extractedTitle: "DARK SOULS: REMASTERED", extractedAppId: "570940" },
      { extractedTitle: "Spacewar", extractedAppId: "480" },
    ]);
  });

  it("still parses legacy single-file V29 appinfo.vdf when no shards exist", async () => {
    const { root, accountDir, appcacheDir } = makeSteamInstall("steam-v29", [
      "480",
    ]);
    createdRoots.push(root);

    fs.writeFileSync(
      path.join(appcacheDir, "appinfo.vdf"),
      buildLegacyV29AppInfo([
        { appid: 480, name: "Legacy Game", type: "Game" },
      ]),
    );

    const steamParser = parsers.Steam as unknown as SteamParser;
    const result = await steamParser.execute([accountDir], {
      parseStrategy: "installed",
      appTypes: ["game"],
      onlyInstalled: false,
    });
    expect(result.success).toEqual([
      { extractedTitle: "Legacy Game", extractedAppId: "480" },
    ]);
  });

  it("prefers newer sharded files when a stale appinfo.vdf coexists", async () => {
    const root = tempDir("steam-coexist");
    createdRoots.push(root);
    const appcacheDir = path.join(root, "appcache");
    const shardsDir = path.join(appcacheDir, "appinfo");
    fs.mkdirSync(shardsDir, { recursive: true });

    const legacyPath = path.join(appcacheDir, "appinfo.vdf");
    fs.writeFileSync(
      legacyPath,
      buildLegacyV29AppInfo([{ appid: 1, name: "Stale Game", type: "Game" }]),
    );
    const staleDate = new Date(Date.now() - 60_000);
    fs.utimesSync(legacyPath, staleDate, staleDate);

    fs.writeFileSync(
      path.join(shardsDir, "appinfo_01.vdf"),
      buildShardedAppInfo(1, [{ appid: 2, name: "Fresh Game", type: "Game" }]),
    );

    const entries = await readAppInfo(appcacheDir);
    expect(entries.map((a) => a.appinfo.common.name)).toEqual(["Fresh Game"]);
  });

  it("reports the failing file path on missing or corrupted shard files", async () => {
    const root = tempDir("steam-err");
    createdRoots.push(root);
    const emptyAppcache = path.join(root, "empty");
    fs.mkdirSync(emptyAppcache, { recursive: true });
    await expect(readAppInfo(emptyAppcache)).rejects.toMatchObject({
      name: "AppInfoReadError",
      file: path.join(emptyAppcache, "appinfo.vdf"),
    });

    const badAppcache = path.join(root, "bad");
    const shardsDir = path.join(badAppcache, "appinfo");
    fs.mkdirSync(shardsDir, { recursive: true });
    const badShard = path.join(shardsDir, "appinfo_00.vdf");
    fs.writeFileSync(badShard, Buffer.from("not-valid-vdf"));
    await expect(readAppInfo(badAppcache)).rejects.toBeInstanceOf(
      AppInfoReadError,
    );
    await expect(readAppInfo(badAppcache)).rejects.toMatchObject({
      file: badShard,
    });
  });
});
