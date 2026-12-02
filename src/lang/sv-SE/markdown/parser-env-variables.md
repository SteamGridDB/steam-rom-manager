## Miljövariabler
Dessa variabler tolkas i förväg och kan även användas i fälten för ROM-mapp, Steam-mapp, sökväg till körbar fil och startmapp.
| Variabel (skiftlägesokänslig) | Motsvarande värde                                                            |
| -----------------------------:|:---------------------------------------------------------------------------- |
|                        `${/}` | Operativsystemets sökvägsavgränsare: `\` eller `/`                          |
|                   `${srmdir}` | Mappen med den körbara filen för den portabla versionen av SRM               |
|           `${steamdirglobal}` | Global Steam-mapp som anges under `Inställningar`                            |
|           `${accountsglobal}` | Globala användarkonton som anges under `Inställningar`                       |
|            `${romsdirglobal}` | Global ROM-mapp som anges under `Inställningar`                              |
|            `${retroarchpath}` | Sökväg till den körbara filen för RetroArch, som anges under `Inställningar` |
|                  `${racores}` | Mapp för RetroArch-kärnor som anges under `Inställningar`                    |
|           `${localimagesdir}` | Mapp för lokala bilder som anges under `Inställningar`                       |


Med miljövariabeln `${srmdir}` blir SRM helt portabelt. Om dina ROM-filer finns i `D:\Games\Roms` och SRM i `D:\Games\PortableSRM\SRM.exe` kan du ange `${srmdir}${/}..${/}Roms` som ROM-mapp. Då kan du flytta hela mappen Games utan att behöva ändra inställningarna.

Funktionsvariabler kan också användas i fält som tillåter miljövariabler (till exempel `${os:win|C:\path\to\startdir|${os:linux|/path/to/startdir}}`).
