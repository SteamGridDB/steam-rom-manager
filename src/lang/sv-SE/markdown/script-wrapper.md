# Start via skript

När **Starta genvägen via ett skalskript** är aktiverat startar inte Steam-genvägen spelet direkt. I stället körs ett skript som SRM skapar för spelet. Skriptet gör följande:

1. Kör ditt **skript före spelstart** och väntar sedan den tid du har angett.
2. Startar spelet.
3. När spelet har startat väntar det den angivna tiden och kör sedan ditt **skript efter spelstart**.
4. Väntar tills spelet har avslutats.
5. Väntar den angivna tiden efter avslut och kör sedan ditt **skript efter att spelet avslutats**.

Eftersom skriptet körs tills spelet avslutas visar Steam att spelet körs och räknar speltiden ända tills dess. Det gäller även spel som startas via ett separat startprogram.

Alla tre skript är valfria. Väntetiderna anges i sekunder och är som standard 0. På Windows används PowerShell-skript (`.ps1`). Även filer av typen `.bat`, `.cmd` och `.exe` fungerar. På Linux och macOS används skalskript. Om filen är körbar startas den direkt med den tolk som anges efter `#!`. Annars körs den med `sh`.

## Om ett skript misslyckas

Ett skript som saknas, misslyckas eller avslutas med en felkod **loggas och hoppas över**. Spelet startar ändå och nästa steg körs som vanligt. Varje start loggas i `launch.log` i undermappen `launch-wrappers` i SRM:s `konfigurationsmapp`. Där sparas även skriptens utdata. Börja med att kontrollera loggen om ett skript inte gör det du förväntar dig.

Varje skript måste köras klart innan nästa steg börjar. Om skriptet efter start fortsätter att köras dröjer det därför innan SRM märker att spelet har avslutats. Låt skriptet starta långvariga verktyg i bakgrunden.

## Miljövariabler för skript

Följande miljövariabler är tillgängliga för alla skript:

|         Variabel | Värde                                                                                                         |
| ---------------: | :------------------------------------------------------------------------------------------------------------ |
| `SRM_GAME_TITLE` | Spelets titel                                                                                                 |
|      `SRM_STAGE` | `pre-launch`, `post-launch` eller `post-exit`                                                                 |
|    `SRM_RUN_DIR` | En mapp som skripten kan använda för att dela filer med varandra och som är unik för just den här spelstarten |

## Bra att veta

- Genvägen pekar nu på SRM:s startskript, som körs med PowerShell på Windows och `sh` på andra system. När du aktiverar eller stänger av skriptstart får spelen därför nya app-id:n. Deras genvägar ersätts nästa gång du sparar. Bildmaterial och samlingar följer med som vanligt.
- Vissa tolkar använder redan egna skript för att starta spelen. Det gäller Battle.net och även Epic när **Vänta tills spelet avslutas** är aktiverat. Tolkens egna steg körs efter ditt skript före spelstart men före dina skript efter spelstart och efter avslut.
- Om du tvingar Steam att använda ett kompatibilitetsverktyg för Steam Play på Linux, till exempel Proton, försöker Steam köra skalskriptet med det verktyget. Det fungerar inte. Därför startas spelen utan skalskript om tolken kräver ett visst kompatibilitetsverktyg. (Samma problem uppstår om du under Undantag tvingar fram ett verktyg för ett enskilt spel som startas via skript.)
- Filerna i mappen `launch-wrappers` skrivs om varje gång du sparar till Steam. Gör därför ändringarna i tolken.
