# Så bestäms ett spels titel

För varje spel bearbetas titeln i följande ordning. Varje steg utgår från titeln som föregående steg gav. Du kan använda resultatet av varje steg som en variabel.

**Om ett steg inte ändrar titeln skickas den vidare som den är.** Om ingen anpassad variabel matchar spelet har `${customVariableTitle}`{.noWrap} därför samma värde som `${shortcutTitle}`{.noWrap}. Om ungefärlig matchning är avstängd eller inte ger någon träff har `${fuzzyTitle}`{.noWrap} samma värde som `${customVariableTitle}`{.noWrap}.

<div style="display: flex; flex-direction: column; align-items: stretch; gap: 0.25em; margin: 1.5em 0;">
<div style="padding: 0.6em 0.9em; border: 1px solid var(--srm-border-strong); border-left: 4px solid var(--srm-accent); border-radius: var(--srm-radius-md); background: var(--srm-surface-raised);"><strong>1. Extraherad titel</strong> &nbsp;<code>${title}</code><br><span style="color: var(--srm-text-muted);">Det som tolken hittade, till exempel den del av filnamnet som matchades av <code>${title}</code> i ett globmönster eller det namn som ett startprogram ger spelet.</span></div>
<div style="text-align: center; color: var(--srm-text-subtle);">↓</div>
<div style="padding: 0.6em 0.9em; border: 1px solid var(--srm-border-strong); border-left: 4px solid var(--srm-accent); border-radius: var(--srm-radius-md); background: var(--srm-surface-raised);"><strong>2. Följ genvägens mål</strong> &nbsp;<code>${shortcutTitle}</code><br><span style="color: var(--srm-text-muted);">Om ”Följ .lnk eller .desktop” är aktiverat används på Linux det namn som står i <code>.desktop</code>-filen. Annars används titeln från steg 1.</span></div>
<div style="text-align: center; color: var(--srm-text-subtle);">↓</div>
<div style="padding: 0.6em 0.9em; border: 1px solid var(--srm-border-strong); border-left: 4px solid var(--srm-accent); border-radius: var(--srm-radius-md); background: var(--srm-surface-raised);"><strong>3. Titel från egen variabel</strong> &nbsp;<code>${customVariableTitle}</code><br><span style="color: var(--srm-text-muted);">Om du har ställt in ”Titel från egen variabel” används värdet på den anpassade variabel som matchar titeln från steg 1. Om ingen variabel matchar används titeln från steg 2.</span></div>
<div style="text-align: center; color: var(--srm-text-subtle);">↓</div>
<div style="padding: 0.6em 0.9em; border: 1px solid var(--srm-border-strong); border-left: 4px solid var(--srm-accent); border-radius: var(--srm-radius-md); background: var(--srm-surface-raised);"><strong>4. Ungefärlig matchning</strong> &nbsp;<code>${fuzzyTitle}</code><br><span style="color: var(--srm-text-muted);">Titeln från steg 3 matchas mot SteamGridDB:s spellista. Om ungefärlig matchning är avstängd eller inte ger någon träff används titeln från steg 3.</span></div>
<div style="text-align: center; color: var(--srm-text-subtle);">↓</div>
<div style="padding: 0.6em 0.9em; border: 1px solid var(--srm-border-strong); border-left: 4px solid var(--srm-accent); border-radius: var(--srm-radius-md); background: var(--srm-surface-raised);"><strong>5. Titelmodifierare</strong> &nbsp;<code>${finalTitle}</code><br><span style="color: var(--srm-text-muted);">Värdet i fältet ”Titelmodifierare”. Här kan du använda alla variabler ovan. Om du lämnar fältet tomt används <code>${fuzzyTitle}</code>.</span></div>
<div style="text-align: center; color: var(--srm-text-subtle);">↓</div>
<div style="padding: 0.6em 0.9em; border: 1px dashed var(--srm-border-strong); border-radius: var(--srm-radius-md);"><strong>6. Undantag</strong><br><span style="color: var(--srm-text-muted);">Om du anger en ny titel under Undantag eller på sidan Lägg till spel ersätter den titeln från steg 5. I annat fall visas titeln från steg 5 i Steam.</span></div>
</div>

Steg 3 och 4 gäller bara tolkarna för globmönster, globmönster med reguljära uttryck och manuell inmatning. För de övriga tolkarna (Epic, GOG Galaxy, Steam med flera) förs titeln vidare oförändrad.

Övriga fält som stöder variabler (till exempel argument till den körbara filen, sökningar efter bildmaterial och bildpoolen) fylls i efter steg 5 och kan därför också använda `${finalTitle}`{.noWrap}. Titeln som visas i Steam (steg 6) ingår även i spelets app-id. Om du ändrar titeln skapas en ny genväg som ersätter den gamla.
