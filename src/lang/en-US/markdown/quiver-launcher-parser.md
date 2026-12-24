# Quiver Launcher Parser

This parser imports apps from [Quiver Launcher](https://github.com/tgeorgiadis/quiver-launcher), a launcher for downloading, installing and running apps from GitHub and GitLab releases. It supports Quiver Launcher 4 (portable or installed) and Quiver Launcher 3. Apps installed in Quiver Launcher's apps folder and apps kept somewhere else are both supported.

With Quiver Launcher 4, only installed apps are imported, under the name you gave them in Quiver Launcher or else their game's name. Shortcuts can either start the app's executable directly, or start it through Quiver Launcher (see **Launch apps through Quiver Launcher 4**).

When a shortcut starts the executable directly and an app folder contains several executables, the parser uses the one chosen in Quiver Launcher if there is one. Otherwise it ignores helpers such as crash handlers, installers and settings tools, and picks the executable named after the app. If it still can't decide, or picks the wrong one, choose the executable in Quiver Launcher (Launch options in Quiver Launcher 4, launching the app once in Quiver Launcher 3): the parser reuses that choice. If the parser stops working, Quiver Launcher may have changed the structure of its library files; in this case please let the developers of SRM know.
