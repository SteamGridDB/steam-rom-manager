# Sökvägar med särskilda globmönster

## Hur fungerar det?

SRM tar fram bildernas sökvägar i fyra steg:
1. SRM kontrollerar om strängen använder en globbaserad tolk. Beroende på resultatet kan tolkningen fortsätta med `2` uppsättningar globmönster.
1. Alla angivna variabler ersätts med sina värden.
1. De nya sökvägarna beräknas utifrån rotmappen. Det är alltid den ROM-mapp som har angetts i konfigurationen.
1. Till sist tar globtolken emot strängarna och returnerar en lista över filerna som finns.

## Exempel

### Absoluta sökvägar

Anta att den extraherade titeln är `Metroid Fusion [USA]` och att den ungefärliga matchningen ger titeln `Metroid Fusion`. Du kan då skapa en sökväg till bilden så här:

- `C:/path/to/images/${title}.*`
- `C:/path/to/images/${fuzzyTitle}.*`

I det här exemplet blir sökvägarna:

- `C:/path/to/images/Metroid Fusion [USA].png`
- `C:/path/to/images/Metroid Fusion.jpg`

### Relativa sökvägar

Anta att ROM-mappen är `C:/ROMS/GBA` och att själva ROM-filen är `C:/ROMS/GBA/Metroid Fusion [USA].gba`. Du kan ange en relativ sökväg med variabeln `${filePath}`{.noWrap} eller `${dir}`{.noWrap}, till exempel:

- `${filePath}/../../../path/to/images/${title}.*`
- `${dir}/../../path/to/images/${title}.*`

När variablerna har ersatts ser sökvägarna ut så här:

- `C:/ROMS/GBA/Metroid Fusion [USA].gba/../../../path/to/images/Metroid Fusion.*`
- `C:/ROMS/GBA/../../path/to/images/Metroid Fusion.*`

Här betyder `..` att du går upp en nivå i mappstrukturen:

- `C:/ROMS/GBA/Metroid Fusion [USA].gba/../../../path/to/images/Metroid Fusion.*`
  - `C:/ROMS/GBA/../../path/to/images/Metroid Fusion.*`
    - `C:/ROMS/../path/to/images/Metroid Fusion.*`
      - `C:/path/to/images/Metroid Fusion.*`
- `C:/ROMS/GBA/../../path/to/images/Metroid Fusion.*`
  - `C:/ROMS/../path/to/images/Metroid Fusion.*`
    - `C:/path/to/images/Metroid Fusion.*`
