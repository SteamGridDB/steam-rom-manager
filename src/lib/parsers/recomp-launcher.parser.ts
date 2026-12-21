import { ParserInfo, GenericParser, ParsedData } from "../../models";
import { APP } from "../../variables";
import * as fs from "fs-extra";
import * as os from "os";
import * as path from "path";
import { glob } from "glob";
interface RecompGame {
  title?: string;
  dir?: string;
  // Names the game goes by, to pick its executable among several.
  identities: (string | undefined)[];
  // The executable RecompLauncher recorded (Set Game Executable, or setup).
  chosen?: string;
  // Set when the shortcut starts the game through RecompLauncher.
  launchOptions?: string;
}
export class RecompLauncherParser implements GenericParser {
  private get lang() {
    return APP.lang.recompLauncherParser;
  }
  getParserInfo(): ParserInfo {
    return {
      title: "RecompLauncher",
      info: this.lang.docs__md.self.join(""),
      inputs: {
        recompLauncherDir: {
          label: this.lang.dirInputTitle,
          placeholder: this.lang.dirInputPlaceholder[APP.osType],
          inputType: "dir",
          info: this.lang.docs__md.input.join(""),
          required: true,
        },
        recompLauncherMode: {
          label: this.lang.launcherModeInputTitle,
          inputType: "toggle",
          info: this.lang.docs__md.input.join(""),
        },
        recompLauncherTitleSuffix: {
          label: this.lang.titleSuffixInputTitle,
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
        return reject(this.lang.errors.recompLauncherNotCompatible);
      }
      const recompDir: string = inputs.recompLauncherDir;
      if (!recompDir) {
        return reject(this.lang.errors.recompLauncherDirRequired);
      }
      const launcherMode = !!inputs.recompLauncherMode;
      try {
        const found = this.findRecompLauncher(recompDir);
        if (!found) {
          return reject(this.lang.errors.recompLauncherNotFound);
        }
        if (launcherMode && !found.launcherExe) {
          return reject(this.lang.errors.recompLauncherModeNeedsFolder);
        }
        const parsedData: ParsedData = { success: [], failed: [] };
        if (found.launcherExe) {
          parsedData.executableLocation = found.launcherExe;
        }
        const library = fs.readJsonSync(
          path.join(found.dataDir, "library.json"),
        );
        const installed: Record<string, any> = library.installed ?? {};
        const catalog = this.readCatalog(found.dataDir);
        const titleSuffix = !!inputs.recompLauncherTitleSuffix;
        for (const [id, game] of Object.entries(installed)) {
          await this.addGame(parsedData, {
            title: this.gameTitle(game, catalog[id], titleSuffix),
            dir: game.path,
            identities: [game.name, game.repo?.split("/").pop()],
            chosen: game.exe,
            launchOptions: launcherMode ? `--play ${id}` : undefined,
          });
        }
        resolve(parsedData);
      } catch (err) {
        reject(this.lang.errors.fatalError__i.interpolate({ error: err }));
      }
    });
  }
  // RecompLauncher's folder holds recomplauncher.exe; its library sits in a
  // `data` folder beside it when portable (a `portable` or `portable.txt`
  // marker), else in %APPDATA%\com.recomplauncher.app. Its data folder can
  // also be picked on its own, but only for launching the games directly.
  private findRecompLauncher(
    dir: string,
  ): { launcherExe?: string; dataDir: string } | undefined {
    const launcherExe = path.join(dir, "recomplauncher.exe");
    if (fs.existsSync(launcherExe)) {
      const portable =
        fs.existsSync(path.join(dir, "portable")) ||
        fs.existsSync(path.join(dir, "portable.txt"));
      const appData =
        process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
      const dataDir = portable
        ? path.join(dir, "data")
        : path.join(appData, "com.recomplauncher.app");
      if (fs.existsSync(path.join(dataDir, "library.json"))) {
        return { launcherExe, dataDir };
      }
    }
    if (fs.existsSync(path.join(dir, "library.json"))) {
      return { dataDir: dir };
    }
  }
  // RecompLauncher caches the website's catalog (pc-catalog.json) in its data
  // folder; each entry's "game" names the original game the recomp is of.
  private readCatalog(dataDir: string): Record<string, string> {
    const games: Record<string, string> = {};
    try {
      const file = path.join(dataDir, "cache", "pc-catalog.json");
      if (!fs.existsSync(file)) {
        return games;
      }
      const catalog = fs.readJsonSync(file);
      // Newer apps sit in version-gated groups (apps_min) that RecompLauncher
      // merges into apps at run time; every id is worth a game name here.
      const lists: any[] = [catalog?.apps];
      for (const group of catalog?.apps_min ?? []) {
        lists.push(group?.apps);
      }
      for (const apps of lists) {
        if (!Array.isArray(apps)) {
          continue;
        }
        for (const app of apps) {
          if (
            typeof app?.id === "string" &&
            typeof app.game === "string" &&
            app.game.trim()
          ) {
            games[app.id] = app.game.trim();
          }
        }
      }
    } catch {
      // A catalog SRM can't read just means the projects' own names get used.
    }
    return games;
  }
  // The title SRM searches artwork for: the original game each recomp is of,
  // the name RecompLauncher's own shortcuts show, plus optionally the project's.
  private gameTitle(
    entry: any,
    catalogGame: string | undefined,
    suffix: boolean,
  ): string {
    const name = typeof entry?.name === "string" ? entry.name.trim() : "";
    // The catalog's curated game name first, then the one RecompLauncher
    // recorded when it adopted the folder (its README or recomplauncher.json).
    const game = (
      catalogGame ?? (typeof entry?.game === "string" ? entry.game : "")
    ).trim();
    if (!game) {
      return name;
    }
    if (!name || !suffix) {
      return game;
    }
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    // One name already carrying the other ("Earthworm Jim HD" and "Earthworm
    // Jim HD: PC Port"): the suffix would only repeat it.
    if (
      normalize(game).includes(normalize(name)) ||
      normalize(name).includes(normalize(game))
    ) {
      return game;
    }
    return `${game} (${name})`;
  }
  private async addGame(parsedData: ParsedData, game: RecompGame) {
    const { title, dir } = game;
    if (!title || !dir) {
      parsedData.failed.push(
        `Game entry without name or folder skipped: ${JSON.stringify(title)}`,
      );
    } else if (!fs.existsSync(dir)) {
      parsedData.failed.push(`${title}: not installed (${dir} does not exist)`);
    } else if (game.launchOptions) {
      // RecompLauncher picks the game's own executable at launch.
      parsedData.success.push({
        extractedTitle: title,
        filePath: dir,
        launchOptions: game.launchOptions,
      });
    } else {
      const executables = await this.findExecutables(dir, game.chosen);
      const chosen =
        executables.length === 1
          ? executables[0]
          : this.guessExecutable(executables, game.identities);
      if (chosen) {
        parsedData.success.push({ extractedTitle: title, filePath: chosen });
      } else if (executables.length === 0) {
        parsedData.failed.push(`${title}: no executable found in ${dir}`);
      } else {
        parsedData.failed.push(
          `${title}: several executables found in ${dir}, choose one in RecompLauncher`,
        );
      }
    }
  }
  // Same guess as Quiver Launcher's parser: drop obvious helpers/installers
  // and pick the candidate named after the game (e.g. sm64.exe over
  // crashpad_handler.exe). Returns undefined when there is no confident pick.
  private guessExecutable(
    executables: string[],
    identities: (string | undefined)[],
  ): string | undefined {
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const stem = (file: string) =>
      normalize(path.basename(file, path.extname(file)));
    const helper =
      /crash|unins|setup|install|redist|elevate|update|settings|config|extract|helper/;
    const candidates = executables.filter(
      (file) => !helper.test(path.basename(file).toLowerCase()),
    );
    if (candidates.length === 1) {
      return candidates[0];
    }
    const ids = identities
      .filter((id) => !!id)
      .map(normalize)
      .filter((id) => id.length >= 3);
    const matches = candidates.filter((file) => {
      const name = stem(file);
      return (
        name.length >= 3 &&
        ids.some((id) => id.includes(name) || name.includes(id))
      );
    });
    // Prefer real executables over .bat/.cmd scripts, keeping the order.
    return (
      matches.find((file) => path.extname(file).toLowerCase() === ".exe") ??
      matches[0]
    );
  }
  // RecompLauncher's recorded executable first (Set Game Executable, or what
  // its setup left), then the folder's own programs, top level, then recursive.
  private async findExecutables(
    dir: string,
    chosen?: string,
  ): Promise<string[]> {
    if (chosen) {
      const file = path.isAbsolute(chosen) ? chosen : path.resolve(dir, chosen);
      if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return [file];
      }
    }
    const options = { cwd: dir, nocase: true, absolute: true };
    const topLevel = await glob("*.{exe,bat,cmd}", options);
    return topLevel.length ? topLevel : glob("**/*.{exe,bat,cmd}", options);
  }
}
