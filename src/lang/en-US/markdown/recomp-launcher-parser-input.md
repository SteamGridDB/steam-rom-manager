# RecompLauncher Parser Specific Inputs

## RecompLauncher Directory

The folder that contains `recomplauncher.exe` (RecompLauncher, installed or portable), or RecompLauncher's data folder containing its `library.json` (`%APPDATA%\com.recomplauncher.app` on Windows). In portable mode, RecompLauncher's data lives in a `data` folder beside its program.

## RecompLauncher Mode

When enabled, shortcuts start RecompLauncher with `--play <game>`, as RecompLauncher's own Steam shortcuts do: RecompLauncher starts the game with its own settings, syncs cloud saves when signed in, and closes when the game exits. Steam's overlay, controller settings and Stop button still work. This needs RecompLauncher's own folder (the one containing `recomplauncher.exe`, or the portable folder), not its data folder alone.

Don't combine it with RecompLauncher's own Keep Steam in Sync setting: RecompLauncher treats every shortcut that starts it as its own, and removes or replaces those that don't match its list.

When disabled, shortcuts start the game's executable directly, without cloud saves or RecompLauncher's settings.

## RecompLauncher Title Suffix

Games you renamed in RecompLauncher keep the name you gave them. The others are titled by the original game each recomp is of, the name RecompLauncher's own shortcuts show, taken from the catalog RecompLauncher caches (`cache/pc-catalog.json` in its data folder). For a game the catalog doesn't know, the game RecompLauncher recorded for the folder is used; without either, the project's name is used.
When enabled, the project's name is added in parentheses, to tell apart several recomps of the same game ("The Legend of Zelda: Ocarina of Time (Rekarina)"). In RecompLauncher Mode, games that would share a title get it even when this is disabled, as Steam needs distinct titles there.
