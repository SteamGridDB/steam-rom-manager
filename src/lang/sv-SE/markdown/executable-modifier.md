# Modifierare för körbar fil `[stöder variabler]`{.noWrap}

Standardvärdet är `"${exePath}"`{.noWrap} om fältet lämnas tomt. Här kan du lägga till tecken före eller efter den körbara filens sökväg i Steam-genvägens fält `Mål`. Om `${exePath}`{.noWrap} är `C:\RetroArch\retroarch.exe` kan du till exempel starta `Retroarch` minimerat genom att ange följande kommando i fältet `Modifierare för körbar fil`:

```
"cmd" /k start /min "${exePath}"
```

Då börjar fältet `Mål` med:

```
"cmd" /k start /min "C:\RetroArch\retroarch.exe"
```

Därefter följer de startargument du anger i fältet `Kommandoradsargument`.

Du kan även använda andra variabler för att ange hur den körbara filen ska startas.

Inställningen påverkar Steams app-id.

## Följ genvägar

Om du aktiverar `Följ .lnk- och .desktop-filer till målet` och globmönstret matchar en `.lnk`- eller `.desktop`-fil, alltså en genväg, innehåller variabeln `${filePath}` sökvägen till genvägens mål i stället för till själva genvägen. Om du vill ange startargument kan du lägga till dem i genvägens mål eller i tolkens fält `Kommandoradsargument`.
