# Afspraken via de website: de flow

## Wat er gebeurt

1. **Bezoeker kiest een moment** in het contactformulier. Alleen vrije momenten staan open.
2. **Vrije momenten berekenen** (`/api/appointments`): werkuren, min bezette tijd uit alle agenda's.
3. **Bij verzenden opnieuw controleren** (`/api/contact`). Net bezet → 409, agenda's niet te lezen → 503 (bel-melding, niets geboekt).
4. **Monday-lead aanmaken** met de afspraak (datum en tijd, type "Visit", status "Visit planned").
5. **In de Microsoft-agenda zetten**, zodat het moment ook daar geblokkeerd is.
6. **Formspree-e-mail** gaat uit met de gegevens.

## Bronnen van bezette tijd

| Bron | Wat telt als bezet | Actief als |
|---|---|---|
| Monday (Leads-board) | Leads met een datum én tijd in "Next action date" | altijd (`MONDAY_API_TOKEN`) |
| Microsoft 365-agenda | Afspraken en hele-dag-events (verlof, gesloten dagen); niet "vrij" of geannuleerd | `MICROSOFT_*` ingesteld |
| Calendly | Actieve geplande events | `CALENDLY_*` ingesteld |

Een bezet moment blokkeert elk uur dat het overlapt (afspraken duren één uur).

## Werkuren en feestdagen

Gelijk aan de werkuren in Calendly (afspraaktype "Plaatsbezoek"):

- Starttijden: ma, di, do, vr 09:00–17:00; woensdag 09:00–12:00 (laatste start 11:00); za en zo dicht.
- Dicht op de Calendly-data: 22–31 december 2026 en 1–2 januari 2027. Staat in `CLOSED_RANGES` in `src/lib/appointments.ts`.
- Belgische feestdagen dicht: dezelfde als de Google-kalender "Holidays in Belgium" (publieke feestdagen, geen "observances").
- Wijkt Calendly af (werkuren of sluitingsdagen)? Pas `WEEKDAY_SLOTS`, `WEDNESDAY_SLOTS` en `CLOSED_RANGES` in `src/lib/appointments.ts` aan.

Let op:
- Calendly plant 45 minuten, de website 60 minuten.
- Een Calendly-afspraak blokkeert het moment op de website. Een afspraak via de website wordt **niet** in Calendly gezet, dus Calendly ziet die niet. Dat is nog een open punt.

## Omgevingsvariabelen

Vercel → project **isoprotech** → Settings → Environment Variables. Zet ze voor Production.

| Variabele | Verplicht | Wat |
|---|---|---|
| `MONDAY_API_TOKEN` | ja | Monday-API-token |
| `MONDAY_BOARD_ID` | nee | standaard het Leads-board |
| `MICROSOFT_TENANT_ID` | voor Microsoft | Azure tenant-ID |
| `MICROSOFT_CLIENT_ID` | voor Microsoft | app-ID van de Azure-app |
| `MICROSOFT_CLIENT_SECRET` | voor Microsoft | geheim van de Azure-app |
| `MICROSOFT_CALENDAR_USER` | voor Microsoft | e-mailadres van de agenda |
| `CALENDLY_TOKEN` | voor Calendly | persoonlijke access token |
| `CALENDLY_USER_URI` | voor Calendly | `https://api.calendly.com/users/…` |

**Microsoft:** registreer een app in Azure, geef de application-permissie `Calendars.ReadWrite` en laat een admin toestemming geven.
**Calendly:** maak een persoonlijke access token aan in de Calendly-instellingen.

Na het instellen: opnieuw deployen, want variabelen gelden pas voor nieuwe deployments.

## Bij storingen

- **Een bron werkt niet:** de site toont geen online momenten en vraagt de bezoeker te bellen. Er wordt niets dubbel geboekt.
- **Schrijven naar Microsoft mislukt:** de lead staat wel in Monday, want dat is de bron. De fout staat in de Vercel-logs (`[Contact] Microsoft calendar not updated`).
- **Monday-lead mislukt zonder afspraak:** het formulier gaat gewoon door via Formspree.

## Controle

Na het instellen: plan één testafspraak op de website en controleer dat er een lead in Monday staat met datum en tijd, dat het moment in de Microsoft-agenda staat, en dat het moment op de site nu grijs is.
