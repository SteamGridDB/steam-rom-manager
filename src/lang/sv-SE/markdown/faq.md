# Vanliga frågor

Här hittar du hjälp om du har problem med inställningarna. Om inget annat anges används följande mapp och filer i exemplen:

|              |                                            |
| ------------ | ------------------------------------------ |
| **ROM-mapp** | `C:/ROMs`                                  |
| **Fil 1**    | `C:/ROMs/Kingdom Hearts/game.iso`          |
| **Fil 2**    | `C:/ROMs/Kingdom Hearts II/rom.iso`        |
| **Fil 3**    | `C:/ROMs/dir1/dir2/dir3/Metroid [USA].nes` |
| **Fil 4**    | `C:/ROMs/dir1/dir2/dir3/save.sav`          |
| **Fil 5**    | `C:/ROMs/dir1/dir2/Dragon Quest IV.NES`    |
| **Fil 6**    | `C:/ROMs/dir1/dir2/save.sav`               |

## Hur anger jag ett eget globmönster?

Vi börjar med **fil 1**. Den fullständiga sökvägen är `C:/ROMs/Kingdom Hearts/game.iso`. Eftersom **ROM-mappen** är `C:/ROMs` kan vi ta bort den delen av sökvägen till **fil 1**.

Då återstår `Kingdom Hearts/game.iso`. Vi ser direkt att `Kingdom Hearts` är spelets titel. För att tolken ska veta vilken del av sökvägen som innehåller titeln ersätter vi `Kingdom Hearts` med `${title}`.

Då får vi `${title}/game.iso`. Vi vill också ta med **fil 2** eftersom den använder samma emulator. **Fil 1** heter `game.iso` och **fil 2** heter `rom.iso`. Hur gör vi då?

Minns du jokertecknen? Med dem kan vi bortse från de delar av filnamnet som saknar betydelse. I det här fallet spelar det ingen roll om filnamnet börjar med `game` eller `rom`. Vi vill hitta båda. Därför ersätter vi den delen med `*`. Det här mönstret matchar både **fil 1** och **fil 2**:

```
${title}/*.iso
```

På samma sätt kan vi ta fram ett mönster för **fil 3**:

```
*/*/*/${title}.nes
```

## Hur hanterar jag mappar på olika nivåer?

Nu vill vi hitta **fil 3** och **fil 5**. Filändelserna skiljer sig åt. Tills vidare använder vi `*` för att bortse från filändelsen. I nästa avsnitt ser du hur du kan begränsa sökningen till vissa filändelser. Lägg märke till att **fil 3** ligger `3` mappnivåer ned och **fil 5** ligger `2` nivåer ned. Hur gör vi då?

Med en dubbel asterisk (globstar) kan vi matcha valfritt antal mappnivåer:
```
**/${title}.*
```
Är det verkligen så enkelt? **Nej!** En dubbel asterisk kan göra sökningen långsammare om det finns många undermappar med tusentals filer i varje. Med en dubbel asterisk kontrollerar tolken varje fil den hittar. En användare berättade att sökningen tog ungefär tio minuter när han använde dubbla asterisker överallt.

Vi rekommenderar att du i stället anger alternativ inom klammerparenteser. Då kan `1` mönster utvecklas till flera. Om vi skriver mönstret så här:

```
{*,*/*}/*/${title}.*
```

får vi `2` mönster:

```
*/*/${title}.*
*/*/*/${title}.*
```

De här `2` mönstren täcker tillsammans både **fil 3** och **fil 5**.

## Hur begränsar jag sökningen till vissa filändelser?

Vi utgår från mönstret i föregående exempel:

```
{*,*/*}/*/${title}.*
```

Då hittar vi fyra filer: **fil 3**, **fil 4**, **fil 5** och **fil 6**. Vi vill dock inte ha med **fil 4** och **fil 6**. Vi skulle kunna skriva mönstret så här:

```
{*,*/*}/*/${title}.nes
```

men då hittar vi bara **fil 3**. Tolken skiljer på stora och små bokstäver, så `nes` och `NES` är olika filändelser. Med utökade globmönster finns två sätt att lösa det här.

### Uteslut filändelsen `sav`

Med det utökade mönstret `!(...)` kan vi utesluta träffar. Skriv mönstret så här:

```
{*,*/*}/*/${title}.!(sav)
```

Då utesluts filer med filändelsen `sav`.

### Sök efter flera filändelser

Med det utökade mönstret `@(...)` kan vi ange flera alternativ. Skriv mönstret så här:

```
{*,*/*}/*/${title}.@(nes|NES)
```

Då hittas bara filer med filändelsen `nes` eller `NES`. Om du har filändelser som `nes`, `NES`, `neS`, `nEs` och `Nes` kan du använda teckenklasser:

```
{*,*/*}/*/${title}.@([nN][eE][sS])
```

Då hittar tolken alla kombinationer av stora och små bokstäver. Följande mönster fungerar också, men det föregående är lättare att läsa.

```
{*,*/*}/*/${title}.[nN][eE][sS]
```

## Felsökning
* Kontrollera att Steam är helt avslutat innan du sparar programlistan.

* Ett vanligt problem är att det finns kvar gamla Steam-mappar för personer som loggade in på datorn innan Steam fick sitt nya bibliotek. Steam ROM Manager kan då stöta på oväntade fel eftersom mappstrukturen har ändrats. Du kan komma runt problemet genom att ange vilka konton du vill använda med Steam ROM Manager i fältet [Användarkonton](#user-accounts).

## Hjälp på Discord

Du kan få mer hjälp på vår [Discord-server](https://discord.gg/bnSVJrz).
