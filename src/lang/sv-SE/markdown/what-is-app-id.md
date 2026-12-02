# Vad är ett app-id i Steam?

Steam identifierar spel med hjälp av app-id:n. För spel utanför Steam skapas app-id:t utifrån följande uppgifter:

- Den körbara filen.
- Spelets slutliga titel.

Om du använder `RetroArch` eller en liknande emulator och lägger till samma spel för flera konsoler kan det hända att bara **en** titel läggs till och att de andra försvinner. Det beror på att spelen får samma app-id.

## Lägg till spel med samma titel för olika konsoler

Varje genväg måste ha ett eget app-id i Steam. Ändra värdet i **Titelmodifierare** eller aktivera **Lägg till argument i sökvägen till den körbara filen** för att ge spelen olika app-id:n. Med det andra alternativet beräknas app-id:t utifrån tre uppgifter:

- Den körbara filen.
- Spelets slutliga titel.
- Kommandoradsargumenten.

Kommandoraden innehåller oftast en sökväg som är unik för spelet. Då får varje spel ett eget app-id.
