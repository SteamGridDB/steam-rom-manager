## Allmänna inställningar
### Sök efter uppdateringar vid start `[bör vara aktiverat]`
Varje gång du startar SRM söker programmet efter en ny version och frågar om du vill uppdatera när en sådan finns.
### Avsluta Steam automatiskt `[bör vara aktiverat]`
SRM försöker avsluta alla Steam-processer när programmet behöver läsa eller skriva information om samlingar. Det gäller när du sparar till Steam från `Lägg till spel` och när du tar bort alla spel under `Inställningar`.
### Starta om Steam automatiskt `[bör vara aktiverat]`
Om SRM har avslutat Steam för att läsa eller skriva information om samlingarna, försöker SRM starta Steam igen när det är klart. Kräver att `Avsluta Steam automatiskt` är aktiverat.
### Offlineläge `[bör vara inaktiverat]`
SRM skickar inga nätverksförfrågningar när det här alternativet är aktiverat. Det är användbart om du bara använder lokala bilder.
### Rensa loggen automatiskt före test av tolkar `[bör vara aktiverat]`
När alternativet är aktiverat töms loggen varje gång du testar en tolk.
## Lägg till spel
### Visa som standard de bilder som redan finns i Steam `[bör vara aktiverat]`
När alternativet är aktiverat använder SRM som standard det bildmaterial som redan finns i Steam för varje program. Om du stänger av alternativet återställs allt bildmaterial varje gång du kör SRM och sparar till Steam.
### Ta bort genvägar för inaktiverade tolkar `[bör vara inaktiverat]`
När du kör SRM med det här alternativet aktiverat tar programmet bort alla poster och allt bildmaterial som en inaktiverad tolk tidigare har lagt till. Det är användbart om du vill att Steam-biblioteket bara ska innehålla poster från aktiverade tolkar.
### Spara inte Steam-kategorier `[bör vara inaktiverat]`
SRM skriver ingen information om samlingar när du sparar till Steam. Då kan SRM arbeta medan Steam körs, men spelen du lägger till delas inte in i kategorier.
### Dölj Steam-användarnamnet på sidan Lägg till spel
Användarnamnet för ditt Steam-konto går inte att ändra. Du kanske inte längre vill se ditt gamla användarnamn, exempelvis om du valde det som barn eller om det innehåller ett namn som du inte längre använder. Med den här inställningen döljs namnet på sidan `Lägg till spel`.
### Ta bort alla tillagda spel och handkontrollinställningar
Ångra alla ändringar som SRM har gjort i Steam.
### Ta endast bort handkontrollinställningarna
Ångra alla handkontrollinställningar som SRM har lagt till i Steam.
## Inställningar för ungefärlig matchning
### Logga matchningsresultat `[bör vara inaktiverat]`
När alternativet är aktiverat visas fler detaljer om den ungefärliga titelmatchningen i `händelseloggen`. Det underlättar felsökningen om fel titlar matchas.
### Återställ listan för ungefärlig matchning
Ersätter den sparade titellistan för ungefärlig matchning med listan från `SteamGridDB`. Titlar som du har lagt till själv tas bort.
### Återställ cachen för ungefärlig matchning
Tömmer cachen med tidigare matchade titlar. Prova detta om dina ändringar i titellistan inte slår igenom i SRM.
## Inställningar för bildkällor
### Metod för inläsning av bilder `[Läs in bildmaterial vid behov rekommenderas]`
Här väljer du hur SRM hämtar miniatyrbilder till sidan `Lägg till spel`. Om du läser in många spel rekommenderas `Läs in bildmaterial vid behov`. Med `Läs in den första bilden i förväg` försöker SRM hämta den första bilden i varje bildkategori för varje spel. Med `Läs in allt bildmaterial i förväg` försöker SRM hämta alla tillgängliga bilder i varje kategori för varje spel. `Läs in allt bildmaterial i förväg` kan belasta nätverket och försämra prestandan redan vid omkring `30` spel.
### Aktiverade bildkällor
Här väljer du vilka bildkällor som ska vara aktiverade i hela programmet. De tillgängliga källorna är `SteamGridDB` och `Steam Official`.
### Ange DNS manuellt
Ange en server här om SRM ska göra egna DNS-uppslagningar i stället för att använda systemets DNS-server. Det löser många problem med överskriden tidsgräns på Steam Deck.
### Antal bilder som hämtas åt gången
Antalet bilder som SRM försöker hämta samtidigt när du sparar till Steam. Om SteamGridDB inte svarar i tid kan det hjälpa att sänka värdet.
### Rensa alla sparade bildval
SRM försöker komma ihåg vilket bildmaterial du har valt. Med knappen tar du bort alla sparade val.
### Ta bort alla lokala säkerhetskopior av bildmaterial
Tar bort alla säkerhetskopior av bildmaterial för tolkar där `Säkerhetskopiera bildmaterial lokalt` är aktiverat.
## Användarnas förinställningar och anpassade variabler
### Hämta anpassade variabler på nytt
Ersätter JSON-filen med anpassade variabler som används av vissa förinställningar med den aktuella versionen i SRM:s GitHub-arkiv. Användbart om JSON-filen med anpassade variabler har skadats.
### Hämta förinställningar på nytt
Ersätter JSON-filerna med förinställningar för tolkar med de aktuella versionerna i SRM:s GitHub-arkiv. Användbart om förinställningarna inte längre uppdateras automatiskt eller om listan har skadats.
### Hämta skalskripten på nytt
Hämtar på nytt de skalskript som SRM använder för att utföra vissa uppgifter.
