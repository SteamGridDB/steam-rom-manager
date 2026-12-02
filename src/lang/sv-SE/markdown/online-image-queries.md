# Bildsökning på nätet `[stöder variabler]`{.noWrap}

Sökuttryck som används för att hitta bilder. Ange sökuttrycken så här:
```
${...}
```
Om du exempelvis vill söka efter bilder till ”The Legend of Zelda” och ”The Legend of Zelda: A Link to the Past” kan du skriva så här:
```
${The Legend of Zelda}${The Legend of Zelda: A Link to the Past}
```
Ofta är det enklast att använda tolkvariabler i sökuttrycken. Så här ser det ut med det värde som används som **standard**:
```
${${fuzzyTitle}}
```
Du kan aktivera det äldre **giriga** läget med följande sökuttryck:
```
${${fuzzyTitle}}${${title}}
```
