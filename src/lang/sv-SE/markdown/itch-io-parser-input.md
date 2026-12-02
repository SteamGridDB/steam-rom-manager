# Inställningar för itch.io-tolken

## Annan mapp för programdata från itch.io
Som standard söker Steam ROM Manager efter programdata för itch.io i `%APPDATA%\itch` i Windows, i `$HOME/.config/itch` i Linux och i `$HOME/Library/Application Support/itch` i macOS. Om dina användardata för itch.io finns någon annanstans kan du ange sökvägen här.

## Omdirigera installationsenheten för Windows-spel i Linux
I Linux sparas sökvägar till Windows-program i Windows-format, även när programmen körs med Proton eller Wine. Om du fyller i fältet ersätter värdet roten i spelens sökvägar. Då kan till exempel `C:\\Path\To\Game.exe` bli `<field value>/Path/To/Game.exe`.

Fältet har bara effekt i Linux.
