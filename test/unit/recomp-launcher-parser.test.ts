import { afterAll, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { RecompLauncherParser } from "../../src/lib/parsers/recomp-launcher.parser";
import { tempDir, writeFiles } from "../helpers/fixtures";

// The parser only runs on Windows; its file reading works anywhere.
vi.mock("os", async (importOriginal) => {
  const os = await importOriginal<typeof import("os")>();
  const windows = { ...os, type: () => "Windows_NT" };
  return { ...windows, default: windows };
});

const root = tempDir("recomp");
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
};
const parse = (dir: string, inputs: object = {}) =>
  new RecompLauncherParser().execute([], {
    recompLauncherDir: dir,
    ...inputs,
  });

describe("RecompLauncher parser", () => {
  const recomp = path.join(root, "recomp");
  const data = path.join(recomp, "data");
  const oot = path.join(root, "kept", "OoT");
  const sm64 = path.join(root, "kept", "SM64");
  const sub = path.join(root, "kept", "Sub");
  const dusk = path.join(root, "kept", "Dusk");
  const ambig = path.join(root, "kept", "Ambig");
  // A portable RecompLauncher: recomplauncher.exe beside a `data` folder.
  writeFiles(recomp, ["recomplauncher.exe", "portable.txt"]);
  writeFiles(oot, ["zelda64.exe"]);
  writeFiles(sm64, ["crashpad_handler.exe", "sm64.exe"]);
  writeFiles(sub, ["bin/game.exe"]);
  writeFiles(dusk, ["dusklight.exe", "other.exe"]);
  writeFiles(ambig, ["alpha.exe", "beta.exe"]);
  writeJson(path.join(data, "library.json"), {
    format: 1,
    installed: {
      zelda64recomp: {
        id: "zelda64recomp",
        name: "The Legend of Zelda: Ocarina of Time Recompiled",
        repo: "zelda64recomp",
        path: oot,
        exe: "zelda64.exe",
      },
      sm64recomp: {
        id: "sm64recomp",
        name: "Super Mario 64",
        repo: "sm64recomp",
        path: sm64,
      },
      subgame: {
        id: "subgame",
        name: "Sub Game",
        repo: "sub",
        path: sub,
        exe: "bin/game.exe",
      },
      dusklight: {
        id: "dusklight",
        name: "Dusk Game",
        repo: "dusklight",
        path: dusk,
      },
      ambiguous: {
        id: "ambiguous",
        name: "Ambig Game",
        repo: "ambig",
        path: ambig,
      },
      gone: {
        id: "gone",
        name: "Gone Game",
        repo: "gone",
        path: path.join(root, "gone"),
      },
    },
  });

  it("starts the games directly, as RecompLauncher would pick them", async () => {
    const { success, failed } = await parse(recomp);
    expect(success).toEqual([
      {
        extractedTitle: "The Legend of Zelda: Ocarina of Time Recompiled",
        filePath: path.join(oot, "zelda64.exe"),
      },
      // No recorded executable: crashpad_handler is dropped as a helper,
      // sm64.exe stays.
      {
        extractedTitle: "Super Mario 64",
        filePath: path.join(sm64, "sm64.exe"),
      },
      {
        extractedTitle: "Sub Game",
        filePath: path.join(sub, "bin", "game.exe"),
      },
      // Several executables: the one named after the project wins.
      {
        extractedTitle: "Dusk Game",
        filePath: path.join(dusk, "dusklight.exe"),
      },
    ]);
    expect(failed).toEqual([
      `Ambig Game: several executables found in ${ambig}, choose one in RecompLauncher`,
      `Gone Game: not installed (${path.join(root, "gone")} does not exist)`,
    ]);
  });

  it("starts the games through RecompLauncher in launcher mode", async () => {
    const parsed = await parse(recomp, { recompLauncherMode: true });
    expect(parsed.executableLocation).toBe(
      path.join(recomp, "recomplauncher.exe"),
    );
    expect(
      parsed.success.map((game) => [game.filePath, game.launchOptions]),
    ).toEqual([
      [oot, "--play zelda64recomp"],
      [sm64, "--play sm64recomp"],
      [sub, "--play subgame"],
      [dusk, "--play dusklight"],
      [ambig, "--play ambiguous"],
    ]);
    expect(parsed.failed).toEqual([
      `Gone Game: not installed (${path.join(root, "gone")} does not exist)`,
    ]);
  });

  it("finds an installed RecompLauncher's library in %APPDATA%", async () => {
    const installed = path.join(root, "installed");
    const appData = path.join(root, "AppData", "Roaming");
    writeFiles(installed, ["recomplauncher.exe"]);
    writeJson(path.join(appData, "com.recomplauncher.app", "library.json"), {
      installed: {
        zelda64recomp: {
          id: "zelda64recomp",
          name: "The Legend of Zelda: Ocarina of Time Recompiled",
          path: oot,
          exe: "zelda64.exe",
        },
      },
    });
    vi.stubEnv("APPDATA", appData);
    try {
      const parsed = await parse(installed, { recompLauncherMode: true });
      expect(parsed.executableLocation).toBe(
        path.join(installed, "recomplauncher.exe"),
      );
      expect(parsed.success).toEqual([
        {
          extractedTitle: "The Legend of Zelda: Ocarina of Time Recompiled",
          filePath: oot,
          launchOptions: "--play zelda64recomp",
        },
      ]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("reads a data folder picked on its own, without the launcher", async () => {
    const dataOnly = path.join(root, "dataonly");
    writeJson(path.join(dataOnly, "library.json"), {
      installed: {
        zelda64recomp: {
          id: "zelda64recomp",
          name: "The Legend of Zelda: Ocarina of Time Recompiled",
          path: oot,
          exe: "zelda64.exe",
        },
      },
    });
    const { success } = await parse(dataOnly);
    expect(success).toEqual([
      {
        extractedTitle: "The Legend of Zelda: Ocarina of Time Recompiled",
        filePath: path.join(oot, "zelda64.exe"),
      },
    ]);
    // The launcher's own folder is needed to start games through it.
    await expect(parse(dataOnly, { recompLauncherMode: true })).rejects.toMatch(
      /needs RecompLauncher's own folder/,
    );
  });

  it("rejects a folder with no RecompLauncher library", async () => {
    await expect(parse(path.join(root, "kept"))).rejects.toMatch(
      /Could not find a RecompLauncher library/,
    );
  });

  it("needs a directory", async () => {
    await expect(parse("")).rejects.toMatch(/cannot be empty/);
  });
});

describe("RecompLauncher game titles", () => {
  const recomp = path.join(root, "titles");
  const data = path.join(recomp, "data");
  const gameDir = path.join(root, "kept2", "Game");
  writeFiles(recomp, ["recomplauncher.exe", "portable.txt"]);
  writeFiles(gameDir, ["game.exe"]);
  writeJson(path.join(data, "library.json"), {
    installed: {
      oot: { id: "oot", name: "Rekarina", path: gameDir },
      ewj: { id: "ewj", name: "Earthworm Jim HD: PC Port", path: gameDir },
      unknown: { id: "unknown", name: "No Catalog Entry", path: gameDir },
      // A project the catalog doesn't list: RecompLauncher recorded its game
      // when it adopted the folder (its recomplauncher.json, or its README).
      adopted: {
        id: "adopted",
        name: "Longshot",
        game: "The Legend of Zelda: Ocarina of Time",
        path: gameDir,
      },
      // A newer app the catalog keeps in a version-gated group (apps_min).
      gated: { id: "gated", name: "Gated Port", path: gameDir },
    },
  });
  writeJson(path.join(data, "cache", "pc-catalog.json"), {
    apps: [
      {
        id: "oot",
        name: "Rekarina",
        game: "The Legend of Zelda: Ocarina of Time",
      },
      {
        id: "ewj",
        name: "Earthworm Jim HD: PC Port",
        game: "Earthworm Jim HD",
      },
    ],
    // The site keeps newer apps in version-gated groups, merged at run time.
    apps_min: [
      {
        min: "0.90.0-beta.44",
        apps: [{ id: "gated", name: "Gated Port", game: "Super Mario 64" }],
      },
    ],
  });

  it("titles games by the original game, as RecompLauncher shows them", async () => {
    const { success } = await parse(recomp);
    expect(success.map((game) => game.extractedTitle)).toEqual([
      "The Legend of Zelda: Ocarina of Time",
      "Earthworm Jim HD",
      // Not in the catalog and no recorded game: the project's name.
      "No Catalog Entry",
      // Not in the catalog either: the game RecompLauncher recorded.
      "The Legend of Zelda: Ocarina of Time",
      // Only in the catalog's version-gated apps_min group.
      "Super Mario 64",
    ]);
  });

  it("tells apart games of the same title in launcher mode", async () => {
    // Steam app ids come from the launcher's executable and the title.
    const { success } = await parse(recomp, { recompLauncherMode: true });
    expect(success.map((game) => game.extractedTitle)).toEqual([
      "The Legend of Zelda: Ocarina of Time (Rekarina)",
      "Earthworm Jim HD",
      "No Catalog Entry",
      "The Legend of Zelda: Ocarina of Time (Longshot)",
      "Super Mario 64",
    ]);
  });

  it("falls back to the id when the projects share their name too", async () => {
    const dir = path.join(root, "samename");
    writeFiles(dir, ["recomplauncher.exe", "portable.txt"]);
    writeJson(path.join(dir, "data", "library.json"), {
      installed: {
        a: { name: "Port", game: "Game", path: gameDir },
        b: { name: "Port", game: "Game", path: gameDir },
      },
    });
    for (const recompLauncherTitleSuffix of [false, true]) {
      const { success } = await parse(dir, {
        recompLauncherMode: true,
        recompLauncherTitleSuffix,
      });
      expect(success.map((game) => game.extractedTitle)).toEqual([
        "Game (Port) (a)",
        "Game (Port) (b)",
      ]);
    }
  });

  it("keeps the names the player gave in RecompLauncher", async () => {
    const dir = path.join(root, "renamed");
    writeFiles(dir, ["recomplauncher.exe", "portable.txt"]);
    writeJson(path.join(dir, "data", "library.json"), {
      installed: {
        a: { name: "Port", game: "Game", path: gameDir },
        b: { name: "Alt", game: "Other Game", path: gameDir },
      },
      settings: { ui: { names: { a: "My Game", b: " " } } },
    });
    const { success } = await parse(dir, { recompLauncherTitleSuffix: true });
    expect(success.map((game) => game.extractedTitle)).toEqual([
      "My Game",
      "Other Game (Alt)",
    ]);
  });

  it("adds the project's name when the suffix is enabled", async () => {
    const { success } = await parse(recomp, {
      recompLauncherTitleSuffix: true,
    });
    expect(success.map((game) => game.extractedTitle)).toEqual([
      "The Legend of Zelda: Ocarina of Time (Rekarina)",
      // The project's name already carries the game's: no repetition.
      "Earthworm Jim HD",
      "No Catalog Entry",
      "The Legend of Zelda: Ocarina of Time (Longshot)",
      "Super Mario 64 (Gated Port)",
    ]);
  });
});
