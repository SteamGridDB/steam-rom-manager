# Inställningar för globtolken

## Eget globmönster

Ange det globmönster som ska användas för att hämta titeln ur sökvägen. Om du är osäker på hur man skriver ett globmönster kan du läsa avsnittet om [specialtecken i globmönster](#special-glob-characters).

## Hur fungerar det?

Utöver globmönstrets specialtecken måste du ange variabeln `${title}`{.noWrap}. Tolken letar upp variabelns position i ditt **globmönster**. Exempel:

| Eget globmönster       | Position                  |
| ---------------------- | ------------------------- |
| `${title}/*/*.txt`     | Första nivån från vänster |
| `{*,*/*}/${title}.txt` | Första nivån från höger   |
| `**/${title}/*.txt`    | Andra nivån från höger    |

När tolken har hittat positionen för `${title}`{.noWrap} ersätter den `${title}`{.noWrap} med jokertecknet `*`.

## Begränsningar

Om tolken inte kan avgöra variabelns position är globmönstret ogiltigt. Oftast får du en varning om något är ogiltigt. Om du hittar en kombination som godtas men ger fel titlar får du gärna rapportera det på [GitHub](https://github.com/FrogTheFrog/steam-rom-manager/issues).
