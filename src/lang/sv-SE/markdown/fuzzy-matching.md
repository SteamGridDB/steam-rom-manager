# Ungefärlig matchning

Vid ungefärlig matchning jämförs titlarna med titellistan från [SteamGridDB](http://www.steamgriddb.com/). SRM försöker fylla i tecken som saknas i titlarna så att det blir lättare att hitta bilder.

Du kan använda den matchade titeln i en titelmodifierare med `${fuzzyTitle}`. För närvarande kan bara `ROM-tolkar` och `manuella tolkar` använda ungefärlig matchning.

Titlar som saknas i listan kan få en `felaktig` träff. Rapportera gärna titlar som saknas på [GitHub](https://github.com/FrogTheFrog/steam-rom-manager/issues).

## Ersätt bokstäver som har diakritiska tecken

Ersätter bokstäver med diakritiska tecken med motsvarande grundbokstav, till exempel `Ą` -> `A`, `Ę` -> `E` och `Ė` -> `E`. Det kan göra det lättare att hitta rätt titel.

## Aggressiv matchning

När alternativet är aktiverat tar SRM bort alla tecken utom `a-zA-Z0-9 ()[]` och ersätter `_` med mellanslag. Det bör göra det lättare att hitta rätt titel.

## Ta bort parenteser och hakparenteser med innehåll

När alternativet är aktiverat tar SRM bort alla `(...)`{.noWrap} och `[...]`{.noWrap} tillsammans med innehållet. Det är användbart när en titel innehåller exempelvis `[USA]`{.noWrap} eller `[JPN]`{.noWrap}, eftersom sådana tillägg kan hindra SRM från att hitta rätt titel.
