# Lokala bilder `[stöder variabler]`{.noWrap}

Använd bilder som du har sparat lokalt. Du anger ett [särskilt globmönster](#special-glob-input) för att söka efter bilder, till exempel `/path/to/heroes/${title}.@(png|jpg)`. Använd omvänt snedstreck framför specialtecken som ska tolkas bokstavligt. Om bilderna till exempel finns i `artwork [portraits]` kan du skriva `/path/to/artwork \[portraits\]/${title}.@(png|jpg)`. Du kan ange bildmappen i de globala inställningarna och använda miljövariabeln `${localimagesdir}` i det här fältet, till exempel `${localimagesdir}/emuname/heroes/${title}.@(png|jpg)`.

Om en variabel i det här fältet innehåller specialtecken för globmönster behandlas de som vanliga tecken.

## Tillåtna filändelser för bilder

Filändelserna `JPEG`{.noWrap}, `JPG`{.noWrap}, `PNG`{.noWrap} och `TGA`{.noWrap} stöds. Även om tolken hittar filer med andra ändelser tas de inte med i den färdiga listan.

## Kan jag flytta mappen med lokala bilder när jag har sparat programlistan?

Ja. När du sparar listan kopieras de lokala bilderna till en Steam-mapp och får namn som motsvarar respektive app-ID i Steam.
