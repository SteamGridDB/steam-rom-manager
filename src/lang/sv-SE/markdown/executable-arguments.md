# Kommandoradsargument `[stöder variabler]`{.noWrap}

Argument som läggs till efter den körbara filen i den färdiga genvägen. Oftast är det enklast att ange argumenten med hjälp av tolkens variabler.

## Exempel för olika system

### RetroArch

```
-L cores${/}YOUR_CORE.dll "${filePath}"
```

### Cemu (Wii U)

```
-f -g "${filePath}"
```

### Dolphin (GameCube och Wii)

```
--exec="${filePath}" --batch --confirm=false
```

### Project64 2.3+ (N64)

```
"${filePath}"
```

### Mupen64+ (N64)

```
--fullscreen "${filePath}"
```

### DeSmuME (Nintendo DS)

```
"${filePath}"
```

### mGBA (Game Boy, Game Boy Color och Game Boy Advance)

```
-f "${filePath}"
```

### Nestopia (NES/Famicom)

```
"${filePath}" -video fullscreen bpp : 16 -video fullscreen width : 1024 -video fullscreen height : 768 -preferences fullscreen on start : yes -view size fullscreen : stretched
```

### higan (NES/Famicom, SNES/Super Famicom, Game Boy, Game Boy Color och Game Boy Advance)

```
"${filePath}"
```

### nullDC (Sega Dreamcast)

```
-config nullDC_GUI:Fullscreen=1 -config ImageReader:DefaultImage="${filePath}"
```

### Kega Fusion (Sega Genesis och Sega 32X)

```
"${filePath}" -gen -auto -fullscreen
```

### RPCS3 (Sony PlayStation 3)

```
"${filePath}"
```

### PCSX2 (Sony PlayStation 2)

```
--fullscreen --nogui "${filePath}"
```

### PCSX-R (Sony PlayStation 1)

```
-nogui -cdfile "${filePath}"
```

### ePSXe (Sony PlayStation 1)

```
-f -nogui -loadbin "${filePath}"
```

### Xebra (Sony PlayStation 1)

```
-IMAGE "${filePath}" -RUN1 -FULL
```

### Mednafen (bland annat Sony PlayStation 1, NES/Famicom och SNES/Super Famicom)

```
"${filePath}"
```

### PPSSPP (Sony PlayStation Portable)

```
"${filePath}"
```

## Vad gör alternativet ”Lägg till argument efter den körbara filen”?

Normalt läggs argumenten till i Steams startalternativ:

![Argument i startalternativen](../../../assets/images/cmd-not-appended.png) {.fitImage.center}

Med alternativet aktiverat läggs argumenten i stället till efter genvägens mål, som i exemplet nedan:

![Argument i målfältet](../../../assets/images/cmd-appended.png) {.fitImage.center}

Inställningen påverkar Steams app-id.

## Mappvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                 |
| -----------------------------:|:--------------------------------- |
|                   `${exeDir}` | Mappen med den körbara filen      |
|                   `${romDir}` | ROM-mapp                          |
|                 `${steamDir}` | Steam-mapp                        |
|               `${startInDir}` | Arbetsmapp                        |
|                  `${fileDir}` | Fil eller mapp som tolken hittade |

Om du lämnar fältet för den körbara filen **tomt** får `${exeDir}`{.noWrap} samma värde som `${fileDir}`{.noWrap}. Om du lämnar fältet för arbetsmappen **tomt** får `${startInDir}`{.noWrap} samma värde som `${exeDir}`{.noWrap}.

## Namnvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                                   |
| -----------------------------:|:--------------------------------------------------- |
|                  `${exeName}` | Den körbara filens namn utan filändelse             |
|                 `${fileName}` | Namnet på filen som tolken hittade, utan filändelse |

Om du lämnar fältet för den körbara filen **tomt** får `${exeName}`{.noWrap} samma värde som `${fileName}`{.noWrap}.

## Variabler för filändelser

| Variabel (skiftlägesokänslig) | Motsvarande värde                                         |
| -----------------------------:|:--------------------------------------------------------- |
|                   `${exeExt}` | Den körbara filens filändelse, inklusive punkt            |
|                  `${fileExt}` | Filändelsen för filen som tolken hittade, inklusive punkt |

Om du lämnar fältet för den körbara filen **tomt** får `${exeExt}`{.noWrap} samma värde som `${fileExt}`{.noWrap}.

## Sökvägsvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                                |
| -----------------------------:|:------------------------------------------------ |
|                  `${exePath}` | Fullständig sökväg till den körbara filen        |
|                 `${filePath}` | Fullständig sökväg till filen som tolken hittade |

Om du lämnar fältet för den körbara filen **tomt** får `${exePath}`{.noWrap} samma värde som `${filePath}`{.noWrap}.

## Tolkvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                                 |
| -----------------------------:|:------------------------------------------------- |
|                    `${title}` | Extraherad titel                                  |
|            `${shortcutTitle}` | Titeln efter att en eventuell genväg har följts   |
|      `${customVariableTitle}` | Titeln efter att egna variabler har tillämpats    |
|               `${fuzzyTitle}` | Titeln efter ungefärlig matchning                 |
|               `${finalTitle}` | Titeln efter att titelmodifieraren har tillämpats |

Titelvariablerna motsvarar i tur och ordning stegen i titelbearbetningen. Om ett steg inte ändrar titeln behålls titeln från föregående steg. Om den ungefärliga matchningen **misslyckas** eller är **avstängd** får till exempel `${fuzzyTitle}`{.noWrap} samma värde som `${customVariableTitle}`{.noWrap}. Det är i sin tur samma som `${title}`{.noWrap}, såvida inte en egen variabel eller en genväg har ändrat titeln.

## Funktionsvariabler

|                               Variabel (skiftlägesokänslig) | Motsvarande funktion                                                                                                                              |
| -----------------------------------------------------------:|:------------------------------------------------------------------------------------------------------------------------------------------------- |
|                 `${regex\|input\|substitution(optional)}` | Tillämpar det reguljära uttrycket på indatan. Stöder flaggorna `u`, `g` och `i`. Om du inte anger en ersättning sammanfogas de fångade grupperna. |
|                                             `${uc\|input}` | Variabel för versaler. Omvandlar indatan till versaler                                                                                            |
|                                             `${lc\|input}` | Variabel för gemener. Omvandlar indatan till gemener                                                                                              |
|                                       `${cv:group\|input}` | Ändrar indatan med den egna variabel som matchar. Du kan ange en grupp.                                                                           |
|                                            `${rdc\|input}` | Ersätter bokstäver med diakritiska tecken med motsvarande grundbokstäver                                                                          |
| `${os:[win\|mac\|linux]\|on match\|no match(optional)}` | Om operativsystemet matchar används värdet `on match`. Annars används `no match`.                                                                 |

### Exempel på funktionsvariabler

Anta att variabeln `${title}` har värdet `Pokémon (USA) (Disc 1).iso`. Då får följande uttryck:

```
${/.*/|${title}}                           //Matchar allt
${/(.*)/|${title}}                         //Fångar allt
${/(\(.*?\))/|${title}|}                   //Fångar alla parenteser med innehåll och ersätter dem med en tom sträng
${/(\(Disc\s?[0-9]\))/|${title}}           //Fångar delen med ”Disc…”
${uc|${/(\(Disc\s?[0-9]\))/|${title}}}     //Fångar delen med ”Disc…” och gör om den till versaler
${rdc|${title}}                            //Ersätter bokstäver med diakritiska tecken med grundbokstaven (här: é -> e)
file${os:linux|.so|${os:win|.dll}}         //Väljer rätt filändelse för operativsystemet
```

dessa värden:

```
Pokémon (USA) (Disc 1).iso
Pokémon (USA) (Disc 1).iso
Pokémon.iso
(Disc 1)
(DISC 1)
Pokemon (USA) (Disc 1).iso

--På Linux:
file.so
--På Windows:
file.dll
--På macOS:
file
```
