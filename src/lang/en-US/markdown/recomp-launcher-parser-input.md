# RecompLauncher Parser Specific Inputs

## RecompLauncher Directory

The folder that contains `recomplauncher.exe` (RecompLauncher, installed or portable), or RecompLauncher's data folder containing its `library.json` (`%APPDATA%\com.recomplauncher.app` on Windows). In portable mode, RecompLauncher's data lives in a `data` folder beside its program.

## RecompLauncher Mode

When enabled, shortcuts start RecompLauncher with `--play <game>`, as RecompLauncher's own Steam shortcuts do: RecompLauncher starts the game with its own settings, syncs cloud saves when signed in, and closes when the game exits. Steam's overlay, controller settings and Stop button still work. This needs RecompLauncher's own folder (the one containing `recomplauncher.exe`, or the portable folder), not its data folder alone.
When disabled, shortcuts start the game's executable directly, without cloud saves or RecompLauncher's settings.

## RecompLauncher Title Suffix

Games are titled by the original game each recomp is of, the name RecompLauncher's own shortcuts show, taken from the catalog RecompLauncher caches (`cache/pc-catalog.json` in its data folder). For a game the catalog doesn't know, the game RecompLauncher recorded for the folder is used; without either, the project's name is used.
When enabled, the project's name is added in parentheses, to tell apart several recomps of the same game ("The Legend of Zelda: Ocarina of Time (Rekarina)").
