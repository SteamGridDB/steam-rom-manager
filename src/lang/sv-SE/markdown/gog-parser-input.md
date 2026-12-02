# Inställningar för GOG Galaxy-tolken

## Annan sökväg till GOG Galaxy

Som standard söker Steam ROM Manager efter GOG Galaxys körbara fil på `C:\Program Files (x86)\GOG Galaxy\GalaxyClient.exe` i Windows och på `/Applications/GOG Galaxy.app/Contents/MacOS/GOG Galaxy` i macOS. Om GOG Galaxy är installerat någon annanstans kan du ange sökvägen här.

SRM behöver bara sökvägen till den körbara filen om du väljer att starta spel via GOG Galaxy (se nedan).

## Starta spel via GOG Galaxy `[bör vara inaktiverat]`

Välj om spelen ska startas via GOG Galaxy eller direkt. Vissa spel kanske inte går att starta via GOG Galaxy, och Steam-överlägget kommer troligen inte att fungera.

## Läs in länkade körbara filer från GOG Galaxy

Aktivera alternativet om du vill att SRM även ska läsa in spel vars körbara filer du har länkat manuellt i GOG Galaxy, utöver spelen från GOG-butiken. Det är användbart om ingen annan tolk läser in de spelen i SRM.

GOG Galaxy sparar inte namnen på länkade körbara filer i databasen. I Windows använder SRM därför mappens namn (till exempel får `C:\\path\\to\\Hoa\\LaunchHoa.exe` titeln `Hoa`). I macOS använder SRM programmets namn (till exempel får `/Applications/Symphonia.app` titeln `Symphonia`).

## Läs från Windows-registret i stället för från Galaxy-databasen `[endast Windows] [bör vara inaktiverat]`
När alternativet är aktiverat söker tolken efter installerade GOG-spel i Windows-registret i stället för i GOG Galaxys SQL-databas. Då fungerar tolken även om GOG Galaxy inte är installerat. Då har `Läs in länkade körbara filer` ingen effekt, men `Starta spel via GOG Galaxy` fungerar som vanligt.