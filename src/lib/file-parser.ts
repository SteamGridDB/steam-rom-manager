import {
  UserConfiguration,
  ParsedUserConfiguration,
  ParsedData,
  ParsedUserConfigurationFile,
  ParsedDataWithFuzzy,
  userAccountData,
  ParserVariableData,
  AllVariables,
  isVariable,
  EnvironmentVariables,
  isEnvironmentVariable,
  CustomVariables,
  UserExceptions,
  AppSettings,
  ParserType,
  initArtworkRecord,
  TitleModifiers,
  TitleModifierKey,
  TITLE_MODIFIER_KEYS,
} from "../models";
import { FuzzyMatcher } from "./fuzzy-matcher";
import { VariableParser } from "./variable-parser";
import "./replace-diacritics"; // String.prototype.replaceDiacritics
import { APP } from "../variables";
import { parsers } from "./parsers";
import * as parserInfo from "./parsers/available-parsers";
import { artworkTypes } from "./artwork-types";
import * as url from "./helpers/url";
import * as steam from "./helpers/steam";
import * as file from "./helpers/file";
import * as paths from "../paths";
import * as _ from "lodash";
import * as path from "path";
import * as fs from "fs-extra";
import * as os from "os";
import { glob, escape } from "glob";
import { getPath, getArgs, getStartDir } from "windows-shortcuts-ps";
import * as xdgparse from "xdg-parse";
import * as sgdbSearch from "./image-providers/sgdb-search";
import { TitleModifierHandler } from "./title-modifier-handler";
import { makeLaunchWrapper, wrapperExecutable } from "./launch-wrapper";
import { ruleFor, ruleTitle, searchQuery } from "../core/exceptions-format";

interface PreParserResult {
  superType: string;
  config: UserConfiguration;
  settings: AppSettings;
}

interface SteamDirectoriesResult extends PreParserResult {
  steamDirectory: { directory: string; data: userAccountData[] };
}

interface ParserResult extends PreParserResult {
  parsedData: ParsedData;
  filteredAccounts: { found: userAccountData[]; missing: string[] };
}

interface EmptyParsedConfigsResults extends PreParserResult {
  parsedData: ParsedData;
  parsedConfig: ParsedUserConfiguration;
  titleModifierHandler: TitleModifierHandler;
}

interface FuzzyMatchResults extends EmptyParsedConfigsResults {
  sortTitlesFromVariables: string[];
  variableFailures: boolean[];
}

interface ParsedConfigFilesResults extends PreParserResult {
  titleModifierHandler: TitleModifierHandler;
  parsedConfig: ParsedUserConfiguration;
}

interface ImagesResults {
  parsedConfig: ParsedUserConfiguration;
  titleModifierHandler: TitleModifierHandler;
}

// Runs the tasks given to it at most `max` at a time.
function concurrencyLimit(max: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  const next = () => {
    if (active < max && waiting.length) {
      active++;
      waiting.shift()();
    }
  };
  return <T>(task: () => Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      waiting.push(() =>
        task()
          .then(resolve, reject)
          .finally(() => {
            active--;
            next();
          }),
      );
      next();
    });
}

export class FileParser {
  private availableParsers = parsers;
  private customVariableData: CustomVariables = {};
  private userExceptions: UserExceptions = { exceptions: [], exclusions: [] };

  // Only the matcher is needed; FuzzyService (renderer) satisfies this.
  constructor(private fuzzyService: { fuzzyMatcher: FuzzyMatcher }) {}

  private get lang() {
    return APP.lang.fileParser;
  }

  setCustomVariables(data: CustomVariables) {
    this.customVariableData = data;
  }

  setUserExceptions(data: UserExceptions) {
    this.userExceptions = data;
  }

  getParserInfo(key: ParserType) {
    return this.availableParsers[key]
      ? this.availableParsers[key].getParserInfo()
      : undefined;
  }

  executeFileParser(configs: UserConfiguration[], settings: AppSettings) {
    let configPromises: Promise<ParsedUserConfiguration>[] = [];
    for (let i = 0; i < configs.length; i++) {
      let superType = parserInfo.superTypesMap[configs[i].parserType];
      configPromises.push(
        Promise.resolve({
          superType: superType,
          config: configs[i],
          settings: settings,
        })
          // pull in the data we will need to parse
          .then(this.preParserPromise.bind(this))
          .then(this.steamDirectoriesPromise.bind(this))
          .then(this.parserPromise.bind(this))

          .then(this.buildEmptyParsedConfigsPromise.bind(this))

          // in here is the title waterfall that we need to re-work
          .then(this.shortcutTitlesPromise.bind(this))
          .then(this.fuzzyMatchPromise.bind(this))
          .then(this.parsedConfigFilesPromise.bind(this))
          .then(this.shortcutsPromise.bind(this))
          .then(this.appendArgsPromise.bind(this))
          .then(this.launchWrapperPromise.bind(this))

          // exceptions are always last; they overwrite all other changes
          .then(this.userExceptionsPromise.bind(this))

          .then(this.imagesPromise.bind(this))
          .then(this.titleLockPromise.bind(this))
          .then(this.backedUpLocalImagesPromise.bind(this)),
      );
    }
    return Promise.all(configPromises)
      .then((parsedConfigs: ParsedUserConfiguration[]) => {
        let maxAccounts: number = Math.max(
          ...parsedConfigs.map(
            (x: ParsedUserConfiguration) => x.foundUserAccounts.length,
          ),
        );
        return { parsedConfigs, noUserAccounts: maxAccounts === 0 };
      })
      .catch((err) => {
        throw new Error(`File Parser Execution:\n ${err}`);
      });
  }

  private preParserPromise({
    superType,
    config,
    settings,
  }: PreParserResult): Promise<PreParserResult> {
    return new Promise<PreParserResult>((resolve, reject) => {
      try {
        let preParser = new VariableParser({ left: "${", right: "}" });
        // Parse environment variables on rom directory, start in path, executable path
        config.steamDirectory = preParser
          .setInput(config.steamDirectory)
          .parse()
          ? preParser.replaceVariables((variable) => {
              return this.getEnvironmentVariable(
                variable as EnvironmentVariables,
                settings,
              ).trim();
            })
          : null;
        if (superType === parserInfo.ROMType) {
          config.romDirectory = preParser.setInput(config.romDirectory).parse()
            ? preParser.replaceVariables((variable) => {
                return this.getEnvironmentVariable(
                  variable as EnvironmentVariables,
                  settings,
                ).trim();
              })
            : null;
          config.startInDirectory = preParser
            .setInput(config.startInDirectory)
            .parse()
            ? preParser.replaceVariables((variable) => {
                return this.getEnvironmentVariable(
                  variable as EnvironmentVariables,
                  settings,
                ).trim();
              })
            : null;
          config.executable.path = preParser
            .setInput(config.executable.path)
            .parse()
            ? preParser.replaceVariables((variable) => {
                return this.getEnvironmentVariable(
                  variable as EnvironmentVariables,
                  settings,
                ).trim();
              })
            : null;
        }
        let parser = this.getParserInfo(config.parserType);
        if (parser && parser.inputs) {
          for (var inputName in parser.inputs) {
            if (
              ["dir", "path"].includes(parser.inputs[inputName].inputType) &&
              typeof config.parserInputs[inputName] === "string"
            ) {
              config.parserInputs[inputName] = preParser
                .setInput(config.parserInputs[inputName] as string)
                .parse()
                ? preParser.replaceVariables((variable) => {
                    return this.getEnvironmentVariable(
                      variable as EnvironmentVariables,
                      settings,
                    ).trim();
                  })
                : null;
            }
          }
        }
        resolve({ superType: superType, config: config, settings: settings });
      } catch (e) {
        reject(`Preparser step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private steamDirectoriesPromise({
    superType,
    config,
    settings,
  }: PreParserResult): Promise<SteamDirectoriesResult> {
    return new Promise<SteamDirectoriesResult>((resolve, reject) => {
      try {
        let steamDirectory: { directory: string; data: userAccountData[] } = {
          directory: config.steamDirectory,
          data: [],
        };
        steam
          .getAvailableLogins(steamDirectory.directory)
          .then((data) => {
            steamDirectory.data = data;
            resolve({
              superType: superType,
              config: config,
              settings: settings,
              steamDirectory: steamDirectory,
            });
          })
          .catch((error) => {
            reject(error);
          });
      } catch (e) {
        reject(
          `Get steam directories step for "${config.configTitle}":\n ${e}`,
        );
      }
    });
  }

  private parserPromise({
    superType,
    config,
    settings,
    steamDirectory,
  }: SteamDirectoriesResult): Promise<ParserResult> {
    return new Promise<ParserResult>((resolve, reject) => {
      try {
        let parser = this.getParserInfo(config.parserType);
        if (parser) {
          const useGlobal = ((x) => x.length && x[0] == "Global")(
            config.userAccounts.specifiedAccounts,
          );
          let userFilter = useGlobal
            ? settings.environmentVariables.userAccounts
            : config.userAccounts.specifiedAccounts;
          let filteredAccounts: {
            found: userAccountData[];
            missing: string[];
          } = this.filterUserAccounts(
            steamDirectory.data,
            userFilter,
            config.steamDirectory,
          );
          let directories: string[] = undefined;
          if (superType === parserInfo.ROMType) {
            directories = [config.romDirectory];
          } else if (superType === parserInfo.ManualType) {
            directories = [config.parserInputs["manualManifests"] as string];
          } else {
            directories = filteredAccounts.found.map(
              (account: userAccountData) =>
                path.join(config.steamDirectory, "userdata", account.accountID),
            );
          }
          this.availableParsers[config.parserType]
            .execute(directories, config.parserInputs)
            .then((parsedData: ParsedData) => {
              resolve({
                superType: superType,
                config: config,
                settings: settings,
                parsedData: parsedData,
                filteredAccounts: filteredAccounts,
              });
            })
            .catch((error) => {
              reject(error);
            });
        } else {
          reject(
            this.lang.error.parserNotFound__i.interpolate({
              name: config.parserType,
            }),
          );
        }
      } catch (e) {
        reject(`Execute all parsers step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private buildEmptyParsedConfigsPromise({
    superType,
    config,
    settings,
    parsedData,
    filteredAccounts,
  }: ParserResult): Promise<EmptyParsedConfigsResults> {
    return new Promise<EmptyParsedConfigsResults>((resolve, reject) => {
      try {
        let parsedConfig: ParsedUserConfiguration = {
          configurationTitle: config.configTitle,
          parserId: config.parserId,
          parserType: config.parserType,
          shortcutPassthrough: config.executable.shortcutPassthrough,
          imageProviders: config.imageProviders,
          drmProtect: config.drmProtect,
          imageProviderAPIs: config.imageProviderAPIs,
          steamInputEnabled: config.steamInputEnabled,
          controllers: config.controllers,
          overlayImages: config.overlayImages,
          foundUserAccounts: filteredAccounts.found,
          missingUserAccounts: filteredAccounts.missing,
          steamDirectory: config.steamDirectory,
          files: [],
          failed: _.cloneDeep(parsedData.failed),
          excluded: [],
        };
        resolve({
          superType: superType,
          config: config,
          settings: settings,
          parsedData: parsedData,
          parsedConfig: parsedConfig,
          titleModifierHandler: new TitleModifierHandler(parsedData),
        });
      } catch (e) {
        reject(
          `Initialize parsed configs step for "${config.configTitle}":\n ${e}`,
        );
      }
    });
  }

  // maybe we should a shortcut parser (an extension glob parser)
  // then these shortcut promises could get kicked off this stack.

  private shortcutTitlesPromise({
    superType,
    config,
    settings,
    parsedData,
    parsedConfig,
    titleModifierHandler,
  }: EmptyParsedConfigsResults): Promise<EmptyParsedConfigsResults> {
    return new Promise<EmptyParsedConfigsResults>((resolve, reject) => {
      try {
        let shortcutPromises: Promise<void>[] = [];
        let usePassthrough =
          superType === parserInfo.ROMType &&
          config.executable.shortcutPassthrough;
        if (usePassthrough && os.type() == "Linux") {
          for (let i = 0; i < parsedData.success.length; i++) {
            if (
              path.extname(parsedData.success[i].filePath).toLowerCase() ===
              ".desktop"
            ) {
              let shortcutPromise: Promise<void> = fs.promises
                .open(parsedData.success[i].filePath, "r")
                .then((filehandle) => {
                  return filehandle.readFile("utf8");
                })
                .then((fileData) => {
                  let entry = xdgparse.parse(fileData)["Desktop Entry"];
                  titleModifierHandler.advanceModifier(
                    i,
                    "postShortcutPassthrough",
                    entry["Name"],
                  );
                });
              shortcutPromises.push(shortcutPromise);
            }
          }
        } else if (usePassthrough && os.type() == "Windows_NT") {
          // For now explicitly do nothing; Windows .lnk files do not carry metadata that could reasonably be pulled out as the title.
          for (let i = 0; i < parsedData.success.length; i++) {
            titleModifierHandler.advanceModifier(
              i,
              "postShortcutPassthrough",
              titleModifierHandler.latestTitle[i],
            );
          }
        }

        Promise.all(shortcutPromises)
          .then(() => {
            resolve({
              superType: superType,
              config: config,
              settings: settings,
              parsedData: parsedData,
              parsedConfig: parsedConfig,
              titleModifierHandler: titleModifierHandler,
            });
          })
          .catch((error) => {
            reject(
              `Linux shortcuts step for "${config.configTitle}":\n ${error}`,
            );
          });
      } catch (e) {
        reject(`Linux shortcuts step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private fuzzyMatchPromise({
    superType,
    config,
    settings,
    parsedData,
    parsedConfig,
    titleModifierHandler,
  }: EmptyParsedConfigsResults): Promise<FuzzyMatchResults> {
    return new Promise((resolve, reject) => {
      try {
        let sortTitlesFromVariables: string[] = null;
        let variableFailures: boolean[] = Array(parsedData.success.length).fill(
          false,
        );
        if (
          superType === parserInfo.ROMType ||
          superType === parserInfo.ManualType
        ) {
          const extractedTitles = parsedData.success.map(
            (ps) => ps.extractedTitle,
          );
          if (config.titleFromVariable.limitToGroups) {
            const titlesFromVariables = this.getTitlesFromVariables(
              config.titleFromVariable,
              extractedTitles,
            );

            for (let i = 0; i < parsedData.success.length; i++) {
              if (titlesFromVariables[i] !== null) {
                titleModifierHandler.advanceModifier(
                  i,
                  "postCustomVariables",
                  titlesFromVariables[i],
                );
              } else if (
                config.titleFromVariable.skipFileIfVariableWasNotFound
              ) {
                variableFailures[i] = true;
              }
            }
          }
          if (config.sortAsFromVariable.limitToGroups) {
            sortTitlesFromVariables = this.getSortTitlesFromVariables(
              config["sortAsFromVariable"],
              extractedTitles,
            );
          }
          const fuzzyTitles = this.fuzzyService.fuzzyMatcher.fuzzyMatch(
            config.fuzzyMatch,
            titleModifierHandler,
          );
          for (let i = 0; i < parsedData.success.length; i++) {
            if (fuzzyTitles[i] !== null) {
              titleModifierHandler.advanceModifier(
                i,
                "postFuzzy",
                fuzzyTitles[i],
              );
            }
          }
        }
        resolve({
          superType: superType,
          config: config,
          settings: settings,
          parsedData: parsedData,
          parsedConfig: parsedConfig,
          titleModifierHandler: titleModifierHandler,
          sortTitlesFromVariables: sortTitlesFromVariables,
          variableFailures: variableFailures,
        });
      } catch (e) {
        reject(`Fuzzy matching step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private parsedConfigFilesPromise({
    superType,
    config,
    settings,
    parsedData,
    parsedConfig,
    titleModifierHandler,
    sortTitlesFromVariables,
    variableFailures,
  }: FuzzyMatchResults): Promise<ParsedConfigFilesResults> {
    return new Promise((resolve, reject) => {
      try {
        let vParser = new VariableParser({ left: "${", right: "}" });
        let launcherMode = !!(
          config.parserInputs.epicLauncherMode ||
          config.parserInputs.legendaryLauncherMode ||
          config.parserInputs.gogLauncherMode ||
          config.parserInputs.amazonGamesLauncherMode ||
          config.parserInputs.uplayLauncherMode ||
          config.parserInputs.UWPLauncherMode ||
          config.parserInputs.eaLauncherMode ||
          config.parserType === "Battle.net"
        );
        for (let i = 0; i < parsedData.success.length; i++) {
          if (variableFailures[i]) {
            parsedConfig.failed.push(
              `Failing ${parsedData.success[i].filePath}\n User selected skip if variable not found and no variable matched ${parsedData.success[i].extractedTitle}`,
            );
            continue;
          }

          let executableLocation: string = undefined;
          let startInDir: string = undefined;
          let appendArgsToExecutable: boolean = undefined;

          if (superType === parserInfo.ManualType) {
            executableLocation = parsedData.success[i].filePath;
            startInDir =
              parsedData.success[i].startInDirectory ||
              path.dirname(executableLocation);
            appendArgsToExecutable =
              parsedData.success[i].appendArgsToExecutable;
          } else if (superType === parserInfo.ROMType) {
            executableLocation =
              config.executable.path || parsedData.success[i].filePath;
            startInDir =
              config.startInDirectory || path.dirname(executableLocation);
            appendArgsToExecutable = config.executable.appendArgsToExecutable;
          } else if (superType === parserInfo.PlatformType) {
            if (launcherMode) {
              executableLocation = parsedData.executableLocation;
            } else {
              executableLocation = parsedData.success[i].filePath;
            }
            startInDir =
              parsedData.success[i].startInDirectory ||
              path.dirname(executableLocation);
            appendArgsToExecutable = false;
          } else if (superType === parserInfo.ArtworkOnlyType) {
            executableLocation = parsedData.success[i].extractedAppId;
            startInDir = "";
            appendArgsToExecutable = false;
          }

          let newFile: ParsedUserConfigurationFile = {
            steamCategories: undefined,
            executableLocation: executableLocation || "",
            modifiedExecutableLocation: undefined,
            startInDirectory: startInDir || "",
            argumentString: undefined,
            compatToolName:
              config.compatToolName === steam.COMPAT_CUSTOM
                ? config.compatToolNameCustom || ""
                : config.compatToolName || "",
            appendArgsToExecutable: appendArgsToExecutable,
            resolvedLocalImages: initArtworkRecord<string[]>(() => []),
            resolvedDefaultImages: initArtworkRecord<string[]>(() => []),
            defaultImage: initArtworkRecord<string>(() => null),
            backupImage: initArtworkRecord<string>(() => null),
            localImages: initArtworkRecord<string[]>(() => []),
            titles: titleModifierHandler.getTitleModifiers(i), // at this point includes up to and incl. postFuzzy
            sortAsTitle: sortTitlesFromVariables
              ? sortTitlesFromVariables[i] || ""
              : "",
            filePath: parsedData.success[i].filePath || "",
            parserLaunchWrapper: parsedData.success[i].launchWrapper,
            imagePool: undefined,
            onlineImageQueries: undefined,
          };

          if (config.parserType === "GOG Galaxy") {
            newFile.gogId = parsedData.success[i].extractedAppId;
          }

          // In setting the modified title any of the previous titles can be used (extracted, postshortcut, postcv, postfuzzy)
          let variableData = this.makeVariableData(
            config,
            settings,
            newFile,
            titleModifierHandler.getTitleModifiers(i),
          );

          let modifiedTitle = "";
          if (config.titleModifier) {
            modifiedTitle = vParser.setInput(config.titleModifier).parse()
              ? vParser.replaceVariables((variable) => {
                  return this.getVariable(
                    variable as AllVariables,
                    variableData,
                  ).trim();
                })
              : "";
          }
          titleModifierHandler.advanceModifier(
            i,
            "postTitleModifier",
            modifiedTitle,
          );
          // explicitly make postTitleModifier title available as a variable
          // so the rest of the modifiers can use it.
          variableData.titles = titleModifierHandler.getTitleModifiers(i);

          if (superType === parserInfo.ManualType) {
            newFile.argumentString = parsedData.success[i].launchOptions || "";
          } else if (superType === parserInfo.ROMType) {
            newFile.argumentString = vParser
              .setInput(config.executableArgs)
              .parse()
              ? vParser.replaceVariables((variable) => {
                  return this.getVariable(
                    variable as AllVariables,
                    variableData,
                  ).trim();
                })
              : "";
          } else if (superType === parserInfo.PlatformType) {
            newFile.argumentString = launcherMode
              ? parsedData.success[i].launchOptions || ""
              : parsedData.success[i].fileLaunchOptions || "";
          } else if (superType === parserInfo.ArtworkOnlyType) {
            newFile.argumentString = "";
          }
          if (config.executableModifier) {
            newFile.modifiedExecutableLocation = vParser
              .setInput(config.executableModifier)
              .parse()
              ? vParser.replaceVariables((variable) => {
                  return this.getVariable(
                    variable as AllVariables,
                    variableData,
                  ).trim();
                })
              : "";
          } else {
            newFile.modifiedExecutableLocation = newFile.executableLocation
              ? `"${newFile.executableLocation}"`
              : "";
          }
          newFile.onlineImageQueries = config.onlineImageQueries
            .map((query) => {
              return vParser.setInput(query).parse()
                ? vParser.replaceVariables((variable) => {
                    return this.getVariable(
                      variable as AllVariables,
                      variableData,
                    );
                  })
                : null;
            })
            .filter((parsed) => !!parsed);
          if (config.imagePool) {
            newFile.imagePool = vParser.setInput(config.imagePool).parse()
              ? vParser.replaceVariables((variable) => {
                  return this.getVariable(
                    variable as AllVariables,
                    variableData,
                  ).trim();
                })
              : "";
          } else {
            newFile.imagePool = titleModifierHandler.latestTitle[i];
          }

          // Use the Steam Category field as-is (trimmed, with blanks removed).
          // If no categories are set, leave it empty so no Steam collection is
          // created for these games (see issue #819) — do NOT fall back to the
          // parser's config title.
          newFile.steamCategories = config.steamCategories
            .map((cat) => cat.trim())
            .filter((cat) => cat.length > 0);

          parsedConfig.files.push(newFile);
        }
        // From here on titles are looked up by position in `files`: drop
        // the skipped ones' so later files keep their own titles.
        titleModifierHandler.applyExclusions(
          new Set(
            parsedData.success
              .map((_file, i) => i)
              .filter((i) => variableFailures[i]),
          ),
        );
        resolve({
          superType: superType,
          config: config,
          settings: settings,
          parsedConfig: parsedConfig,
          titleModifierHandler: titleModifierHandler,
        });
      } catch (e) {
        reject(`Add parsed files step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private shortcutsPromise({
    superType,
    config,
    settings,
    parsedConfig,
    titleModifierHandler,
  }: ParsedConfigFilesResults): Promise<ParsedConfigFilesResults> {
    return new Promise((resolve, reject) => {
      try {
        let shortcutPromises: Promise<void>[] = [];
        if (
          superType === parserInfo.ROMType &&
          parsedConfig.shortcutPassthrough &&
          os.type() == "Windows_NT"
        ) {
          let indices: number[] = [];
          let shortcutPaths: string[] = [];
          for (let i = 0; i < parsedConfig.files.length; i++) {
            if (
              path.extname(parsedConfig.files[i].filePath).toLowerCase() ===
              ".lnk"
            ) {
              indices.push(i);
              shortcutPaths.push(parsedConfig.files[i].filePath);
            }
          }
          shortcutPromises.push(
            getPath(shortcutPaths)
              .then((actuals: string[]) => {
                return getStartDir(shortcutPaths).then((starts: string[]) => {
                  return { actuals: actuals, starts: starts };
                });
              })
              .then(
                ({
                  actuals,
                  starts,
                }: {
                  actuals: string[];
                  starts: string[];
                }) => {
                  return getArgs(shortcutPaths).then((args: string[]) => {
                    return { actuals: actuals, starts: starts, args: args };
                  });
                },
              )
              .then(
                ({
                  actuals,
                  starts,
                  args,
                }: {
                  actuals: string[];
                  starts: string[];
                  args: string[];
                }) => {
                  for (let i = 0; i < indices.length; i++) {
                    let index = indices[i];
                    parsedConfig.files[index].modifiedExecutableLocation =
                      `"${actuals[i]}"`;
                    parsedConfig.files[index].startInDirectory =
                      starts[i] || path.dirname(actuals[i]);
                    parsedConfig.files[index].argumentString = args[i] || "";
                  }
                },
              ),
          );
        }
        if (
          superType === parserInfo.ROMType &&
          parsedConfig.shortcutPassthrough &&
          os.type() == "Linux"
        ) {
          for (let j = 0; j < parsedConfig.files.length; j++) {
            if (
              path.extname(parsedConfig.files[j].filePath).toLowerCase() ===
              ".desktop"
            ) {
              let shortcutPromise: Promise<void> = fs.promises
                .readFile(parsedConfig.files[j].filePath, "utf8")
                .then((data) => {
                  let entry = xdgparse.parse(data)["Desktop Entry"];
                  let splitExec = String(entry["Exec"]).match(
                    /(?:(?:\S*\\\s)+|(?:[^\s"]+|"[^"]*"))+/g,
                  );
                  let modifiedExecutableLocation = splitExec.shift();
                  parsedConfig.files[j].modifiedExecutableLocation =
                    modifiedExecutableLocation;
                  parsedConfig.files[j].startInDirectory =
                    (entry["Path"] && String(entry["Path"])) ||
                    path.dirname(modifiedExecutableLocation.replace(/"/g, ""));
                  // Field codes (%U, %f, ...) are for the desktop's launcher
                  // to fill in; Steam would pass them on as they are.
                  parsedConfig.files[j].argumentString = splitExec
                    .filter((arg) => !/^%[fFuUdDnNickvm]$/.test(arg))
                    .join(" ");
                });
              shortcutPromises.push(shortcutPromise);
            }
          }
        }
        Promise.all(shortcutPromises)
          .then(() => {
            resolve({
              superType: superType,
              config: config,
              settings: settings,
              parsedConfig: parsedConfig,
              titleModifierHandler: titleModifierHandler,
            });
          })
          .catch((error) => {
            reject(
              `Shortcut passthrough step for "${config.configTitle}":\n ${error}`,
            );
          });
      } catch (e) {
        reject(`Shortcut passthrough step for "${config.configTitle}":\n ${e}`);
      }
    });
  }

  private appendArgsPromise({
    superType,
    config,
    settings,
    parsedConfig,
    titleModifierHandler,
  }: ParsedConfigFilesResults): Promise<ParsedConfigFilesResults> {
    return new Promise((resolve, reject) => {
      try {
        for (let j = 0; j < parsedConfig.files.length; j++) {
          if (parsedConfig.files[j].appendArgsToExecutable) {
            parsedConfig.files[j].modifiedExecutableLocation =
              `${parsedConfig.files[j].modifiedExecutableLocation} ${parsedConfig.files[j].argumentString}`;
            parsedConfig.files[j].argumentString = "";
          }
          parsedConfig.files[j].modifiedExecutableLocation =
            parsedConfig.files[j].modifiedExecutableLocation.trim();
        }
        resolve({
          superType: superType,
          config: config,
          settings: settings,
          parsedConfig: parsedConfig,
          titleModifierHandler,
        });
      } catch (e) {
        reject(
          `Append args to executable step for ${config.configTitle}:\n ${e}`,
        );
      }
    });
  }

  // Wrapped games (the parser's "Wrap shortcut in a shell script", or a
  // parser's own wrapper): the shortcut runs SRM's launch script, which runs
  // the game. Before the exceptions, which match games by app id: the
  // script's executable is part of it.
  private launchWrapperPromise({
    superType,
    config,
    settings,
    parsedConfig,
    titleModifierHandler,
  }: ParsedConfigFilesResults): Promise<ParsedConfigFilesResults> {
    return new Promise((resolve, reject) => {
      try {
        if (superType !== parserInfo.ArtworkOnlyType) {
          for (const file of parsedConfig.files) {
            if (!file) continue;
            // Steam would run the shell script with a forced compatibility
            // tool (Proton...), which can't: those games stay unwrapped.
            if (
              os.type() === "Linux" &&
              file.compatToolName &&
              file.compatToolName !== steam.COMPAT_NONE
            ) {
              continue;
            }
            file.launchWrapper = makeLaunchWrapper(
              file.modifiedExecutableLocation,
              config.scriptWrapper,
              file.parserLaunchWrapper,
            );
            if (file.launchWrapper) {
              file.modifiedExecutableLocation = wrapperExecutable();
            }
          }
        }
        resolve({
          superType,
          config,
          settings,
          parsedConfig,
          titleModifierHandler,
        });
      } catch (e) {
        reject(`Launch wrapper step for ${config.configTitle}:
 ${e}`);
      }
    });
  }

  private userExceptionsPromise({
    superType,
    config,
    settings,
    parsedConfig,
    titleModifierHandler,
  }: ParsedConfigFilesResults): Promise<ParsedConfigFilesResults> {
    return new Promise((resolve, reject) => {
      try {
        const excludeIndices: Set<number> = new Set();
        for (let i = 0; i < parsedConfig.files.length; i++) {
          // Rules made on the Add Games page match a game by its app id
          // (artwork-only parsers: the Steam app id), others by its title.
          let shortAppId: string;
          if (superType === parserInfo.ArtworkOnlyType) {
            shortAppId = parsedConfig.files[
              i
            ].modifiedExecutableLocation.replace(/\"/g, "");
          } else {
            shortAppId = steam.generateShortAppId(
              parsedConfig.files[i].modifiedExecutableLocation,
              parsedConfig.files[i].titles.extracted,
            );
          }
          const extractedTitle = parsedConfig.files[i].titles.extracted;
          const exclusion = ruleFor(
            this.userExceptions.exclusions,
            shortAppId,
            extractedTitle,
          );
          if (exclusion) {
            parsedConfig.excluded.push({
              exclusionId: exclusion.id,
              title: ruleTitle(exclusion) || extractedTitle,
              filePath: parsedConfig.files[i].filePath,
            });
            parsedConfig.files[i] = null;
            excludeIndices.add(i);
            continue;
          }
          const exceptions = ruleFor(
            this.userExceptions.exceptions,
            shortAppId,
            extractedTitle,
          );
          if (exceptions) {
            if (exceptions && exceptions.newTitle) {
              titleModifierHandler.advanceModifier(
                i,
                "final",
                exceptions.newTitle,
              );
            }
            if (exceptions && exceptions.commandLineArguments) {
              parsedConfig.files[i].argumentString =
                exceptions.commandLineArguments;
            }
            // Per-game compat-tool override: undefined = inherit the parser
            // default already seeded above; COMPAT_NONE opts this game out;
            // any other string forces that specific tool.
            if (exceptions && exceptions.compatToolName !== undefined) {
              parsedConfig.files[i].compatToolName = exceptions.compatToolName;
            }
            const query = searchQuery(exceptions);
            if (exceptions && !exceptions.excludeArtwork && query) {
              parsedConfig.files[i].onlineImageQueries = [query];
              parsedConfig.files[i].imagePool = query;
            }
            if (exceptions && exceptions.excludeArtwork) {
              parsedConfig.files[i].onlineImageQueries = [];
            }
          }
        }
        titleModifierHandler.applyExclusions(excludeIndices);
        parsedConfig.files = parsedConfig.files.filter((x) => !!x);

        resolve({
          superType: superType,
          config: config,
          settings: settings,
          parsedConfig: parsedConfig,
          titleModifierHandler: titleModifierHandler,
        });
      } catch (e) {
        reject(`Apply user exceptions step for ${config.configTitle}:\n ${e}`);
      }
    });
  }

  private imagesPromise({
    superType,
    config,
    settings,
    parsedConfig,
    titleModifierHandler,
  }: ParsedConfigFilesResults): Promise<ImagesResults> {
    return new Promise((resolve, reject) => {
      try {
        let extRegex = /png|tga|jpg|jpeg|webp/i;
        let defaultPromises: Promise<void>[] = [];
        let localPromises: Promise<void>[] = [];
        let vParser = new VariableParser({ left: "${", right: "}" });
        for (const artworkType of artworkTypes) {
          defaultPromises.push(
            this.resolveFieldGlobs(
              ["defaultImage", artworkType],
              config,
              settings,
              parsedConfig,
              vParser,
              titleModifierHandler,
            ).then((fieldData) => {
              for (let j = 0; j < fieldData.parsedConfig.files.length; j++) {
                parsedConfig.files[j].resolvedDefaultImages[artworkType] =
                  fieldData.resolvedGlobs[j];
                for (let k = 0; k < fieldData.resolvedFiles[j].length; k++) {
                  const item = fieldData.resolvedFiles[j][k];
                  if (extRegex.test(path.extname(item))) {
                    parsedConfig.files[j].defaultImage[artworkType] =
                      url.encodeFile(item);
                    break;
                  }
                }
              }
            }),
          );
          localPromises.push(
            this.resolveFieldGlobs(
              ["localImages", artworkType],
              config,
              settings,
              parsedConfig,
              vParser,
              titleModifierHandler,
            ).then((fieldData) => {
              for (let j = 0; j < fieldData.parsedConfig.files.length; j++) {
                parsedConfig.files[j].resolvedLocalImages[artworkType] =
                  fieldData.resolvedGlobs[j];
                parsedConfig.files[j].localImages[artworkType] =
                  fieldData.resolvedFiles[j]
                    .filter((item) => {
                      return extRegex.test(path.extname(item));
                    })
                    .map((item) => {
                      return url.encodeFile(item);
                    });
              }
            }),
          );
        }
        // (a failed glob fails the step, rather than leaving it pending)
        Promise.all([...localPromises, ...defaultPromises])
          .then(() => {
            resolve({
              parsedConfig,
              titleModifierHandler,
            });
          })
          .catch((e) =>
            reject(
              `Resolve images step for "${parsedConfig.configurationTitle}":\n ${e}`,
            ),
          );
      } catch (e) {
        reject(
          `Resolve images step for "${parsedConfig.configurationTitle}":\n ${e}`,
        );
      }
    });
  }

  private titleLockPromise({
    parsedConfig,
    titleModifierHandler,
  }: ImagesResults): Promise<ParsedUserConfiguration> {
    return new Promise((resolve, reject) => {
      try {
        for (let i = 0; i < parsedConfig.files.length; i++) {
          titleModifierHandler.lockModifier(i);
          parsedConfig.files[i].titles =
            titleModifierHandler.getTitleModifiers(i);
        }
        resolve(parsedConfig);
      } catch (e) {
        reject(
          `Title lock failed for "${parsedConfig.configurationTitle}":\n ${e}`,
        );
      }
    });
  }

  private backedUpLocalImagesPromise(
    parsedConfig: ParsedUserConfiguration,
  ): Promise<ParsedUserConfiguration> {
    return new Promise((resolve, reject) => {
      try {
        let backedupPromises: Promise<void>[] = [];
        if (parsedConfig.drmProtect) {
          // One SteamGridDB lookup per query (files can share one), a few at
          // a time: thousands at once get rate-limited, and a failed lookup
          // (e.g. offline) just means no backups are found.
          const limit = concurrencyLimit(8);
          const lookups = new Map<string, Promise<number[]>>();
          const lookup = (query: string) => {
            if (!lookups.has(query)) {
              lookups.set(
                query,
                limit(() => sgdbSearch.retrieveIdsFromTitle(query)).catch(
                  (): number[] => [],
                ),
              );
            }
            return lookups.get(query);
          };
          for (let j = 0; j < parsedConfig.files.length; j++) {
            if (!parsedConfig.files[j].onlineImageQueries.length) {
              continue;
            }
            backedupPromises.push(
              lookup(parsedConfig.files[j].onlineImageQueries[0]).then(
                (possibleGameIds: number[]) => {
                  if (!possibleGameIds.length) {
                    return;
                  }
                  return Promise.all(
                    artworkTypes.map((artworkType) =>
                      glob(`${possibleGameIds[0]}.*`, {
                        dot: true,
                        cwd: path.join(
                          paths.userDataDir,
                          "artworkBackups",
                          artworkType,
                        ),
                        absolute: true,
                      }).then((localBackups: string[]) => {
                        parsedConfig.files[j].backupImage[artworkType] =
                          localBackups.length
                            ? url.encodeFile(localBackups[0])
                            : undefined;
                      }),
                    ),
                  ).then(() => {});
                },
              ),
            );
          }
        }
        Promise.all(backedupPromises)
          .then(() => {
            resolve(parsedConfig);
          })
          .catch((e) => {
            reject(
              `Backed up images step for "${parsedConfig.configurationTitle}":\n ${e}`,
            );
          });
      } catch (e) {
        reject(
          `Backed up images step for "${parsedConfig.configurationTitle}":\n ${e}`,
        );
      }
    });
  }

  private _groupsHelper(
    variableConfig: UserConfiguration[
      | "titleFromVariable"
      | "sortAsFromVariable"],
  ) {
    return (
      _.intersectionWith(
        variableConfig.limitToGroups,
        Object.keys(this.customVariableData),
      ) || []
    );
  }

  private getTitlesFromVariables(
    variableConfig: UserConfiguration["titleFromVariable"],
    extractedTitles: string[],
  ) {
    const titles = Array(extractedTitles.length).fill(null);
    const groups = this._groupsHelper(variableConfig);
    const useCaseInsensitive = variableConfig.caseInsensitiveVariables;
    // Case-insensitive: each group's keys by their lowercase, built once
    // (not a scan of every key for every title; mapping files can be huge).
    const lowercaseKeys = useCaseInsensitive
      ? groups.map((group) => {
          const keys = new Map<string, string>();
          for (const key in this.customVariableData[group]) {
            const lower = key.toLowerCase();
            if (!keys.has(lower)) keys.set(lower, key);
          }
          return keys;
        })
      : [];

    for (let i = 0; i < extractedTitles.length; i++) {
      const currentTitle = extractedTitles[i];
      for (let j = 0; j < groups.length; j++) {
        const groupData = this.customVariableData[groups[j]];
        let match = null;

        // Compute the matching key
        if (useCaseInsensitive) {
          match = lowercaseKeys[j].get(currentTitle.toLowerCase()) ?? null;
        } else if (groupData[currentTitle] !== undefined) {
          match = currentTitle;
        }

        if (match) {
          let titleMappingValue = groupData[match];
          if (typeof titleMappingValue === "string") {
            titles[i] = titleMappingValue;
            break;
          } else if (
            typeof titleMappingValue === "object" &&
            "DisplayTitle" in titleMappingValue
          ) {
            titles[i] = titleMappingValue["DisplayTitle"];
            break;
          }
        }
      }
    }
    return titles;
  }

  private getSortTitlesFromVariables(
    variableConfig: UserConfiguration["sortAsFromVariable"],
    latestTitle: string[],
  ): string[] {
    const sortAsTitles = Array(latestTitle.length).fill(null);
    const groups = this._groupsHelper(variableConfig);
    for (let i = 0; i < latestTitle.length; i++) {
      for (let j = 0; j < groups.length; j++) {
        const groupData = this.customVariableData[groups[j]];
        // Compute the matching key
        if (groupData[latestTitle[i]]) {
          let titleMappingValue = groupData[latestTitle[i]];
          if (
            typeof titleMappingValue === "object" &&
            "SortAsTitle" in titleMappingValue
          ) {
            sortAsTitles[i] = titleMappingValue["SortAsTitle"];
            break;
          }
        }
      }
    }
    return sortAsTitles;
  }

  private filterUserAccounts(
    accountData: userAccountData[],
    nameFilter: string[],
    steamDirectory: string,
  ) {
    let data: { found: userAccountData[]; missing: string[] } = {
      found: [],
      missing: [],
    };
    if (nameFilter.length === 0) {
      data.found = _.cloneDeep(accountData);
    } else {
      data.found = accountData.filter(
        (item) =>
          nameFilter.indexOf(item.name) >= 0 ||
          nameFilter.indexOf(item.accountID) >= 0,
      );
      data.missing = nameFilter.filter(
        (filt) =>
          data.found.map((item) => item.name).indexOf(filt) < 0 &&
          data.found.map((item) => item.accountID).indexOf(filt) < 0,
      );
      data.found = data.found.filter((item) =>
        file.validatePath(
          path.join(steamDirectory, "userdata", item.accountID),
          true,
        ),
      );
    }
    return data;
  }

  validateFieldGlob(input: string) {
    let vParser = new VariableParser({ left: "${", right: "}" });
    return vParser.setInput(input).isValid()
      ? null
      : APP.lang.parsers.service.validationErrors.variableString__md;
  }

  private resolveFieldGlobs(
    fieldPath: string[],
    config: UserConfiguration,
    settings: AppSettings,
    parsedConfig: ParsedUserConfiguration,
    vParser: VariableParser,
    titleModifierHandler: TitleModifierHandler,
  ) {
    let promises: Promise<void>[] = [];
    let resolvedGlobs: string[][] = [];
    let resolvedFiles: string[][] = [];

    for (let i = 0; i < parsedConfig.files.length; i++) {
      resolvedGlobs.push([]);
      resolvedFiles.push([]);
      const fieldValue: string = _.get(config, fieldPath) as string;
      if (fieldValue) {
        const variableData = this.makeVariableData(
          config,
          settings,
          parsedConfig.files[i],
          titleModifierHandler.getTitleModifiers(i),
        );
        const cwd = config.romDirectory;
        // this is hacky af, figure out a better way to do escaping for glob
        let missingGogId = false;
        const parsedGlob = vParser.setInput(fieldValue).parse()
          ? vParser.replaceVariables((variable) => {
              if (variable.toUpperCase() === "GOGID" && !variableData.gogId) {
                missingGogId = true;
                return "";
              }
              return escape(
                this.getVariable(
                  variable as AllVariables,
                  variableData,
                ).replaceAll("\\", "/"),
              );
            })
          : "";
        if (missingGogId) continue;
        const swapString = "$:$:$";
        let replacedGlob = path.resolve(
          cwd,
          parsedGlob.replaceAll("\\", swapString),
        );
        replacedGlob = replacedGlob
          .replaceAll("\\", "/")
          .replaceAll(swapString, "\\");
        resolvedGlobs[i].push(replacedGlob);
        replacedGlob = replacedGlob.split(/\s/).join(" ");
        promises.push(
          glob(replacedGlob, {
            dot: true,
            realpath: true,
            cwd: cwd,
            follow: true,
          }).then((files: string[]) => {
            resolvedFiles[i] = files;
          }),
        );
      }
    }
    return Promise.all(promises).then(() => {
      return { config, parsedConfig, resolvedGlobs, resolvedFiles };
    });
  }

  execRegex(output: string) {
    let match = /^\/(.*?)\/([giu]{0,3})\|(.*?)(?:\|(.*?))?$/.exec(output);
    if (match) {
      let regex = new RegExp(match[1], match[2] || "");
      let replaceText = match[4];
      if (typeof replaceText === "string") {
        return match[3].replace(regex, replaceText);
      } else {
        let innerMatch = match[3].match(regex);
        let regexOutput = "";
        if (innerMatch !== null) {
          for (let i = 1; i < innerMatch.length; i++) {
            if (innerMatch[i]) {
              regexOutput += innerMatch[i];
            }
          }
          if (regexOutput.length === 0) {
            regexOutput = innerMatch[0];
          }
        }
        return regexOutput;
      }
    }

    match = /^uc\|(.*)$/i.exec(output);
    if (match) {
      return match[1].toUpperCase();
    }

    match = /^lc\|(.*)$/i.exec(output);
    if (match) {
      return match[1].toLowerCase();
    }

    match = /^rdc\|(.*)$/i.exec(output);
    if (match) {
      return match[1].replaceDiacritics();
    }

    // ${cv:group1,group2|input}: input's value in those custom variable
    // groups (any group if none are named).
    match = /^cv:?(.*)\|(.+)$/i.exec(output);
    if (match) {
      let groups = match[1]
        ? _.intersection(
            Object.keys(this.customVariableData),
            match[1].split(",").map((group) => group.trim()),
          )
        : Object.keys(this.customVariableData);
      for (let i = 0; i < groups.length; i++) {
        const value = this.customVariableData[groups[i]][match[2]];
        if (value !== undefined) {
          return typeof value === "object" ? value.DisplayTitle : value;
        }
      }
      return "undefined";
    }

    match = /^os:(.+?)\|(.*?)(?:\|(.*?))?$/i.exec(output);
    if (match) {
      const regexPlatform = match[1].toLowerCase();
      if (
        regexPlatform === "win" ||
        regexPlatform === "mac" ||
        regexPlatform === "linux"
      ) {
        const platformMap: { [k: string]: string } = {
          win32: "win",
          linux: "linux",
          darwin: "mac",
        };
        const platform = platformMap[os.platform()];
        if (platform) {
          return (platform === regexPlatform ? match[2] : match[3]) || "";
        }
      }
    }
    return output;
  }

  getEnvironmentVariable(
    variable: EnvironmentVariables,
    settings: AppSettings,
  ) {
    let output = variable as string;
    switch (<EnvironmentVariables>variable.toUpperCase()) {
      case "/":
        output = path.sep;
        break;
      case "SRMDIR":
        output = APP.srmdir;
        break;
      case "STEAMDIRGLOBAL":
        output = settings.environmentVariables.steamDirectory;
        break;
      case "ROMSDIRGLOBAL":
        output = settings.environmentVariables.romsDirectory;
        break;
      case "RETROARCHPATH":
        output = settings.environmentVariables.retroarchPath;
        break;
      case "RACORES":
        output = settings.environmentVariables.raCoresDirectory;
        break;
      case "LOCALIMAGESDIR":
        output = settings.environmentVariables.localImagesDirectory;
        break;
      default:
        output = this.execRegex(output);
        break;
    }
    return output || "";
  }

  private getVariable(
    variable: AllVariables,
    variableData: ParserVariableData,
  ) {
    const unavailable = "undefined";
    let output = variable as string;
    switch (<AllVariables>variable.toUpperCase()) {
      case "/":
        output = path.sep;
        break;
      case "SRMDIR":
        output = APP.srmdir;
        break;
      case "EXEDIR":
        output =
          variableData.executableLocation != undefined
            ? path.dirname(variableData.executableLocation)
            : unavailable;
        break;
      case "EXEEXT":
        output =
          variableData.executableLocation != undefined
            ? path.extname(variableData.executableLocation)
            : unavailable;
        break;
      case "EXENAME":
        output =
          variableData.executableLocation != undefined
            ? path.basename(
                variableData.executableLocation,
                path.extname(variableData.executableLocation),
              )
            : unavailable;
        break;
      case "EXEPATH":
        output =
          variableData.executableLocation != undefined
            ? variableData.executableLocation
            : unavailable;
        break;
      case "FILEDIR":
        output =
          variableData.filePath != undefined
            ? path.dirname(variableData.filePath)
            : unavailable;
        break;
      case "FILEEXT":
        output =
          variableData.filePath != undefined
            ? path.extname(variableData.filePath)
            : unavailable;
        break;
      case "FILENAME":
        output =
          variableData.filePath != undefined
            ? path.basename(
                variableData.filePath,
                path.extname(variableData.filePath),
              )
            : unavailable;
        break;
      case "FILEPATH":
        output =
          variableData.filePath != undefined
            ? variableData.filePath
            : unavailable;
        break;
      case "GOGID":
        output = variableData.gogId || "";
        break;
      case "TITLE":
        output = variableData.titles["extracted"];
        break;
      case "SHORTCUTTITLE":
        output = titleAt(variableData.titles, "postShortcutPassthrough");
        break;
      case "CUSTOMVARIABLETITLE":
        output = titleAt(variableData.titles, "postCustomVariables");
        break;
      case "FUZZYTITLE":
        output = titleAt(variableData.titles, "postFuzzy");
        break;
      case "FINALTITLE":
        output = titleAt(variableData.titles, "postTitleModifier");
        break;
      case "PARSERTITLE":
        output =
          variableData.configTitle != undefined
            ? variableData.configTitle
            : unavailable;
        break;
      case "ROMDIR":
        output =
          variableData.romDirectory != undefined
            ? variableData.romDirectory
            : unavailable;
        break;
      case "STARTINDIR":
        output =
          variableData.startInDirectory != undefined
            ? variableData.startInDirectory
            : unavailable;
        break;
      case "STEAMDIR":
        output =
          variableData.steamDirectory != undefined
            ? variableData.steamDirectory
            : unavailable;
        break;

      case "STEAMDIRGLOBAL":
        output = variableData.steamDirectoryGlobal;
        break;
      case "ROMSDIRGLOBAL":
        output = variableData.romsDirectoryGlobal;
        break;
      case "RETROARCHPATH":
        output = variableData.retroarchPath;
        break;
      case "RACORES":
        output = variableData.raCoresDirectory;
        break;
      case "LOCALIMAGESDIR":
        output = variableData.localImagesDirectory;
        break;
      default:
        output = this.execRegex(output);
        break;
    }
    return output || "";
  }

  private makeVariableData(
    config: UserConfiguration,
    settings: AppSettings,
    file: ParsedUserConfigurationFile,
    titles: TitleModifiers,
  ): ParserVariableData {
    return <ParserVariableData>{
      configTitle: config.configTitle,
      executableLocation: file.executableLocation,
      startInDirectory: file.startInDirectory,
      steamDirectory: config.steamDirectory,
      filePath: file.filePath,
      gogId: file.gogId,
      titles: titles,
      romDirectory: config.romDirectory,
      steamDirectoryGlobal: settings.environmentVariables.steamDirectory,
      romsDirectoryGlobal: settings.environmentVariables.romsDirectory,
      retroarchPath: settings.environmentVariables.retroarchPath,
      raCoresDirectory: settings.environmentVariables.raCoresDirectory,
      localImagesDirectory: settings.environmentVariables.localImagesDirectory,
    };
  }
}

// A title at a step of the title waterfall. A step that didn't change the
// title (no custom variable matched, fuzzy matching failed or is off...) has
// the title of the step before it, even before later steps have run.
function titleAt(titles: TitleModifiers, step: TitleModifierKey) {
  for (let s = TITLE_MODIFIER_KEYS.indexOf(step); s >= 0; s--) {
    const title = titles[TITLE_MODIFIER_KEYS[s]];
    if (title != null) return title;
  }
  return null;
}
