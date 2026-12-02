# Inställningar för Legendary-tolken

## Annan sökväg till Legendary

Som standard söker Steam ROM Manager efter Legendarys körbara fil med `(Get-Command legendary).Path` på Windows och `which legendary` på Linux och Mac. Här kan du ange en annan sökväg.

SRM behöver bara hitta Legendarys körbara fil om du har valt att starta spel via Legendary (se nedan).

## Annan sökväg till Legendarys `installed.json`

De flesta kan lämna fältet tomt. I en standardinstallation av `Legendary` finns listan över installerade spel i `~/.config/legendary/installed.json`.

Om listan över installerade spel finns någon annanstans kan du ange sökvägen till den här.

## Starta via Legendary `[bör vara aktiverat]`

Här väljer du om spelen ska startas via Legendary eller direkt. När spelen startas via Legendary får de tillgång till Epics onlinetjänster.
