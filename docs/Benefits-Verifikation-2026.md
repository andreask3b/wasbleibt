# Verifikation 2026: Rechenwerte, Quellen, Sozialleistungen (`benefits.js`, `calculator.js`)

**Datum:** 2026-11-29 · **Rechenstand:** 2026 · **Vorgänger:** [`archive/Benefits-Verifikation-2025.md`](archive/Benefits-Verifikation-2025.md)

Jede Zahl in `js/calculator.js` und `js/data/benefits-data.json` trägt eine Quellen-URL. In der JSON hat
jeder Werteblock zusätzlich `_status` mit einem der Werte „verifiziert 2026“, „teilweise verifiziert 2026“
oder „2026 nicht verifiziert“. Das erzwingt `test/data-sources.test.mjs`. 2027-Werte, die im RIS als
Anmerkungen schon sichtbar sind, wurden bewusst **nicht** übernommen; ein Test prüft das.

## 1. Werte 2026 mit Quellen

### Lohnsteuer und Sozialversicherung (`js/calculator.js`)

| Größe | 2025 (alt) | **2026** | Quelle | Status |
|---|---|---|---|---|
| Tarifstufen | 13.308 / 21.617 / 35.836 / 69.166 / 103.072 | **13.539 / 21.992 / 36.458 / 70.365 / 104.859** / 1 Mio. (0/20/30/40/48/50/55 %) | [BMF](https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/steuertarif-steuerabsetzbetraege.html), [RIS § 33 Abs. 1 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P33/NOR40279893) | verifiziert |
| Verkehrsabsetzbetrag | 487 | **496** | [BMF Absetzbeträge](https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/uebersicht-steuerabsetzbetraege.html), RIS § 33 Abs. 5 | verifiziert |
| Werbungskostenpauschale | – (fehlte) | **132** | [RIS § 16 Abs. 3 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P16/NOR40274823) | verifiziert |
| Sonderzahlungen Freibetrag / Satz | 620 / 6 % | **620 / 6 %** | [RIS § 67 Abs. 1 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P67/NOR40280879) | verifiziert |
| Sonderzahlungen Freigrenze (Jahressechstel) | – (fehlte) | **2.615** | RIS § 67 Abs. 1 EStG (Fassung ab 17.10.2026; Anm. 2.675 € = 2027, nicht übernommen) | verifiziert |
| KV / PV / ALV (DN) | 3,87 / 10,25 / 2,95 % | **3,87 / 10,25 / 2,95 %** | [DVSV Beitragsrechtliche Werte 2026](https://www.sozialversicherung.at/cdscontent/load?contentid=10008.806858) | verifiziert |
| AK-Umlage / WBF (DN, nur laufend) | pauschal „other“ 1,25 % | **0,5 % / 0,5 %, Wien 0,75 %** | DVSV 2026, Fußnote 5 (Wien ab 1.1.2026) | verifiziert |
| Höchstbeitragsgrundlage | 6.930 (war bereits 2026-Wert) | **6.930 €/Monat** (SZ 13.860 €/Jahr) | [ÖGK Veränderliche Werte 2026](https://www.oegk.at/cdscontent/?contentid=10007.908421), [ÖGK HBG](https://www.oegk.at/cdscontent/?contentid=10007.904906) | verifiziert |
| ALV-Staffel Geringverdiener | 2.074 / 2.262 / 2.451 | **2.225 / 2.427 / 2.630** | [ÖGK](https://www.oegk.at/cdscontent/?contentid=10007.904620) (§ 2a AMPFG) | verifiziert |
| Geringfügigkeitsgrenze | 551,10 | **551,10** (nicht aufgewertet) | ÖGK Veränderliche Werte 2026 | verifiziert |

### Familienleistungen und Absetzbeträge (`benefits-data.json`)

| Größe | **2026** | Quelle | Status |
|---|---|---|---|
| Familienbeihilfe 0–2 / 3–9 / 10–18 / ab 19 | **138,40 / 148,00 / 171,80 / 200,40 €** | [BKA Familienbeihilfenbeträge](https://www.bundeskanzleramt.gv.at/agenda/familie/familienbeihilfe/basisinformation-zur-familienbeihilfe/familienbeihilfenbetraege.html) | verifiziert |
| Geschwisterstaffel je Kind (2/3/4/5/6/7+) | **8,60 / 21,10 / 32,10 / 38,90 / 43,40 / 63,10 €** | BKA (wie oben) | verifiziert |
| Kinderabsetzbetrag | **70,90 €/Kind/Monat** | BKA (wie oben) | verifiziert |
| Familienbonus Plus < 18 / ≥ 18 | **2.000 / 700 €/Jahr** | [BMF](https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/uebersicht-steuerabsetzbetraege.html) („Jahre 2024–2026“) | verifiziert |
| Kindermehrbetrag | **700 €/Kind/Jahr minus Tarifsteuer** | [RIS § 33 Abs. 7 EStG](https://ris.bka.gv.at/eli/bgbl/1988/400/P33/NOR40279893), BMF | verifiziert |
| AVAB/AEAB 1 / 2 / je weiteres Kind | **612 / 828 / +273 €** (2025: 601/813/268) | BMF, RIS § 33 Abs. 4 | verifiziert |
| AVAB Partner-Einkünftegrenze | **7.411 €** (2025: 7.284) | BMF, RIS § 33 Abs. 4 | verifiziert |

**Budgetbegleitgesetz 2025 / Valorisierungsstopp:** Das BKA nennt die Familienbeihilfe, die Geschwisterstaffel,
den Kinderabsetzbetrag, das Schulstartgeld (121,40 €) und den Mehrkindzuschlag (24,40 €) ausdrücklich „für
die Kalenderjahre 2025, 2026 und 2027“ unverändert. Die Geringfügigkeitsgrenze wurde für 2026 nicht aufgewertet
(ÖGK). AVAB/AEAB, VAB und die Tarifstufen wurden dagegen angepasst (Tarif um ⅔ der Inflation = 1,733 %, BMF).
Der Familienbonus Plus ist laut BMF für 2024–2026 unverändert (2.000/700 €).

### Mindestsicherung (Wien, WMG-VO 2026, [LGBl. für Wien Nr. 72/2025](https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_WI_20251219_72/LGBLA_WI_20251219_72.pdf))

| Größe | 2025 (alt) | **2026** | davon Grundbetrag Wohnen |
|---|---|---|---|
| Alleinstehend/alleinerziehend | 1.209 | **1.229,89 €** | 307,47 € |
| Paar (je Person) | 1.693 gesamt | **860,92 €** (gesamt 1.721,84 €) | 215,23 € |
| Minderjähriges Kind | 326,43 | **332,07 €** (bestätigt den Wert aus Commit b274137) | 83,02 € |
| Mietbeihilfenobergrenzen | – | 667,78 € (1 Erw.), 776,06–1.648,85 € (1 Erw. + 1–10 Kinder), 899,31 € (Paar), 986,01–1.766,31 € (Paar + 1–10 Kinder) | Obergrenzen enthalten den Grundbetrag |

Status: verifiziert (Primärquelle LGBl.). Die App verwendet die Wiener Werte für **alle** Bundesländer
(UI-Hinweis vorhanden).

### Wohnbeihilfe und Kinderbetreuung

| Block | Status | Details |
|---|---|---|
| Wien | teilweise | **8,67 €/m²** ([Stadt Wien](https://www.wien.gv.at/wohnen/wohnbeihilfe-wohnungsaufwand-ahs-info)) und **Mindesteinkommen 2026** 1.229,89 € + 491,95 € je Partner:in + 332,07 € je Kind < 18 + 922,42 € je Kind 18–25 ([Stadt Wien](https://www.wien.gv.at/wohnen/wohnbeihilfe-haushaltseinkommen-ahs-info)) verifiziert. **Höchsteinkommen (1.693,60 … 2.750 €) und Nutzflächen: 2026 nicht verifiziert, unverändert** (auf wien.gv.at nicht veröffentlicht). |
| Steiermark | teilweise | Höchstbeträge 196,91 / 246,13 / 265,82 / 285,52 / 295,36 € = [StWUG-DVO, Fassung 29.11.2026](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001326). **Einkommensgrenzen der App 2026 nicht verifiziert**: Die DVO verwendet ein gewichtetes Haushaltseinkommen mit Obergrenze 1.680,00 € / Untergrenze 1.308,39 € und Kinderfreibeträgen 130/175/220 € (in der JSON als Referenz hinterlegt, nicht verwendet). |
| Salzburg | teilweise | Richtwerte ab 1.4.2026: **12,57 €/m²** (Stadt Salzburg u. a.) / **11,17 €/m²** ([salzburg.gv.at](https://www.salzburg.gv.at/themen/bauen-wohnen/wohnbeihilfe)); übrige Werte nicht verifiziert |
| Burgenland | teilweise | max. **5 €/m²**, Mindestbetrag **10 €** ([burgenland.at](https://www.burgenland.at/themen/wohnen/wohnbeihilfe-1/)); Einkommensgrenzen und Deckel 250 € nicht verifiziert |
| OÖ, NÖ, Tirol, Vorarlberg, Kärnten | 2026 nicht verifiziert | Richtwerte aus dem Rechenstand 2025 unverändert, Quellen-URLs aktualisiert, wo sie 404 lieferten |
| Kinderbetreuung Wien | verifiziert | Kindergarten beitragsfrei, Essen **99,49 €/Monat ab September 2026** ([Stadt Wien](https://www.wien.gv.at/bildung/kindergarten-staedtisch-kosten-oeffnungszeiten)) |
| Kinderbetreuung übrige Länder | 2026 nicht verifiziert | Schätzwerte unverändert; OÖ-Quelle liefert 404, kein gleichwertiger Ersatz gefunden |

## 2. Familienbeihilfe vs. Sozialhilfe: abgeglichen

**Rechtslage (auf RIS geprüft):**

- [§ 7 Abs. 4 Sozialhilfe-Grundsatzgesetz](https://ris.bka.gv.at/eli/bgbl/i/2019/41/P7/NOR40269822)
  (Fassung ab 1.7.2025): „Die Familienbeihilfe (§ 8 FLAG), der Kinderabsetzbetrag (§ 33 Abs. 3 EStG),
  die Absetzbeträge gemäß § 33 Abs. 4 EStG und der Kinderzuschlag gemäß § 104 EStG sind nicht
  anzurechnen.“ Die Länder **können** zusätzlich Sonderzahlungen (§ 67 Abs. 1 EStG) ausnehmen.
  (Die Vorgabe „§ 7 Abs. 5“ im Auftrag trifft nicht zu: Abs. 5 regelt öffentliche Mittel für Sonderbedarfe.)
- [§ 10 Abs. 6 Z 1 Wiener Mindestsicherungsgesetz](https://ris.bka.gv.at/eli/lgbl/WI/2010/38/P10/LWI40017624):
  ausgenommen sind Leistungen nach dem FLAG, Kinderabsetzbeträge, **Familienbonus Plus (§ 33 Abs. 3a)**,
  die familienbezogenen Absetzbeträge gemäß § 33 Abs. 4 und der Kinderzuschlag.
- [§ 7 Abs. 6 SH-GG](https://ris.bka.gv.at/eli/bgbl/i/2019/41/P7/NOR40269822): Wiedereinsteiger-Freibetrag
  „bis zu 35 %“ des Nettoeinkommens für höchstens zwölf Monate. Die Armutsfalle-Seite nannte bisher
  fälschlich „§ 8“.

**Stand nach Abgleich:**

| Ort | vorher | jetzt |
|---|---|---|
| `benefits.js` `calculateSozialhilfe` | FB seit dd8119e nicht angerechnet (✓), Kommentar „§ 7“ | unverändert nicht angerechnet; Kommentar mit § 10 Abs. 6 WMG / § 7 Abs. 4 SH-GG; Steuergutschriften (FB+, AVAB) fließen ebenfalls nicht ins anrechenbare Einkommen |
| `berechnungen.html` Formel | „Nettoeinkommen − Freibetrag **+ Familienbeihilfe**“ | Erwerbsnetto − Freibetrag; FB/KAB/FB+/AVAB ausdrücklich nicht angerechnet, Quellen verlinkt |
| `berechnungen.html` Beispiel | 800 + 455 (FB) = 1.255 anrechenbar → 606,86 € | 1.894,03 + Mietbeihilfe 326,49 − 800 = **1.420,52 €**, FB 455 € zusätzlich (= Code, getestet) |
| `armutsfalle.html` Formel | „Mindeststandard − Netto − Familienbeihilfe“, 1.209 − 823 = 386 € | Mindeststandard + Mietbeihilfe − Netto; Beispiel 1.229,89 − 846,30 = **383,59 €** (= Code, getestet) |
| `armutsfalle.html` „nicht angerechnet“ | u. a. Kindermehrbetrag, Sonderzahlungen | an § 10 Abs. 6 WMG angeglichen (FB, KAB, FB+, AVAB/AEAB, Pflegegeld); Sonderzahlungen als Länderoption erklärt; Kindermehrbetrag entfernt (nicht ausdrücklich ausgenommen) |

Vereinfachung, die bleibt: Der Kindermehrbetrag wird im Modell nicht als Einkommen angerechnet, obwohl er
in § 10 Abs. 6 WMG nicht ausdrücklich genannt ist (betrifft nur Haushalte mit Erwerbseinkommen und sehr
niedriger Steuer).

## 3. Logikänderungen in diesem Release

1. **Mindestsicherung, Wohnbedarf:** Bisher Mindeststandard + min(Miete, 30 %). Der Wiener Mindeststandard
   **enthält aber schon 25 % für das Wohnen**, deshalb wurde Wohnen doppelt gezählt. Jetzt gilt § 9 Abs. 3 WMG:
   Mietbeihilfe = min(Restmiete, Mietbeihilfenobergrenze) − Grundbeträge Wohnen. Beispiel alleinerziehend mit
   2 Kindern und 800 € Miete: altes Modell +568,21 € (30 % der Standards 2026), jetzt +326,49 €. Bei 200 € Miete gibt es jetzt keinen Zuschlag mehr
   (vorher +200 €).
2. **Wien: Wohnbeihilfe vs. Mindestsicherung:** Laut [Stadt Wien](https://www.wien.gv.at/amtswege/wohnbeihilfe-antrag)
   gibt es keine Wohnbeihilfe bei Bezug von Mindestsicherung und nur ab dem Mindesteinkommen. Beides ist umgesetzt;
   wenn rechnerisch beides möglich wäre, wird die günstigere Leistung angesetzt.
3. **Familienbonus Plus** mindert nur die laufende Lohnsteuer nach VAB (nicht die 6 % auf das 13./14. Gehalt).
4. **Kindermehrbetrag** nach § 33 Abs. 7 EStG: 700 € je Kind **minus Tarifsteuer**, nur bei Anspruch auf
   AVAB/AEAB und mit Erwerbseinkommen. Vorher: ungenutzter Familienbonus, max. 700 € je Kind, auch ohne
   Einkommen und ohne AVAB. Damit war der Wert zu hoch, z. B. bei 0 € Brutto 1.400 € statt 0 €.
   Nicht modelliert: die Variante „Partner:in hat ebenfalls geringes Einkommen“ (§ 33 Abs. 7 lit. b).
5. **Lohnsteuer/SV:** siehe [AK-Vergleich-2026.md](AK-Vergleich-2026.md). Alle AK-Fälle stimmen jetzt auf den Cent.

### Referenzfälle (App, Rechenstand 2026, Wien)

| Fall | Netto lfd. | Familienbeihilfe | Kindermehrbetrag/Mt. | Steuergutschr./Mt. | Mindestsicherung | Wohnbeihilfe | Was bleibt |
|---|---:|---:|---:|---:|---:|---:|---:|
| Single, 1.000 € brutto, Miete 700 €, 50 m² | 846,30 | 0,00 | 0,00 | 0,00 | 743,90 | 0,00 | 890,20 |
| Single, 2.500 € brutto, Miete 800 €, 50 m² | 1.899,58 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 1.099,58 |
| Alleinerz., 2 Kinder (4, 7), 1.500 € brutto, Miete 800 €, 70 m² | 1.269,45 | 455,00 | 90,63 | 69,00 | 951,07 | 0,00 | 2.035,15 |
| Alleinerz., 2 Kinder (4, 7), 0 € brutto, Miete 800 € | 0,00 | 455,00 | 0,00 | 69,00 | 2.220,52 | 0,00 | 1.944,52 |
| Paar, 3.000 € + 0 €, 1 Kind (2), Miete 900 €, 75 m² | 2.168,83 | 209,30 | 0,00 | 217,67 | 271,60 | 0,00 | 1.967,40 |

## 4. Offene Punkte D und E (Wohnbeihilfe-Verfahren)

**Fundstellen:** Commit `b274137` („D und E (Wohnbeihilfe-Verfahren) folgen separat“) und
`archive/Benefits-Verifikation-2025.md` Abschnitt 0 und 4:

- **D**: Wohnbeihilfe Wien rechnet pauschal 25 % zumutbaren Wohnungsaufwand statt der Zumutbarkeitstabelle.
- **E**: Wohnbeihilfe der übrigen Länder nutzt eine „frei modellierte“ Degressionsformel
  (`incomeRatio > 0,5 → × (1 − (ratio − 0,5) × 0,8)`) mit Richtwerten.

**Suche:** `git log --all -p`, alle Markdown-Dateien, Code-Kommentare. Es gibt **keine konkrete Spezifikation**:
keine Zumutbarkeitstabelle (Wien), keine Formeln oder Parameter je Land, keine Entscheidung zur gewünschten
Genauigkeit. Das 2025-Dokument nennt die Punkte nur als „separat zu besprechen“.

**Entscheidung:** Kein Verfahren erfunden; D und E bleiben **offen**. Umgesetzt wurden nur belegte
Rahmenregeln (Wien: Mindesteinkommen und Ausschluss neben Mindestsicherung, siehe 3.2) und belegte Parameter
(Wien 8,67 €/m², Salzburg- und Burgenland-Sätze, Steiermark-Höchstbeträge). Für die Umsetzung von D/E wird
benötigt: (D) die aktuelle Zumutbarkeitstabelle nach Wiener Wohnbauförderungsgesetz/DVO samt Höchsteinkommen
und Nutzflächen; (E) je Land die Berechnungsvorschrift (Gesetz/Richtlinie/Verordnung) und die gewünschte
Abbildungstiefe. Für die Steiermark liegt die DVO vor (gewichtetes Einkommen, Ober-/Untergrenze); das
Einschleifverfahren zwischen den Grenzen ergibt sich aber aus dem StWUG und wurde nicht nachgebaut.

## 5. Weitere offene Punkte / bekannte Vereinfachungen

- Sozialhilfe außerhalb Wiens: Landesrichtsätze und Wohnkostenregeln weichen ab; die App nutzt Wien-Werte.
- Mindestsicherung: Partner:innen ohne Anspruch (§ 10 Abs. 1 WMG), Vermögen, Unterhalt und
  Altersstufen 18–25 sind nicht modelliert; Kinder ≥ 18 werden wie minderjährige Kinder behandelt.
- Wohnkosten: Das Eingabefeld ist „Hauptmietzins ohne Betriebskosten“; Mietbeihilfe und Wohnbeihilfe
  stellen real teils auf Bruttomiete bzw. Wohnungsaufwand ab. Bei „Eigentum (mit Kredit)“ wird der
  Betrag wie Miete behandelt (unverändert gegenüber vorher).
- AVAB-Partnergrenze: Partner-„Einkünfte“ werden als Monatsbrutto × 12 angenähert (unverändert).
- Burgenland: laut Land keine Wohnbeihilfe bei Anspruch auf Sozialunterstützung; nicht modelliert
  (die Exklusivität ist nur für Wien umgesetzt).
- Kinderbetreuungskosten außer Wien: Schätzwerte, nicht verifiziert.
