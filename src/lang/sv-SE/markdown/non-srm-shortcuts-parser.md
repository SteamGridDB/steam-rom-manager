# Tolk för genvägar som skapats utanför SRM

Den här tolken importerar Steam-genvägar som skapats utanför SRM så att du kan hantera deras bildmaterial. Tolken lägger inte till några genvägar och tillhör därför typen `Endast bilder`. För att använda tolken måste du fylla i fältet `Användarkonton`.

## Användarkonton

Här kan du begränsa konfigurationen till vissa användarkonton. Ange användarkontona i följande format:

```
${...}
```

**Om** [Använd kontouppgifter](#what-does-use-account-credentials-do) är aktiverat **måste** du ange det användarnamn som du använder för att **logga in** på Steam:

![Exempel på ett konto](../../../assets/images/user-account-example.png) {.fitImage .center}

Så här anger du till exempel kontona ”Banana” och ”Apple”:

```
${Banana}${Apple}
```

Du kan också begränsa urvalet genom att ange kontonas id:n direkt. Exempel:

```
${56489124}${21987424}
```

Det begränsar sökningen till `steam/userdata/56489124` och `steam/userdata/21987424`.
