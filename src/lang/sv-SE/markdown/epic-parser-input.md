# Inställningar för Epic Games Store-tolken

## Anpassad mapp för manifestfiler

De flesta behöver inte ändra den här inställningen. Med en standardinstallation av `Epic Games Store` finns spelens manifestfiler i exempelvis `C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests` på Windows.

Om manifestfilerna finns någon annanstans kan du ange rätt mapp här.

## Starta via Epic Games Store `[bör vara aktiverat]`

Välj om spelen ska startas via Epic Games Store eller direkt. Om du inte startar spelet via `Epic Games Store` är Epics onlinetjänster inte tillgängliga i spelet.

## Vänta tills spelet avslutas `[endast Windows]`

Gäller bara när du startar spelet via Epic Games Store. Utan det här alternativet tappar Steam kontakten med spelet. Om Epic redan körs visas spelet genast som avslutat. Annars visas det som igång tills du avslutar Epic. Spelet visas inte heller i Remote Play.

När alternativet är aktiverat kör spelets genväg SRM:s startskript (se **Startskript**). Skriptet startar om Epic Games Store, startar spelet därifrån och väntar tills spelet har avslutats. Då fungerar Steams spelstatus, speltidsmätning, Remote Play och överlägg. När spelet har avslutats väntar skriptet tills Epic har synkroniserat sparfilerna med molnet och stänger sedan Epic.

Epic stängs både innan spelet startas och efter att det har avslutats. Det avbryter pågående hämtningar och avslutar andra Epic-spel som körs.
