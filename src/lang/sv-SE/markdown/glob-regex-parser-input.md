# Inställningar för globtolken med reguljära uttryck

## Eget globmönster med reguljärt uttryck

Ange det globmönster som ska användas för att hämta titeln ur sökvägen. Om du är osäker på hur man skriver ett globmönster kan du läsa avsnittet om [specialtecken i globmönster](#special-glob-characters).

## Hur fungerar det?

Utöver globmönstrets specialtecken måste du ange variabeln `${/.../}`{.noWrap}. Tolken letar upp variabelns position i ditt globmönster. Exempel:

| Eget globmönster      | Position                  |
| --------------------- | ------------------------- |
| `${/.+/}/*/*.txt`     | Första nivån från vänster |
| `{*,*/*}/${/.+/}.txt` | Första nivån från höger   |
| `**/${/.+/}/*.txt`    | Andra nivån från höger    |

När tolken har hittat positionen för `${/.../}`{.noWrap} ersätter den `${/.../}`{.noWrap} med jokertecknet `*`.

## Efterbearbetning med reguljära uttryck

När tolken har hämtat titeln bearbetar den titeln med ett reguljärt uttryck. Du kan skriva uttrycket på tre sätt.

### Reguljärt uttryck utan fångstgrupper: `${/.+/}`{.noWrap}

Det fungerar i stort sett som i globtolken. Hela den hämtade titeln används.

### Reguljärt uttryck med fångstgrupper: `${/(.+)/}`{.noWrap}

Du kan använda flera alternativ och flera fångstgrupper. Här har uttrycket till exempel två alternativ med flera fångstgrupper:
```
${/(.*?)\s*\[USA\]\s*(.+)|(.*)/}
```
Alternativen prövas från vänster till höger. Det första alternativ där alla fångstgrupper matchar används. Alla fångstgrupper i det alternativet **fogas samman**.

### Reguljärt uttryck med fångstgrupper och ersättningstext: `${/(.+)/|...}`{.noWrap}

Det fungerar som ett [reguljärt uttryck med fångstgrupper](#regular-expression-with-capture-brackets), men grupperna hanteras på ett annat sätt. Med ersättningstexten kan du ändra ordningen på det som grupperna fångat. Till exempel:
```
${/(.*?)\s*\[USA\]\s*(.+)/|Second capture group: "$2" precedes the first one, which is "$1" }
```
Om den första gruppen fångar `Legend of Zelda` och den andra `SUPER EDITION` får vi följande (inte särskilt användbara) titel:

`Second capture group: "SUPER EDITION" precedes the first one, which is "Legend of Zelda"`

Text som inte matchas blir kvar. Lägg till `.*` i slutet av uttrycket för att fånga upp tecken efter matchningen, eller `.*?` i början för att fånga upp tecken före den.

### Flaggor som stöds

Du kan använda flaggorna `i`, `g` och `u`.

## Begränsningar

Om tolken inte kan avgöra variabelns position är globmönstret ogiltigt. Oftast får du en varning om något är ogiltigt. Om du hittar en kombination som godtas men ger fel titlar får du gärna rapportera det på [GitHub](https://github.com/FrogTheFrog/steam-rom-manager/issues).
