# Inställningar för den manuella tolken

## Mapp med manifestfiler `[stöder miljövariabler]`{.noWrap}

Här anger du var de JSON-filer som du vill göra om till Steam-genvägar finns. Mappen i fältet `Mapp med manifestfiler` ska vara uppbyggd så här:

```
/path/to/manifests
--manifest1.json
--manifest2.json
--manifest3.json
...
```
Det spelar ingen roll vad filerna heter. Däremot måste varje `manifest.json`-fil innehålla antingen en enskild titel, så här:
```json
{
    "title": "gameTitle",
    "target": "game/path/target.sh",
    "startIn": "game/path",
    "launchOptions": "--args",
    "appendArgsToExecutable": false
}
```
Eller en lista med titlar, så här:
```json
[
  {
    "title": "gameTitle",
    "target": "game/path/target.sh",
    "startIn": "game/path",
    "launchOptions": "--args",
    "appendArgsToExecutable": true
  },
  {
    "title": "gameTitle2",
    "target": "game2/path/target.sh",
    "startIn": "game2/path",
    "launchOptions": "--args2",
    "appendArgsToExecutable": false
  }
]
```

Du kan till exempel använda en separat JSON-fil för varje speltyp eller varje utgivningsår.

Precis som för ROM-tolkar avgör `appendArgsToExecutable` om `launchOptions` läggs till direkt efter genvägens `target` eller visas separat i Steam som startalternativ.
