# Körbar fil `[stöder miljövariabler]`

Sökväg till emulatorns körbara fil. Du kan ange en fil eller en annan giltig sökväg på systemet.

## Varför är fältet valfritt?

Ibland kanske du vill starta spelet med ett skript som även startar emulatorn automatiskt. Då behöver du inte ange någon separat körbar fil.

Den färdiga genvägen blir då `"${filePath}" --command-line-args`.

### Hur lägger jag till filer i Steam utan att ange en körbar fil?

Varje fil som tolken hittar används då som körbar fil.
