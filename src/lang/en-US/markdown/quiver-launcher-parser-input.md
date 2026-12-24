# Quiver Launcher Parser Specific Inputs

## Quiver Launcher Directory

The folder Quiver Launcher is in:

- Quiver Launcher 4, portable: the folder that contains `QuiverLauncher.exe` and `portable.txt`. Its library is in the `data` subfolder.
- Quiver Launcher 4, installed: the folder that contains `quiver-launcher.exe`, by default `%LOCALAPPDATA%\Quiver Launcher`. Its library is in `%APPDATA%\com.quiverlauncher.app`.
- Quiver Launcher 3: the folder that contains `apps.json` and `settings.json`, not its `current` subfolder.

If the folder has both Quiver Launcher 4 and an old Quiver Launcher 3 library, Quiver Launcher 4 is used.

## Launch apps through Quiver Launcher 4 `[Recommended for Quiver Launcher 4]`

Quiver Launcher 4 only. When enabled, shortcuts start Quiver Launcher with `--launch <app>`, as Quiver Launcher's own Steam shortcuts do: Quiver Launcher syncs the app's cloud saves, starts the executable you chose in Quiver Launcher with your launch options, and sends the saves back when the game closes. Steam's overlay, controller settings and Stop button still work. Apps that would share a title get their project's name in parentheses, as Steam needs distinct titles there.

When disabled, shortcuts start the app's executable directly, without cloud saves or Quiver Launcher's launch options.
