import { ParserInfo, GenericParser, ParsedData } from "../../models";
import { APP } from "../../variables";
import * as fs from "fs-extra";
import * as os from "os";
import * as path from "path";
import { glob } from "glob";

interface QuiverApp {
  title?: string;
  dir?: string;
  // Names the app goes by, to pick its executable among several.
  identities: (string | undefined)[];
  // Executables the player chose (paths) or Quiver 4 recorded (patterns).
  chosen?: (string | undefined)[];
  patterns?: string[];
  // Set when the shortcut starts the app through Quiver 4.
  launchOptions?: string;
}

export class QuiverLauncherParser implements GenericParser {
  private get lang() {
    return APP.lang.quiverLauncherParser;
  }
  getParserInfo(): ParserInfo {
    return {
      title: "Quiver Launcher",
      info: this.lang.docs__md.self.join(""),
      inputs: {
        quiverLauncherDir: {
          label: this.lang.dirInputTitle,
          placeholder: this.lang.dirInputPlaceholder[APP.osType],
          inputType: "dir",
          info: this.lang.docs__md.input.join(""),
          required: true,
        },
        quiverLauncherMode: {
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
        return reject(this.lang.errors.quiverLauncherNotCompatible);
      }
      const quiverDir: string = inputs.quiverLauncherDir;
      if (!quiverDir) {
        return reject(this.lang.errors.quiverLauncherDirRequired);
      }
      const launcherMode = !!inputs.quiverLauncherMode;
      try {
        const quiver4 = this.findQuiver4(quiverDir);
        if (quiver4) {
          resolve(
            await this.parseQuiver4(
              quiver4.exe,
              quiver4.dataDir,
              launcherMode,
              quiver4.portable,
            ),
          );
        } else if (!fs.existsSync(path.join(quiverDir, "apps.json"))) {
          reject(this.lang.errors.quiverLauncherNotFound);
        } else if (launcherMode) {
          reject(this.lang.errors.quiverLauncherModeNeedsV4);
        } else {
          resolve(await this.parseQuiver3(quiverDir));
        }
      } catch (err) {
        reject(this.lang.errors.fatalError__i.interpolate({ error: err }));
      }
    });
  }

  // Quiver 4's own rules (lib.rs): `data` beside a portable copy (portable.txt),
  // else %APPDATA%\com.quiverlauncher.app. The portable zip ships
  // QuiverLauncher.exe, the installer quiver-launcher.exe.
  private findQuiver4(quiverDir: string) {
    const portable = fs.existsSync(path.join(quiverDir, "portable.txt"));
    const exe = path.join(
      quiverDir,
      portable ? "QuiverLauncher.exe" : "quiver-launcher.exe",
    );
    const appData =
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    const dataDir = portable
      ? path.join(quiverDir, "data")
      : path.join(appData, "com.quiverlauncher.app");
    if (
      fs.existsSync(exe) &&
      fs.existsSync(path.join(dataDir, "installs.json"))
    ) {
      return { exe, dataDir, portable };
    }
  }

  private async parseQuiver4(
    quiverExe: string,
    dataDir: string,
    launcherMode: boolean,
    portable: boolean,
  ): Promise<ParsedData> {
    const parsedData: ParsedData = {
      executableLocation: quiverExe,
      success: [],
      failed: [],
    };
    const read = (file: string, fallback: any) => {
      const filePath = path.join(dataDir, file);
      return fs.existsSync(filePath) ? fs.readJsonSync(filePath) : fallback;
    };
    const installs: Record<string, any> = read("installs.json", {});
    const catalog: Record<string, any> = read("catalog.json", {});
    const library: any[] = read("library.json", []);
    // Quiver 4.3 writes paths inside a portable copy relative to its folder
    // ("./Apps/SM64"), so resolve them against it the way Quiver does on read.
    const root = portable ? path.resolve(dataDir, "..") : undefined;
    const pickedAppsDir: string | undefined = read("apps-folder.json", {}).path;
    const appsDir = pickedAppsDir
      ? path.resolve(root ?? dataDir, pickedAppsDir)
      : path.join(dataDir, "apps");
    const installBase = root ?? appsDir;
    for (const [id, install] of Object.entries(installs)) {
      const entry = catalog[id];
      const item = library.find((libraryItem) => libraryItem.id === id);
      const title: string | undefined =
        entry?.name ||
        item?.custom?.name ||
        item?.local?.name ||
        entry?.projectName;
      await this.addApp(
        parsedData,
        {
          title,
          dir: install.dir
            ? path.resolve(installBase, install.dir)
            : install.folder && path.join(appsDir, install.folder),
          identities: [install.folder, entry?.projectName, title],
          chosen: [install.launch?.executable, install.program],
          patterns: install.executables ?? [],
          launchOptions: launcherMode ? `--launch "${id}"` : undefined,
        },
        root,
      );
    }
    return parsedData;
  }

  private async parseQuiver3(quiverDir: string): Promise<ParsedData> {
    const parsedData: ParsedData = { success: [], failed: [] };
    const settingsPath = path.join(quiverDir, "settings.json");
    const settings = fs.existsSync(settingsPath)
      ? fs.readJsonSync(settingsPath)
      : {};
    // AppsPath can be relative to Quiver's folder.
    const appsDir = path.resolve(
      quiverDir,
      settings.AppsPath?.trim() || "Apps",
    );
    const apps: any[] =
      fs.readJsonSync(path.join(quiverDir, "apps.json")).apps ?? [];
    for (const app of apps) {
      await this.addApp(parsedData, {
        title: app.name,
        dir:
          app.installPath?.trim() ||
          (app.folderName && path.join(appsDir, app.folderName)),
        identities: [
          app.folderName,
          app.project,
          app.repository?.split("/").pop(),
          app.name,
        ],
      });
    }
    return parsedData;
  }

  private async addApp(
    parsedData: ParsedData,
    app: QuiverApp,
    portableRoot?: string,
  ) {
    const { title, dir } = app;
    if (!title || !dir) {
      parsedData.failed.push(
        `App entry without name or folder skipped: ${JSON.stringify(title ?? app.identities[0])}`,
      );
    } else if (!fs.existsSync(dir)) {
      parsedData.failed.push(`${title}: not installed (${dir} does not exist)`);
    } else if (fs.existsSync(path.join(dir, "install-incomplete.txt"))) {
      parsedData.failed.push(`${title}: installation is incomplete in ${dir}`);
    } else if (app.launchOptions) {
      // Quiver picks the executable itself at launch.
      parsedData.success.push({
        extractedTitle: title,
        filePath: dir,
        launchOptions: app.launchOptions,
      });
    } else {
      const executables = await this.findExecutables(
        dir,
        app.chosen ?? [],
        app.patterns ?? [],
        portableRoot,
      );
      const chosen =
        executables.length === 1
          ? executables[0]
          : this.guessExecutable(executables, app.identities);
      if (chosen) {
        parsedData.success.push({ extractedTitle: title, filePath: chosen });
      } else if (executables.length === 0) {
        parsedData.failed.push(`${title}: no executable found in ${dir}`);
      } else {
        parsedData.failed.push(
          `${title}: several executables found in ${dir}, choose one in Quiver Launcher`,
        );
      }
    }
  }

  // Quiver asks the user when there are several candidates and no saved
  // choice. Rather than skip the app, drop obvious helpers/installers and pick
  // the candidate named after the app (e.g. dusklight.exe over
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
    // Prefer real executables over .bat/.cmd scripts, keeping Quiver's order.
    return (
      matches.find((file) => path.extname(file).toLowerCase() === ".exe") ??
      matches[0]
    );
  }

  // Saved choices first (Quiver 4's Launch options or local program, then
  // Quiver 3's selected_executable.txt), then Quiver 4's recorded patterns,
  // then top-level, then recursive.
  private async findExecutables(
    appDir: string,
    chosen: (string | undefined)[],
    patterns: string[],
    portableRoot?: string,
  ): Promise<string[]> {
    const selectedFile = path.join(appDir, "selected_executable.txt");
    const saved = fs.existsSync(selectedFile)
      ? [...chosen, fs.readFileSync(selectedFile, "utf8").trim()]
      : chosen;
    for (const file of saved) {
      if (!file) continue;
      // Quiver 4.3's portable-relative choices name a file inside the Quiver
      // folder ("./tools/wine"); plain names stay relative to the app folder.
      const base =
        portableRoot && /^\.\.?(\\|\/|$)/.test(file) ? portableRoot : appDir;
      const selected = path.resolve(base, file);
      if (fs.statSync(selected, { throwIfNoEntry: false })?.isFile()) {
        return [selected];
      }
    }
    const options = { cwd: appDir, nocase: true, absolute: true };
    for (const pattern of patterns) {
      const found = await glob(pattern.replace(/\\/g, "/"), {
        ...options,
        matchBase: true,
        nodir: true,
      });
      if (found.length) {
        return found;
      }
    }
    const topLevel = await glob("*.{exe,bat,cmd}", options);
    return topLevel.length ? topLevel : glob("**/*.{exe,bat,cmd}", options);
  }
}
