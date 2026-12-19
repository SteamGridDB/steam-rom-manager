import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { FileParser } from "../../src/lib/file-parser";
import { FuzzyMatcher } from "../../src/lib/fuzzy-matcher";
import { encodeFile } from "../../src/lib/helpers/url";
import { parsers } from "../../src/lib/parsers";
import {
  makeConfig,
  makeFakeSteam,
  makeSettings,
  tempDir,
  writeFiles,
} from "../helpers/fixtures";

describe("GOG local artwork", () => {
  const root = fs.realpathSync(tempDir("gog-artwork"));
  const steamDirectory = makeFakeSteam(path.join(root, "steam"), [
    { accountID: "11111111", name: "alice" },
  ]);
  const cache = path.join(root, "webcache");
  const image = (file: string) => encodeFile(path.join(cache, file));
  const ids = ["101", "202"];
  for (const id of ids) {
    writeFiles(path.join(cache, id), [
      "portrait.png",
      "portrait.txt",
      "icon.png",
      "hero.jpg",
    ]);
  }
  // An empty ID substitution would incorrectly match the root portrait.
  writeFiles(cache, ["portrait.png", "Shared.png"]);
  afterEach(() => {
    vi.restoreAllMocks();
  });
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  async function parse(
    productIds: (string | undefined)[],
    parseRegistryEntries = false,
    gogLauncherMode = false,
  ) {
    const execute = vi
      .spyOn(parsers["GOG Galaxy"], "execute")
      .mockResolvedValue({
        executableLocation: path.join(root, "GalaxyClient.exe"),
        failed: [],
        success: productIds.map((id, index) => ({
          extractedTitle: "Shared",
          extractedAppId: id,
          filePath: path.join(root, `game-${index}.exe`),
          launchOptions: `/command=runGame /gameId=${id}`,
          fileLaunchOptions: "--direct",
        })),
      });
    const config = makeConfig({
      parserType: "GOG Galaxy",
      configTitle: "GOG",
      parserId: "gog",
      steamDirectory,
      romDirectory: cache,
      parserInputs: { parseRegistryEntries, gogLauncherMode },
      localImages: {
        tall: "${GOGID}/portrait.*",
        icon: "${GOGID}/icon.*",
        hero: "${GOGID}/hero.*",
        logo: "${TITLE}.png",
      },
    });
    const parser = new FileParser({ fuzzyMatcher: new FuzzyMatcher() });
    const { parsedConfigs } = await parser.executeFileParser(
      [config],
      makeSettings(),
    );
    expect(execute.mock.calls[0][1]).toMatchObject({
      parseRegistryEntries,
      gogLauncherMode,
    });
    return parsedConfigs[0].files;
  }

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    "separates same-title games (registry=%s, launcher=%s)",
    async (registry, launcher) => {
      const files = await parse(ids, registry, launcher);
      expect(files.map((file) => file.gogId)).toEqual(ids);
      files.forEach((file, index) => {
        const id = ids[index];
        expect(file.argumentString).toBe(
          launcher ? `/command=runGame /gameId=${id}` : "--direct",
        );
        expect(file.localImages).toMatchObject({
          tall: [image(`${id}/portrait.png`)],
          icon: [image(`${id}/icon.png`)],
          hero: [image(`${id}/hero.jpg`)],
        });
      });
    },
  );

  it("keeps games and title matches when the ID or artwork is missing", async () => {
    const files = await parse([undefined, "303"]);
    expect(files).toHaveLength(2);
    expect(files[0].resolvedLocalImages.tall).toEqual([]);
    expect(files[1].resolvedLocalImages.tall).toHaveLength(1);
    for (const file of files) {
      expect(file.localImages).toMatchObject({
        tall: [],
        icon: [],
        hero: [],
        logo: [image("Shared.png")],
      });
    }
  });
});
