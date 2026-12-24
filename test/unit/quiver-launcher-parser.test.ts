import { afterAll, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { QuiverLauncherParser } from "../../src/lib/parsers/quiver-launcher.parser";
import { tempDir, writeFiles } from "../helpers/fixtures";

// The parser only runs on Windows; its file reading works anywhere.
vi.mock("os", async (importOriginal) => {
  const os = await importOriginal<typeof import("os")>();
  const windows = { ...os, type: () => "Windows_NT" };
  return { ...windows, default: windows };
});

const root = tempDir("quiver");
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
};
const parse = (dir: string, inputs: object = {}) =>
  new QuiverLauncherParser().execute([], {
    quiverLauncherDir: dir,
    ...inputs,
  });

describe("Quiver Launcher 4 parser", () => {
  const quiver = path.join(root, "q4");
  const data = path.join(quiver, "data");
  const kept = path.join(root, "kept", "XC2");
  const dusk = path.join(data, "apps", "Dusk");
  const chosen = path.join(root, "kept", "Chosen");
  writeFiles(quiver, ["QuiverLauncher.exe", "portable.txt"]);
  writeFiles(kept, ["xc2_boot.exe", "other.exe"]);
  writeFiles(dusk, ["crashpad_handler.exe", "dusklight.exe"]);
  writeFiles(chosen, ["top.exe", "bin/game.exe"]);
  writeJson(path.join(data, "installs.json"), {
    k1: { dir: kept, folder: "XC2", executables: ["xc2_boot.exe"] },
    k2: { folder: "Dusk", executables: [] },
    k3: {
      dir: chosen,
      folder: "C",
      executables: [],
      launch: { executable: "bin/game.exe" },
    },
    "github:me/gone": {
      dir: path.join(root, "gone"),
      folder: "G",
      executables: [],
    },
  });
  writeJson(path.join(data, "catalog.json"), {
    k1: {
      id: "k1",
      name: "Xenoblade Chronicles 2",
      projectName: "XC2 NS2 Recomp",
    },
    k2: {
      id: "k2",
      name: "The Legend of Zelda: Twilight Princess",
      projectName: "Dusklight",
    },
    k3: { id: "k3", name: "Chosen Game", projectName: "Chosen" },
  });
  writeJson(path.join(data, "library.json"), [
    { id: "github:me/gone", slug: "", custom: { name: "Gone Game" } },
  ]);
  // A Quiver 3 library left in the folder Quiver 4 was extracted into.
  writeJson(path.join(quiver, "apps.json"), {
    apps: [{ name: "Old", folderName: "Old" }],
  });

  it("starts the games directly, as Quiver would pick them", async () => {
    const { success, failed } = await parse(quiver);
    expect(success).toEqual([
      {
        extractedTitle: "Xenoblade Chronicles 2",
        filePath: path.join(kept, "xc2_boot.exe"),
      },
      {
        extractedTitle: "The Legend of Zelda: Twilight Princess",
        filePath: path.join(dusk, "dusklight.exe"),
      },
      {
        extractedTitle: "Chosen Game",
        filePath: path.join(chosen, "bin", "game.exe"),
      },
    ]);
    expect(failed).toEqual([
      `Gone Game: not installed (${path.join(root, "gone")} does not exist)`,
    ]);
  });

  it("starts the games through Quiver in launcher mode", async () => {
    const parsed = await parse(quiver, { quiverLauncherMode: true });
    expect(parsed.executableLocation).toBe(
      path.join(quiver, "QuiverLauncher.exe"),
    );
    expect(
      parsed.success.map((app) => [app.filePath, app.launchOptions]),
    ).toEqual([
      [kept, '--launch "k1"'],
      [dusk, '--launch "k2"'],
      [chosen, '--launch "k3"'],
    ]);
  });

  it("finds an installed Quiver's library in %APPDATA%", async () => {
    const installed = path.join(root, "installed");
    const appData = path.join(root, "AppData", "Roaming");
    writeFiles(installed, ["quiver-launcher.exe"]);
    writeJson(path.join(appData, "com.quiverlauncher.app", "installs.json"), {
      k1: { dir: kept, folder: "XC2", executables: ["xc2_boot.exe"] },
    });
    writeJson(path.join(appData, "com.quiverlauncher.app", "catalog.json"), {
      k1: { id: "k1", name: "Xenoblade Chronicles 2" },
    });
    vi.stubEnv("APPDATA", appData);
    try {
      const parsed = await parse(installed, { quiverLauncherMode: true });
      expect(parsed.executableLocation).toBe(
        path.join(installed, "quiver-launcher.exe"),
      );
      expect(parsed.success).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("Quiver Launcher 4 titles", () => {
  const quiver = path.join(root, "titles");
  const data = path.join(quiver, "data");
  writeFiles(quiver, ["QuiverLauncher.exe", "portable.txt"]);
  writeFiles(path.join(data, "apps"), ["A/a.exe", "B/b.exe", "C/c.exe"]);
  writeJson(path.join(data, "installs.json"), {
    a: { folder: "A" },
    b: { folder: "B" },
    c: { folder: "C" },
  });
  writeJson(path.join(data, "catalog.json"), {
    a: { id: "a", name: "Ocarina of Time", projectName: "Port A" },
    b: { id: "b", name: "Ocarina of Time", projectName: "Port B" },
    c: { id: "c", name: "Star Fox 64", projectName: "Starship" },
  });
  writeJson(path.join(data, "library.json"), [
    { id: "a" },
    { id: "b" },
    { id: "c", overrides: { name: "My Star Fox" } },
  ]);

  it("uses the player's names, then the catalog's", async () => {
    const { success } = await parse(quiver);
    expect(success.map((app) => app.extractedTitle)).toEqual([
      "Ocarina of Time",
      "Ocarina of Time",
      "My Star Fox",
    ]);
  });

  it("tells apart apps of the same title in launcher mode", async () => {
    // Steam app ids come from Quiver's executable and the title.
    const { success } = await parse(quiver, { quiverLauncherMode: true });
    expect(success.map((app) => app.extractedTitle)).toEqual([
      "Ocarina of Time (Port A)",
      "Ocarina of Time (Port B)",
      "My Star Fox",
    ]);
  });
});

describe("Quiver Launcher 4.3 portable relative paths", () => {
  const quiver = path.join(root, "q43");
  const data = path.join(quiver, "data");
  const apps = path.join(quiver, "Apps");
  const tools = path.join(quiver, "tools");
  const kept = path.join(root, "kept43", "Wine");
  writeFiles(quiver, ["QuiverLauncher.exe", "portable.txt"]);
  writeFiles(apps, ["SM64/game.exe", "Zelda/zelda64.exe"]);
  writeFiles(tools, ["wine.sh"]);
  writeFiles(kept, ["ext_game.exe"]);
  // Quiver 4.3 writes paths inside the Quiver folder relative to it.
  writeJson(path.join(data, "apps-folder.json"), { path: "./Apps" });
  writeJson(path.join(data, "installs.json"), {
    a1: { folder: "SM64", executables: [] },
    a2: { dir: "./Apps/Zelda", executables: [] },
    a3: {
      dir: kept,
      executables: [],
      launch: { executable: "./tools/wine.sh" },
    },
    a4: { folder: "SM64", executables: [], program: "./tools/wine.sh" },
  });
  writeJson(path.join(data, "catalog.json"), {
    a1: { id: "a1", name: "Super Mario 64", projectName: "SM64" },
    a2: { id: "a2", name: "Zelda 64 Recomp", projectName: "Zelda64Recomp" },
    a3: { id: "a3", name: "Wine Game", projectName: "Wine" },
    a4: { id: "a4", name: "Installed Game", projectName: "Inst" },
  });

  it("resolves 4.3's portable-relative paths against the Quiver folder", async () => {
    const { success, failed } = await parse(quiver);
    expect(failed).toEqual([]);
    expect(success).toEqual([
      {
        extractedTitle: "Super Mario 64",
        filePath: path.join(apps, "SM64", "game.exe"),
      },
      {
        extractedTitle: "Zelda 64 Recomp",
        filePath: path.join(apps, "Zelda", "zelda64.exe"),
      },
      {
        extractedTitle: "Wine Game",
        filePath: path.join(tools, "wine.sh"),
      },
      {
        extractedTitle: "Installed Game",
        filePath: path.join(tools, "wine.sh"),
      },
    ]);
  });
});

describe("Quiver Launcher 3 parser", () => {
  const quiver = path.join(root, "q3");
  writeFiles(path.join(quiver, "Games", "A"), ["a.exe"]);
  writeJson(path.join(quiver, "settings.json"), { AppsPath: "Games" });
  writeJson(path.join(quiver, "apps.json"), {
    apps: [{ name: "Game A", folderName: "A" }],
  });

  it("reads apps.json, with AppsPath relative to Quiver's folder", async () => {
    const { success } = await parse(quiver);
    expect(success).toEqual([
      {
        extractedTitle: "Game A",
        filePath: path.join(quiver, "Games", "A", "a.exe"),
      },
    ]);
  });

  it("can't launch through Quiver 3", async () => {
    await expect(parse(quiver, { quiverLauncherMode: true })).rejects.toMatch(
      /needs Quiver Launcher 4/,
    );
  });

  it("rejects a folder with no Quiver library", async () => {
    await expect(parse(path.join(root, "kept"))).rejects.toMatch(
      /Could not find a Quiver Launcher library/,
    );
  });
});
