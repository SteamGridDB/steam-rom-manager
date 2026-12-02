# Titel från egen variabel

Du kan ersätta den extraherade titeln med värdet på en anpassad variabel från de `json`-filer som beskrivs nedan. Titeln ersätts direkt efter extraheringen. Den nya titeln kan därför användas vid exempelvis ungefärlig matchning. Namnen på grupper och variabler är **skiftlägeskänsliga** om du inte har aktiverat alternativet för skiftlägesokänsliga variabler.

Titlar matchas bara mot de grupper av anpassade variabler som du anger. Så här anger du till exempel grupperna ”RPCS3” och ”PSN”:

```
${RPCS3}${PSN}
```

# Så fungerar det

Det finns två variabelfiler. `customVariables.json` underhålls av SRM. Ändringar du gör i den skrivs över varje gång SRM startas om. Lägg dina egna variabler i `userVariables.json`. Båda filerna finns i SRM:s `konfigurationsmapp`. Dina egna variabler har företräde framför SRM:s standardvärden.

`customVariables.json` och `userVariables.json` har samma JSON-struktur. SRM visar ett fel om följande JSON-struktur inte används:

```
{
    "Group1": {
        "NPUB30698": "Catherine",
        "NPUB30024": "1942: Joint Strike",
        ...
    },
    "Group2": {
        "The Legend Of Zelda": "The Legend Of Link",
        ...
    },
    ...
}
```

Anta att globmönstret är `romsdir/${title}.wad` och att filen `The Legend of Zelda.wad` finns i mappen `romsdir`. Ange då `${Group2}` i fältet för titel från egen variabel för att få titeln ”The Legend of Link”.

## Använd olika titlar för sortering och visning
Om du vill sortera ett spel under en annan titel i Steam kan du ersätta

```
    "Group1": {
        "NPUB30698": "Catherine",
        ...
    }, ...
```
med

```
    "Group1": {
        "NPUB30698": {
            "DisplayTitle": "Catherine",
            "SortAsTitle": "Catherine the Great"
        },
        ...
    }, ...
```

Du måste också fylla i tolkens fält `Sorteringsnamn från anpassad variabel`. I det här exemplet anger du `${Group1}`.


## Skilj inte på stora och små bokstäver i variabler

När alternativet är aktiverat görs ingen skillnad mellan stora och små bokstäver. Den första anpassade variabeln som matchar används.

## Hoppa över filen om ingen variabel hittas

När alternativet är aktiverat utesluts titlar som inte matchar någon variabel.
