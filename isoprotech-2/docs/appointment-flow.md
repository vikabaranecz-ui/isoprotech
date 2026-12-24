# Afspraken via de website: de flow

De afspraak wordt geboekt op de **homepage** en op de **contactpagina**. De Microsoft 365-agenda is de bron: het moment is vrij als de agenda vrij is.

## Wat er gebeurt

1. **Bezoeker kiest een dag en tijd** in het contactformulier. Alleen momenten die in de agenda vrij zijn, staan open.
2. **Bij verzenden opnieuw controleren.** Het moment wordt gecontroleerd in de agenda en in Monday. Is het bezet, dan krijgt de bezoeker een melding om een ander moment te kiezen.
3. **Agenda-afspraak aanmaken** in de Microsoft-agenda (één uur). Daarna wordt nog eens gecontroleerd of niemand anders hetzelfde moment heeft genomen. Zo ja, dan wordt de afspraak weer verwijderd.
4. **Monday-lead aanmaken** met datum en tijd (type "Visit", status "Visit planned"). Lukt dit niet, dan wordt de agenda-afspraak ook weer verwijderd.
5. **Bevestigingsmail naar de bezoeker** met datum en tijd, verstuurd vanuit de agenda-mailbox.
6. **Meldingsmail naar het team** (standaard info@isoprotech.be) met alle gegevens.
7. **Formspree-e-mail** gaat ook uit, zoals voor alle formulieren.

Een mislukte mail laat de boeking staan. Lukt de agenda niet, dan wordt niets geboekt en de bezoeker krijgt het telefoonnummer.

## Bronnen van bezette tijd

| Bron | Wat telt als bezet | Actief als |
|---|---|---|
| Microsoft 365-agenda | Afspraken en hele-dag-events (verlof, gesloten dagen); niet "vrij" of geannuleerd | `MICROSOFT_*` ingesteld (verplicht) |
| Monday (Leads-board) | Leads met een datum én tijd in "Next action date" | `MONDAY_API_TOKEN` |

Een bezet moment blokkeert elk uur dat het overlapt (afspraken duren één uur).

Calendly is niet meer in de planning. De code ervoor is verwijderd (git-geschiedenis blijft bewaard).

## Werkuren en feestdagen

- Starttijden: ma, di, do, vr 09:00–17:00; woensdag 09:00–11:00 (laatste start 11:00, zodat de afspraak om 12:00 eindigt); za en zo dicht.
- Dicht: 22–31 december 2026 en 1–2 januari 2027. Staat in `CLOSED_RANGES` in `src/lib/appointments.ts`.
- Belgische feestdagen dicht: dezelfde als de Google-kalender "Holidays in Belgium" (publieke feestdagen, geen "observances").
- Andere werkuren? Pas `WEEKDAY_SLOTS`, `WEDNESDAY_SLOTS` en `CLOSED_RANGES` in `src/lib/appointments.ts` aan.

## Omgevingsvariabelen

Vercel → project **isoprotech** → Settings → Environment Variables. Zet ze voor Production.

| Variabele | Verplicht | Wat |
|---|---|---|
| `MONDAY_API_TOKEN` | ja | Monday-API-token |
| `MONDAY_BOARD_ID` | nee | standaard het Leads-board |
| `MICROSOFT_TENANT_ID` | ja | Azure tenant-ID |
| `MICROSOFT_CLIENT_ID` | ja | app-ID van de Azure-app |
| `MICROSOFT_CLIENT_SECRET` | ja | geheim van de Azure-app |
| `MICROSOFT_USER_EMAIL` | ja | e-mailadres van de agenda-mailbox (bv. info@isoprotech.be); daar worden ook de mails vandaan verstuurd |
| `BOOKING_NOTIFY_EMAIL` | nee | ontvanger van de meldingsmail, standaard info@isoprotech.be |

**Azure-app:** registreer een app en geef de application-permissies `Calendars.ReadWrite` en `Mail.Send`. Laat een admin toestemming geven. Beperk `Mail.Send` tot de agenda-mailbox met een Exchange application access policy, zodat de app niet vanuit andere mailboxen kan versturen.

Na het instellen: opnieuw deployen, want variabelen gelden pas voor nieuwe deployments.

## Bij storingen

- **Agenda niet bereikbaar:** de site toont "Online een afspraak plannen lukt nu niet" met het telefoonnummer. Er wordt niets geboekt.
- **Monday mislukt bij een afspraak:** de agenda-afspraak wordt verwijderd, de bezoeker krijgt een foutmelding. Niets blijft half geboekt.
- **Mail mislukt:** de boeking blijft staan. De fout staat in de Vercel-logs (`[Confirmation]`).

## Controle

Na het instellen: boek één testafspraak op de homepage en controleer dat:
- de afspraak in de Microsoft-agenda staat,
- er een lead in Monday staat met datum en tijd,
- de bevestigingsmail en de meldingsmail zijn aangekomen,
- het moment op de site daarna grijs is.
