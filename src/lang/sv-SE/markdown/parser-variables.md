# Tolkvariabler

Tabellerna visar vilka variabler du kan använda för inställningar där det står `[stöder variabler]`{.noWrap} i beskrivningen. Du kan använda en variabel inuti en annan.

## Mappvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                    |
| -----------------------------:|:------------------------------------ |
|                   `${exeDir}` | Mappen med den körbara filen         |
|                   `${romDir}` | ROM-mappen                           |
|                 `${steamDir}` | Steam-mappen                         |
|               `${startInDir}` | Startmappen                          |
|                  `${fileDir}` | Filen eller mappen som tolken hittar |

Om fältet för den körbara filens mapp är **tomt** får `${exeDir}`{.noWrap} samma värde som `${fileDir}`{.noWrap}. Om fältet för startmappen är **tomt** får `${startInDir}`{.noWrap} samma värde som `${exeDir}`{.noWrap}.

## Namnvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                                  |
| -----------------------------:|:-------------------------------------------------- |
|                  `${exeName}` | Den körbara filens namn utan filändelse            |
|                 `${fileName}` | Namnet på filen som tolken hittar, utan filändelse |

Om fältet för den körbara filens mapp är **tomt** får `${exeName}`{.noWrap} samma värde som `${fileName}`{.noWrap}.

## Variabler för filändelser

| Variabel (skiftlägesokänslig) | Motsvarande värde                                        |
| -----------------------------:|:-------------------------------------------------------- |
|                   `${exeExt}` | Den körbara filens filändelse, inklusive punkt           |
|                  `${fileExt}` | Filändelsen för filen som tolken hittar, inklusive punkt |

Om fältet för den körbara filens mapp är **tomt** får `${exeExt}`{.noWrap} samma värde som `${fileExt}`{.noWrap}.

## Sökvägsvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                               |
| -----------------------------:|:----------------------------------------------- |
|                  `${exePath}` | Fullständig sökväg till den körbara filen       |
|                 `${filePath}` | Fullständig sökväg till filen som tolken hittar |

Om fältet för den körbara filens mapp är **tomt** får `${exePath}`{.noWrap} samma värde som `${filePath}`{.noWrap}.

## Tolkvariabler

| Variabel (skiftlägesokänslig) | Motsvarande värde                                              |
| -----------------------------:|:-------------------------------------------------------------- |
|                    `${title}` | Titeln som tolken har hämtat                                   |
|            `${shortcutTitle}` | Titeln efter att en eventuell genväg har följts                |
|      `${customVariableTitle}` | Titeln efter att en eventuell anpassad variabel har tillämpats |
|               `${fuzzyTitle}` | Titeln efter ungefärlig matchning                              |
|               `${finalTitle}` | Titeln efter att titelmodifieraren har tillämpats              |
|              `${parserTitle}` | Värdet i fältet `Tolkens titel`                                |

Titelvariablerna motsvarar i tur och ordning stegen i titelbearbetningen. Om ett steg inte ändrar titeln behålls titeln från föregående steg. Om den ungefärliga matchningen **misslyckas** eller är **inaktiverad** får `${fuzzyTitle}`{.noWrap} samma värde som `${customVariableTitle}`{.noWrap}. Det är samma värde som `${title}`{.noWrap} om titeln inte har ändrats av en anpassad variabel eller genom att en genväg har följts.

## Funktionsvariabler

|                               Variabel (skiftlägesokänslig) | Motsvarande funktion                                                                                                                                       |
| -----------------------------------------------------------:|:---------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                 `${regex\|input\|substitution(optional)}` | Tillämpar det reguljära uttrycket på indatavärdet. Stöder flaggorna `u`, `g` och `i`. Fångstgrupperna fogas samman om du inte anger någon ersättningstext. |
|                                             `${uc\|input}` | Variabel för versaler. Omvandlar indatavärdet till versaler                                                                                                |
|                                             `${lc\|input}` | Variabel för gemener. Omvandlar indatavärdet till gemener                                                                                                  |
|                                       `${cv:group\|input}` | Ersätter indatavärdet med motsvarande anpassad variabel. Gruppen är valfri.                                                                                |
|                                            `${rdc\|input}` | Ersätter bokstäver med diakritiska tecken med motsvarande grundbokstav                                                                                     |
| `${os:[win\|mac\|linux]\|on match\|no match(optional)}` | Använder värdet `on match` om operativsystemet matchar, annars `no match`                                                                                  |

### Exempel på funktionsvariabler

Anta att variabeln `${title}` har värdet `Pokémon (USA) (Disc 1).iso`. Följande uttryck:

```
${/.*/|${title}}                           //Matchar allt
${/(.*)/|${title}}                         //Fångar allt
${/(\(.*?\))/|${title}|}                   //Fångar alla parenteser med innehåll och tar bort dem
${/(\(Disc\s?[0-9]\))/|${title}}           //Fångar delen med ”Disc”
${uc|${/(\(Disc\s?[0-9]\))/|${title}}}     //Fångar delen med ”Disc” och omvandlar den till versaler
${rdc|${title}}                            //Ersätter bokstäver som har diakritiska tecken (här: é -> e)
file${os:linux|.so|${os:win|.dll}}         //Väljer filändelse efter operativsystem
```

ger då följande resultat i samma ordning:

```
Pokémon (USA) (Disc 1).iso
Pokémon (USA) (Disc 1).iso
Pokémon.iso
(Disc 1)
(DISC 1)
Pokemon (USA) (Disc 1).iso

--I Linux:
file.so
--I Windows:
file.dll
--I macOS:
file
```
