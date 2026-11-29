# Verifikation: was-bleibt.at Brutto-Netto vs. AK-Brutto-Netto-Rechner 2026

**Datum:** 2026-11-29
**Geprüfte Logik:** `js/calculator.js` → `TaxCalculator.calculateMonthlyNet()`
**Referenz:** [AK-Brutto-Netto-Rechner](https://bruttonetto.arbeiterkammer.at/), Fußzeile „Stand: Jänner 2026“
**Rohdaten:** [`test/fixtures/ak-brutto-netto-2026.json`](../test/fixtures/ak-brutto-netto-2026.json) (automatisierter Test: `test/ak-vergleich-2026.test.mjs`)

## Methodik

Die AK-Werte wurden am 2026-11-29 direkt über das Formular des AK-Rechners abgefragt (11 Abfragen,
einzeln mit Pause). Eingaben: Arbeiter(in)/Angestellte(r), monatliches Brutto, 14 gleich hohe Bezüge,
kein Sachbezug, kein Pendlerpauschale, kein Freibetrag; Bundesland Wien bzw. Niederösterreich; ein Fall
mit Alleinerzieherabsetzbetrag und vollem Familienbonus Plus für 2 Kinder unter 18. Die App-Werte stammen
aus `TaxCalculator.calculateMonthlyNet(brutto, { federalState, taxCredits })` in Node.

**Toleranz (in den Tests erzwungen):** ±0,02 € je Monatsposition (SV, Lohnsteuer, Netto laufend) und
±0,10 € je Jahresposition. Die AK rundet jede Zeile auf Cent; die App rechnet ungerundet.

## Ergebnis

| Brutto/Mt. | Land | Fall | AK SV lfd. | App SV lfd. | AK LSt lfd. | App LSt lfd. | AK Netto lfd. | App Netto lfd. | AK Netto/Jahr | App Netto/Jahr | Δ Jahr |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1.000,00 | Wien | – | 153,70 | 153,70 | 0,00 | 0,00 | 846,30 | 846,30 | 11.873,20 | 11.873,20 | ±0,00 |
| 1.500,00 | Wien | – | 230,55 | 230,55 | 0,00 | 0,00 | 1.269,45 | 1.269,45 | 17.692,42 | 17.692,42 | ±0,00 |
| 2.000,00 | Wien | – | 307,40 | 307,40 | 69,34 | 69,34 | 1.623,26 | 1.623,26 | 22.745,41 | 22.745,45 | +0,04 |
| 2.500,00 | Wien | – | 434,25 | 434,25 | 166,18 | 166,18 | 1.899,57 | 1.899,58 | 26.774,40 | 26.774,46 | +0,06 |
| 2.700,00 | Wien | – | 494,64 | 494,64 | 208,06 | 208,06 | 1.997,30 | 1.997,30 | 28.214,33 | 28.214,35 | +0,02 |
| 3.500,00 | Wien | – | 641,20 | 641,20 | 404,09 | 404,09 | 2.454,71 | 2.454,71 | 34.950,51 | 34.950,51 | ±0,00 |
| 5.000,00 | Wien | – | 916,00 | 916,00 | 875,13 | 875,13 | 3.208,87 | 3.208,87 | 46.339,06 | 46.339,02 | −0,04 |
| 7.000,00 | Wien | – | 1.269,58 | 1.269,58 | 1.533,70 | 1.533,70 | 4.196,72 | 4.196,72 | 61.333,89 | 61.333,90 | +0,01 |
| 2.700,00 | NÖ | – | 487,89 | 487,89 | 210,08 | 210,08 | 2.002,03 | 2.002,03 | 28.271,09 | 28.271,05 | −0,04 |
| 5.000,00 | NÖ | – | 903,50 | 903,50 | 880,13 | 880,13 | 3.216,37 | 3.216,37 | 46.429,06 | 46.429,02 | −0,04 |
| 2.000,00 | Wien | AEAB, FB+ voll, 2 Kinder | 307,40 | 307,40 | 0,00 | 0,00 | 1.692,60 | 1.692,60 | 23.577,49 | 23.577,49 | ±0,00 |

**Alle 11 Fälle stimmen überein**: laufender Bezug auf den Cent (bis auf 0,01 € Rundung beim 2.500-€-Fall),
Jahresnetto innerhalb von ±0,06 €. Zum Vergleich der alte Stand (Tarif 2025): Bei 2.700 € lag das
App-Jahresnetto 132,28 € unter der AK, bei 5.000 € 207,74 € darunter (siehe Archiv).

## Was das Modell jetzt abbildet (und woher die frühere Abweichung kam)

| Element | Wert 2026 | Quelle |
|---|---|---|
| Tarifstufen | 13.539 / 21.992 / 36.458 / 70.365 / 104.859 / 1 Mio. | [BMF Steuertarif](https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/steuertarif-steuerabsetzbetraege.html), [RIS § 33 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P33/NOR40279893) |
| Werbungskostenpauschale | 132 €/Jahr, im Lohnsteuertarif automatisch | [RIS § 16 Abs. 3 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P16/NOR40274823) |
| Verkehrsabsetzbetrag | 496 €/Jahr, nur gegen die laufende Lohnsteuer | [BMF Absetzbeträge](https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/uebersicht-steuerabsetzbetraege.html) |
| 13./14. Bezug | 620 € frei, dann 6 %; keine Steuer, wenn Jahressechstel ≤ 2.615 € | [RIS § 67 Abs. 1 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P67/NOR40280879) |
| SV-Sätze DN | KV 3,87 · PV 10,25 · ALV 2,95 · AK 0,5 · WBF 0,5 (Wien 0,75) | [DVSV Beitragsrechtliche Werte 2026](https://www.sozialversicherung.at/cdscontent/load?contentid=10008.806858) |
| Höchstbeitragsgrundlage | 6.930 €/Monat | [ÖGK Veränderliche Werte 2026](https://www.oegk.at/cdscontent/?contentid=10007.908421) |
| ALV-Staffel | 0 % bis 2.225 · 1 % bis 2.427 · 2 % bis 2.630 € | [ÖGK AV bei geringem Einkommen](https://www.oegk.at/cdscontent/?contentid=10007.904620) |
| Geringfügigkeitsgrenze | 551,10 € (für 2026 nicht aufgewertet) | [ÖGK Veränderliche Werte 2026](https://www.oegk.at/cdscontent/?contentid=10007.908421) |

Befunde:

1. Der früher „kalibrierte“ Umlagen-Faktor von 1,25 % ist **AK-Umlage 0,5 % + Wohnbauförderungsbeitrag
   Wien 0,75 %** (Wien ab 1.1.2026; sonst 0,5 %). Er hängt jetzt vom Bundesland im Formular ab
   (Wien 18,32 %, sonst 18,07 %). NÖ-Fälle bestätigen das.
2. Die frühere Lohnsteuer-Differenz hatte drei Ursachen: der Tarif 2025 statt 2026, die fehlende
   Werbungskostenpauschale (132 € × Grenzsteuersatz) und der Verkehrsabsetzbetrag, der gegen die
   Sonderzahlungs-Steuer verrechnet wurde.
3. Die Freigrenze für sonstige Bezüge (2.615 €) fehlte. Bei 1.000 € brutto berechnete die App deshalb
   bisher eine Steuer auf das 13./14. Gehalt; die AK berechnet 0 €.
4. Das frühere AK-Vergleichsdokument (Mai 2026, jetzt in `docs/archive/`) war laut identischen
   AK-Werten bereits gegen den AK-Rechenstand 2026 erstellt worden.

## Grenzen

- Nur Angestellte/Arbeiter mit 14 gleich hohen Bezügen; keine Lehrlinge, Pensionen, Überstunden,
  Pendlerpauschale/-euro, Sachbezüge, älteren Arbeitnehmer:innen (begünstigte AV/PV).
- Die SV-Rückerstattung bzw. die Negativsteuer aus der Arbeitnehmerveranlagung ist nicht im Netto
  enthalten (wie im AK-Rechner). AVAB/AEAB und Familienbonus werden in der App separat als
  „Steuergutschriften“ ausgewiesen.
- Für sonstige Bezüge über 620 € + 24.380 € gelten höhere feste Sätze (27 %, 35,75 %, § 67 Abs. 1 EStG),
  die nicht modelliert sind (immer 6 %). Das betrifft erst Monatsbezüge ab rund 13.700 €.
