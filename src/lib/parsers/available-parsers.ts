import { multiInvert } from "../helpers/json/multi-invert";
import { ParserInputType, ParserType, SuperType } from "../../models";

/*
WARNING
Two parser inputs *cannot* have the same names!
The reason is a rather painful-to-fix schema bug.
*/

export const availableParserInputs: Record<ParserType, string[]> = {
  Glob: ["glob"],
  "Glob-regex": ["glob-regex"],
  Manual: ["manualManifests"],
  "Amazon Games": ["amazonGamesExeOverride", "amazonGamesLauncherMode"],
  Epic: ["epicManifests", "epicLauncherMode", "epicWaitForExit"],
  Legendary: [
    "legendaryExeOverride",
    "legendaryInstalledFile",
    "legendaryLauncherMode",
  ],
  "GOG Galaxy": [
    "galaxyExeOverride",
    "gogLauncherMode",
    "parseLinkedExecs",
    "parseRegistryEntries",
  ],
  "itch.io": [
    "itchIoAppDataOverride",
    "itchIoWindowsOnLinuxInstallDriveRedirect",
  ],
  Steam: ["appTypes", "onlyInstalled", "parseStrategy", "steamApiKey"],
  UPlay: ["uplayDir", "uplayLauncherMode"],
  UWP: ["UWPDir", "UWPLauncherMode"],
  "EA Desktop": ["eaGamesDir", "eaLauncherMode"],
  "Battle.net": ["battleExeOverride"],
  "Non-SRM Shortcuts": [],
  "GitHub Launcher": ["githubLauncherDir"],
  "Quiver Launcher": ["quiverLauncherDir"],
  RecompLauncher: [
    "recompLauncherDir",
    "recompLauncherMode",
    "recompLauncherTitleSuffix",
  ],
};
export const availableParserInputsInfo: Record<
  ParserType,
  { [inputName: string]: { inputType: ParserInputType } }
> = {
  Glob: { glob: { inputType: "text" } },
  "Glob-regex": { "glob-regex": { inputType: "text" } },
  Manual: { manualManifests: { inputType: "dir" } },
  "Amazon Games": {
    amazonGamesExeOverride: { inputType: "path" },
    amazonGamesLauncherMode: { inputType: "toggle" },
  },
  Epic: {
    epicManifests: { inputType: "dir" },
    epicLauncherMode: { inputType: "toggle" },
    epicWaitForExit: { inputType: "toggle" },
  },
  Legendary: {
    legendaryExeOverride: { inputType: "path" },
    legendaryInstalledFile: { inputType: "path" },
    legendaryLauncherMode: { inputType: "toggle" },
  },
  "GOG Galaxy": {
    galaxyExeOverride: { inputType: "path" },
    gogLauncherMode: { inputType: "toggle" },
    parseLinkedExecs: { inputType: "toggle" },
    parseRegistryEntries: { inputType: "toggle" },
  },
  "itch.io": {
    itchIoAppDataOverride: { inputType: "dir" },
    itchIoWindowsOnLinuxInstallDriveRedirect: { inputType: "dir" },
  },
  Steam: {
    appTypes: { inputType: "multiselect" },
    onlyInstalled: { inputType: "toggle" },
    parseStrategy: { inputType: "select" },
    steamApiKey: { inputType: "text" },
  },
  UPlay: {
    uplayDir: { inputType: "dir" },
    uplayLauncherMode: { inputType: "toggle" },
  },
  UWP: {
    UWPDir: { inputType: "dir" },
    UWPLauncherMode: { inputType: "toggle" },
  },
  "EA Desktop": {
    eaGamesDir: { inputType: "dir" },
    eaLauncherMode: { inputType: "toggle" },
  },
  "Battle.net": { battleExeOverride: { inputType: "path" } },
  "Non-SRM Shortcuts": {},
  "GitHub Launcher": { githubLauncherDir: { inputType: "dir" } },
  "Quiver Launcher": { quiverLauncherDir: { inputType: "dir" } },
  RecompLauncher: {
    recompLauncherDir: { inputType: "dir" },
    recompLauncherMode: { inputType: "toggle" },
    recompLauncherTitleSuffix: { inputType: "toggle" },
  },
};

export const availableParsers: ParserType[] = Object.keys(
  availableParserInputs,
) as ParserType[];

export const superTypes: Record<SuperType, ParserType[]> = {
  Manual: ["Manual"],
  ArtworkOnly: ["Steam", "Non-SRM Shortcuts"],
  ROM: ["Glob", "Glob-regex"],
  Platform: [
    "Epic",
    "Legendary",
    "GOG Galaxy",
    "Amazon Games",
    "UPlay",
    "itch.io",
    "UWP",
    "EA Desktop",
    "Battle.net",
    "GitHub Launcher",
    "Quiver Launcher",
    "RecompLauncher",
  ],
};

export const superTypesMap: Record<ParserType, SuperType> = multiInvert<
  SuperType,
  ParserType
>(superTypes);

export const ManualType: SuperType = "Manual";
export const ROMType: SuperType = "ROM";
export const PlatformType: SuperType = "Platform";
export const ArtworkOnlyType: SuperType = "ArtworkOnly";
