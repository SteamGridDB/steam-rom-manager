# RecompLauncher Parser

This parser imports games from [RecompLauncher](https://github.com/elripalda/RecompLauncher), a launcher for finding, installing and playing PC recomps: native PC versions of console games, rebuilt by their developers from the original game.
When a game's folder contains several executables and RecompLauncher has not recorded one, the parser ignores helpers such as crash handlers, installers and settings tools, and picks the executable named after the game. If it still can't decide, or picks the wrong one, choose the executable in RecompLauncher (Set Game Executable): the parser reuses that choice. If the parser stops working, RecompLauncher may have changed the structure of its library files; in this case please let the developers of SRM know.
