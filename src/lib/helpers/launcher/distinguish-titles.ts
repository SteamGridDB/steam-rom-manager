import * as _ from "lodash";
import { ParsedSuccess } from "../../../models";

// Steam app ids come from the executable and the title, so games started by the
// same launcher need distinct titles or SRM keeps only one of them.
// `suffixes` lists each game's in order of preference, by its launch options.
export function distinguishTitles(
  games: ParsedSuccess[],
  suffixes: { [launchOptions: string]: string[] },
) {
  const launched = games.filter((game) => game.launchOptions);
  const ranks = Math.max(0, ..._.map(suffixes, "length"));
  for (let rank = 0; rank < ranks; rank++) {
    const sameTitle = Object.values(_.groupBy(launched, "extractedTitle"));
    for (const game of sameTitle.filter((group) => group.length > 1).flat()) {
      const suffix = suffixes[game.launchOptions]?.[rank];
      if (
        suffix &&
        suffix !== game.extractedTitle &&
        !game.extractedTitle.endsWith(`(${suffix})`)
      ) {
        game.extractedTitle += ` (${suffix})`;
      }
    }
  }
}
