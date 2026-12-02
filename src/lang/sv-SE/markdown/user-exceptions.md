# Användarundantag
## När passar undantag?
Här kan du skapa undantag för enskilda program. Undantagen har företräde framför tolkarnas inställningar. Om samma ändring gäller många program bör du använda tolkens inställningar. Om du till exempel vill ta bort kolon från titlar använder du titelmodifieraren `${/:/|${title}|}`. Om alla program som tolken hittar behöver samma kommandoradsargument anger du det i fältet för kommandoradsargument. Då slipper du skapa ett undantag för varje program.

## Extraherad titel – *obligatoriskt*
`Extraherad titel` är det enda obligatoriska fältet i ett undantag. När du har angett titeln och sparat undantaget ersätts motsvarande värden för alla spel som matchar. Bara de undantagsfält som du har fyllt i påverkar spelet.

Fältet `Extraherad titel` kan matchas på två sätt:

* Med `undantags-id`. Du hittar det genom att testa tolken. Om spelet heter `Portal 1` och har `undantags-id` `12345` kan du till exempel ange `Portal 1 ${id:12345}`. När du anger ett `undantags-id` kan du skriva vad du vill framför det. Skriv gärna spelets namn före dess `undantags-id` så blir det lättare att läsa och söka i listan.
* Med `extraherad titel`. Du hittar den genom att testa tolken. Om den `extraherade titeln` är `Portal 2` anger du `Portal 2`.

Ett undantag kan alltså gälla alla spel med samma namn eller ett enda spel, eftersom varje `undantags-id` är unikt. Detta är främst till för bakåtkompatibilitet. Tidigare matchade SRM bara den `extraherade titeln`.

Undantag som skapas under `Lägg till spel` har alltid formatet `Extraherad titel ${id:XXXXXX}`.

## Ny visningstitel

Den här titeln visas i Steam. Den används inte för att söka efter bilder.

## Ny söktitel

Den här titeln används för att söka efter bilder på [SteamGridDB](https://www.steamgriddb.com). Du kan ändra sökningen på två sätt:

* Ange valfri text som ny söktitel.
* Ange exakt vilket spel-id bilderna ska hämtas från. Spelet [Flow](https://www.steamgriddb.com/game/5254019) har till exempel adressen `https://www.steamgriddb.com/game/5254019` på SteamGridDB. Ange `${gameid:5254019}` för att hämta bilder till det spelet.

## Nya kommandoradsargument

Här kan du ange kommandoradsargument som `--fullscreen` för en enskild titel. De ersätter bara innehållet i Steam-genvägens argumentfält och läggs aldrig till i sökvägen till den körbara filen.

## Uteslut titel

Här kan du välja enskilda titlar som inte ska läggas till i Steam. Därmed kan du ha spel som du inte vill lägga till i Steam i samma mapp som dina andra spel.

## Endast lokala bilder

Hämta inget bildmaterial från externa leverantörer som [SteamGridDB](https://www.steamgriddb.com). Det är användbart om SteamGridDB hittar fel spel eller om du inte gillar någon av bilderna som finns för spelet.

## Anpassade variabler
Du kan också ersätta enskilda titlar genom att själv redigera JSON-filen med anpassade variabler och använda variablerna i tolkens fält `Titelmodifierare`. Vi rekommenderar att du använder undantag för detta eftersom JSON-filen med anpassade variabler kan uppdateras så att dina ändringar skrivs över.
