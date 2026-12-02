# Inställningar för Steam-tolken

## Programtyper

Välj vilka typer av Steam-program som ska ingå: fullständiga spel, demoversioner, verktyg (till exempel `Wallpaper Engine` och `3DMark`) eller moddar för Source-motorn. Du kan välja flera typer. Avmarkera en typ om du vill utesluta den.

Det här filtret och alternativet ”Endast installerade titlar” bygger på Steams lokala filer. De gäller därför bara metoden **Installerade minst en gång (offline)** och döljs när du väljer **Steams webb-API**, som hämtar alla titlar du äger.

## Sök bara efter bilder till installerade titlar

När alternativet är aktiverat tas bara Steam-program som är installerade på datorn med. När du har installerat eller avinstallerat ett spel måste du starta om Steam för att SRM ska få tillgång till den uppdaterade listan.

## Metod för att hämta spel

Här väljer du hur SRM tar reda på vilka spel som tillhör det valda Steam-kontot. Steam sparar ingen fullständig och läsbar lista över alla spel du äger i en enda lokal fil. Välj den metod som passar dig:

- **Installerade minst en gång (offline)** är standardvalet. Metoden läser kontots lokala Steam-filer. Den fungerar helt utan internetanslutning och kräver inga inställningar. Bara spel som har **installerats minst en gång** på den här datorn hittas. Spel som du äger men aldrig har installerat visas inte.

- **Alla ägda spel (Steams webb-API)** hämtar hela ditt bibliotek från Valves servrar, även spel som du inte har installerat. Alternativet **kräver internetanslutning och en nyckel till Steams webb-API** (se nedan). Begränsningen till installerade spel gäller inte här.

## Nyckel till Steams webb-API

Nyckeln används bara för **Alla ägda spel (Steams webb-API)**. Lämna fältet tomt om du använder offlinemetoden.

Så skaffar du en nyckel:

1. Gå till <https://steamcommunity.com/dev/apikey> och logga in med det Steam-konto vars spel du vill läsa in.
2. Ange valfritt domännamn i fältet ”Domain Name”, till exempel `localhost`, och godkänn villkoren. Domännamnet kontrolleras inte vid personlig användning.
3. Kopiera nyckeln som skapas och klistra in den här.

Att tänka på:

- Nyckeln är knuten till ditt konto och sparas i tolkens konfiguration. Dela den inte med någon annan.
- Dina speluppgifter behöver **inte** vara offentliga. Nyckeln fungerar för ditt eget konto oavsett sekretessinställningar.
- Om du saknar internetanslutning eller om nyckeln saknas eller är ogiltig får du ett felmeddelande. Välj ”Installerade minst en gång” för att läsa in spel offline.
