# Specialtecken i globmönster

## Jokertecken: `*`, `?`, `[...]`{.noWrap}

- `*` – matchar **noll** eller **fler** tecken i **en enskild** del av sökvägen.
- `?` matchar exakt **ett** tecken.
- `[...]`{.noWrap} matchar ett tecken ur en viss mängd. Om det första tecknet inom hakparenteserna är `!` eller `^` matchas alla tecken utanför mängden:
  - `[abc]`{.noWrap} matchar `a`, `b` eller `c`.
  - `[!abc]`{.noWrap} matchar alla tecken utom `a`, `b` och `c`.
  - `[0-9]`{.noWrap} matchar alla siffror från `0` till `9`.
  - `[a-z]`{.noWrap} matchar alla gemena bokstäver från `a` till `z` i det engelska alfabetet.

## Dubbel asterisk (globstar): `**`

`**` matchar **noll** eller **fler** mappnivåer vid sökningen. Om mapparna innehåller **många** undermappar kan sökningen bli långsam. Använd om möjligt [alternativ inom klammerparenteser](#braced-sets).

## Utökade globmönster: `!(...)`{.noWrap}, `?(...)`{.noWrap}, `+(...)`{.noWrap}, `*(...)`{.noWrap}, `@(...)`{.noWrap}

De här uttrycken anger hur mönster med vanliga tecken och jokertecken ska matchas. Du kan ange flera mönster inom `(...)`{.noWrap} genom att skilja dem åt med `|`.

- `!(...)`{.noWrap} matchar allt **utom** det som motsvarar något av de angivna mönstren.
- `?(...)`{.noWrap} matchar **noll** eller **en** förekomst av något av mönstren.
- `+(...)`{.noWrap} matchar **en** eller **flera** förekomster av de angivna mönstren.
- `*(...)`{.noWrap} matchar **noll** eller **flera** förekomster av de angivna mönstren.
- `@(...)`{.noWrap} matchar exakt **en** förekomst av något av mönstren.

Vi utgår från följande sökvägar:

1. `dir1/file.txt`;
1. `dir2/dir3/file.txt`;
1. `dir4/111222/file.txt`;
1. `DIR/abc/file.txt`;
1. `DIR/abcabc/file.txt`;
1. `123/aabbcc/file.txt`;

Här är några exempel på hur utökade globmönster matchar sökvägarna i listan:

| Globmönster                          | Träffar (nummer i listan) |
|:------------------------------------ | -------------------------:|
| `@(dir[12]\|DIR)/**/*.txt`          |        `1`, `2`, `4`, `5` |
| `!(dir[12]\|DIR)/**/*.txt`          |                  `3`, `6` |
| `*/!(*bb*)/*.txt`                    |        `2`, `3`, `4`, `5` |
| `*/?(abc)/*.txt`                     |                       `4` |
| `*/+(abc)/*.txt`                     |                  `4`, `5` |
| `*([a-zA-Z])/*/*.txt`                |                  `4`, `5` |
| `*([a-zA-Z])?([0-9])/*/${title}.txt` |        `2`, `3`, `4`, `5` |
| `*([a-zA-Z])+([0-9])/*/${title}.txt` |             `2`, `3`, `6` |
| `*([a-zA-Z])*([0-9])/*/${title}.txt` |   `2`, `3`, `4`, `5`, `6` |

## Alternativ inom klammerparenteser: `{...}`{.noWrap}

Med klammerparenteser kan du skapa flera globmönster från ett enda uttryck. Skriv alternativen mellan `{` och `}` och skilj dem åt med kommatecken. Du kan även nästla klammerparenteser. Exempelvis utvecklas `C:/dir1/{dir2,dir3/dir4}/file.txt` till:

- `C:/dir1/dir2/file.txt`
- `C:/dir1/dir3/dir4/file.txt`

Du kan även ange ett intervall med `{x..x}`, där varje `x` är ett enskilt tecken. Exempelvis utvecklas `C:/dir1/dir{2..4}/file.txt` till:

- `C:/dir1/dir2/file.txt`
- `C:/dir1/dir3/file.txt`
- `C:/dir1/dir4/file.txt`

Alternativen utvecklas **före** tolkningen. På så sätt kan du ange olika undermappar eller till och med skapa [utökade globmönster](#extended-glob-matchers). Exempelvis utvecklas `C:/+(a|{b),c)}/file.txt` till:

- `C:/+(a|b)/file.txt`
- `C:/+(a|c)/file.txt`
