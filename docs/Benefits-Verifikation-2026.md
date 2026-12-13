# Verifikation 2026: Rechenwerte, Quellen, Sozialleistungen (`benefits.js`, `calculator.js`)

**Datum:** 2026-11-29, Länderwerte 2026-12-02 · **Rechenstand:** 2026 · **Vorgänger:** [`archive/Benefits-Verifikation-2025.md`](archive/Benefits-Verifikation-2025.md)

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

Status: verifiziert (Primärquelle LGBl.). Seit 2026-12-02 gelten die Wiener Werte nur noch für Wien; die
übrigen Länder rechnen mit eigenen, belegten Landeswerten (siehe [Laenderwerte-2026.md](Laenderwerte-2026.md)).

### Wohnbeihilfe, Kinderbetreuung, Sozialhilfe der Länder

Seit 2026-12-02 in [Laenderwerte-2026.md](Laenderwerte-2026.md) dokumentiert (je Land und Kategorie: belegt
mit Quelle und Stand oder als ungeprüft gekennzeichnet; `laenderStatus` in der JSON, Test `test/laender.test.mjs`).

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

Stand 2026-12-02 (nach Umstellung der Wiener Wohnbeihilfe auf das WrWbG-Verfahren, Punkt D): Beim Paar-Fall ist
jetzt die Wohnbeihilfe (395,21 €) günstiger als die Mindestsicherung (271,60 €), daher wird sie angesetzt.


| Fall | Netto lfd. | Familienbeihilfe | Kindermehrbetrag/Mt. | Steuergutschr./Mt. | Mindestsicherung | Wohnbeihilfe | Was bleibt |
|---|---:|---:|---:|---:|---:|---:|---:|
| Single, 1.000 € brutto, Miete 700 €, 50 m² | 846,30 | 0,00 | 0,00 | 0,00 | 743,90 | 0,00 | 890,20 |
| Single, 2.500 € brutto, Miete 800 €, 50 m² | 1.899,58 | 0,00 | 0,00 | 0,00 | 0,00 | 0,00 | 1.099,58 |
| Alleinerz., 2 Kinder (4, 7), 1.500 € brutto, Miete 800 €, 70 m² | 1.269,45 | 455,00 | 90,63 | 69,00 | 951,07 | 0,00 | 2.035,15 |
| Alleinerz., 2 Kinder (4, 7), 0 € brutto, Miete 800 € | 0,00 | 455,00 | 0,00 | 69,00 | 2.220,52 | 0,00 | 1.944,52 |
| Paar, 3.000 € + 0 €, 1 Kind (2), Miete 900 €, 75 m² | 2.168,83 | 209,30 | 0,00 | 217,67 | 0,00 | 395,21 | 2.091,01 |

## Optionale Eingaben (Stand 13.12.2026)

Drei freiwillige Felder: **Gemeinde** (nur Salzburg und Tirol), **davon Betriebs- und Heizkosten**, **geförderte Wohnung** mit **Finanzierungsbeitrag/Annuität**. Leere Felder ändern kein Ergebnis (Test `test/felder.test.mjs` gegen einen Snapshot von 3.240 Fällen aus dem Stand d886df9; einzige Ausnahme ist die Zahlenkorrektur 277/52 im Tiroler Warntext, Review H5, ohne Rechenänderung). Ungültige Eingaben (Annuität ohne „gefördert“, negative oder zu hohe Betriebskosten, unbekannte Gemeinde) rechnen wie leere Felder. Nutzt ein Land ein Feld nicht, zeigt das Formular darunter „In … wird dieses Feld nicht berücksichtigt“ (Betriebskosten: Wien, Niederösterreich, Oberösterreich, Steiermark; geförderte Wohnung: Wien, Oberösterreich, Steiermark, Vorarlberg, Kärnten, Burgenland mit Hinweis im Ergebnis).

| Land | Gemeinde | Betriebs-/Heizkosten | geförderte Wohnung + Annuität | Quelle |
|---|---|---|---|---|
| Salzburg | Hauptmietzins-Grenze 12,57 €/m² (Stadt Salzburg, 7 Stadtgemeinden, 7 Umlandgemeinden: Bergheim, Hallwang, Koppl, Elsbethen, Anif, Grödig, Wals-Siezenheim) bzw. 11,17 €/m² | Hauptmietzins netto = (Miete − BK/HK) ÷ 1,10 (Annahme 10 % USt; „Hauptmietzins (Nettomiete)“, USt nicht förderfähig); über der Grenze keine erweiterte Wohnbeihilfe | Wohnbeihilfe § 31 Abs. 1 Z 1, § 32 Abs. 2 S.WFG 2025: Finanzierungsbeitrag/Annuität + EVB + Rücklage (ohne BK, HK und USt) statt Hauptmietzins, keine Grenze | § 24 Abs. 2 S.WFV 2025; §§ 32, 33 S.WFG 2025 (RIS) |
| Tirol | Satz je m² laut Beihilfenrechner des Landes (277 Gemeinden, 2,00–6,00 €) | Aufwand = Miete − BK/HK (Punkt 2 Richtlinie MUAB) | Wohnbeihilfe Punkt 7 WBF-Richtlinie 2026: Annuität × min(1, (50 + 20 × (P − 1)) / Fläche) − zumutbar; Beihilfenrechner-Abgleich (auch Familienabschlag 6 %); ohne Annuität Mietzinsbeihilfe mit Hinweis; 4-€-Deckel (vor 1.10.1996), Zinsobergrenze, Eigenheim, Staatsbürgerschaft/Wohnsitz nicht nachgebaut | tirol.gv.at Richtlinien; portal.tirol.gv.at/FitWeb/beihilfenrechner.show |
| Vorarlberg | – | Miete ohne BK aus der Eingabe, dann + 2,80 €/m² (§ 7 Abs. 3) | – | Wohnbeihilferichtlinie 2026 |
| Kärnten | – | Hauptmietzins/Betriebskosten getrennt (§ 3 K-WBHG: BK nach § 21 MRG + Heizkosten) | – | K-WBHG, Wohnbeihilfeverordnung 2026 |
| Burgenland | – | BK aus der Eingabe statt 1,908 €/m² (USt-Annahme bleibt) | nur Hinweis (Finanzierungsanteil Beilage A nicht nachgebaut) | Wohnbeihilferichtlinie 2026 |

Status je Land unverändert (teilweise): Behinderung und Vermögen bleiben bewusst außerhalb des Formulars; die übrigen offenen Punkte stehen im Label.

## 4. Offene Punkte D und E (Wohnbeihilfe-Verfahren)

**Fundstellen:** Commit `b274137` („D und E (Wohnbeihilfe-Verfahren) folgen separat“) und
`archive/Benefits-Verifikation-2025.md` Abschnitt 0 und 4:

- **D**: Wohnbeihilfe Wien rechnet pauschal 25 % zumutbaren Wohnungsaufwand statt der Zumutbarkeitstabelle.
- **E**: Wohnbeihilfe der übrigen Länder nutzt eine „frei modellierte“ Degressionsformel
  (`incomeRatio > 0,5 → × (1 − (ratio − 0,5) × 0,8)`) mit Richtwerten.

**Suche:** `git log --all -p`, alle Markdown-Dateien, Code-Kommentare. Es gibt **keine konkrete Spezifikation**:
keine Zumutbarkeitstabelle (Wien), keine Formeln oder Parameter je Land, keine Entscheidung zur gewünschten
Genauigkeit. Das 2025-Dokument nennt die Punkte nur als „separat zu besprechen“.

**Entscheidung (2026-11-29):** Kein Verfahren erfunden; D und E blieben zunächst offen.

**Einordnung und Umsetzung (2026-12-02):**

- **D – erledigt.** Das Verfahren steht vollständig im Wiener Wohnbeihilfegesetz
  ([WrWbG, RIS LrW 20000697](https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrW&Gesetzesnummer=20000697),
  LGBl. für Wien Nr. 65/2025): Mindest-/Höchsthaushaltseinkommen (§ 4), angemessene Nutzfläche 60/+15/+10 m²
  (§ 6 Abs. 1), Höchstsatz je m² = Richtwert + 2 € BK, valorisiert (§ 6 Abs. 4), Nullzumutbarkeitsgrenze
  75/37,5/27 % des Mindeststandards und Zumutbarkeitsstufen 22,5 % zu 50/70/90/100 % (§ 7 Abs. 7), Höhe § 8.
  Umgesetzt in `calculateWohnbeihilfeVienna`, Parameter in `wohnbeihilfe.vienna`. Höchstsatz ab 1.4.2026:
  6,74 € (Richtwert, [Statistik Austria](https://www.statistik.at/fileadmin/pages/2114/VOe_Richtwerte_Kategoriemieten_20260401.pdf))
  + 2,02 € = **8,76 €/m²** (abgeleitet; wien.gv.at nennt noch 8,67 € für Jänner–März). Die bisherigen
  Höchsteinkommen 1.693,60 … 2.750 € (nicht belegt) sind entfernt; das Höchsteinkommen ergibt sich aus § 4 Abs. 4.
- **E – Steiermark und Oberösterreich erledigt, übrige Länder eingeordnet.** Steiermark: StWUG § 4 + StWUG-DVO §§ 1–6 vollständig
  nachgebaut (Jahresnetto/12, FB zählt, Kinderfreibeträge, Gewichtung, lineare Einschleifung zwischen
  1.308,39 € und 1.680,00 €, Höchstbeträge 1–8 Personen, keine Wohnunterstützung neben Sozialunterstützung).
  Oberösterreich (seit 2026-12-07): Oö. WBH-VO 2012 idF LGBl. 79/2025 + Oö. WFG 1993 §§ 23–25 nachgebaut
  (`calculateWohnbeihilfeOOE`): Einkommen = Jahresnetto/12, Gewichtungsfaktoren 2,44/3,84/+0,8 × 580 € + 100 €
  Teuerungsfreibetrag, 45 m² + 15 m² je weitere Person, 3,70 €/m², Höchstbetrag 300 €, ab 7 €; Einkommensobergrenzen
  1.674,70 / 2.542,20 / 3.061,70 / 3.581,20 / 4.100,70 € stimmen mit der Tabelle des Landes überein. Vereinfachungen
  siehe `wohnbeihilfe.upperAustria._note` (Bruttomiete statt Hauptmietzins, kein Pensionsbonus/Behinderten-Zuschlag).
  NÖ (seit 2026-12-13, Status „teilweise“): Wohnzuschuss „Modell 2009“ (§ 48 NÖ Wohnungsförderungsrichtlinien 2019) für geförderte Wohnungen nachgebaut
  (`calculateWohnbeihilfeNoe`, nur mit den optionalen Angaben „geförderte Wohnung“ + Annuität; mit dem Wohnzuschuss-Rechner 2009 des Landes an 248 Fällen
  auf den Euro abgeglichen); Wohnbeihilfe § 46 (Förderung vor 1993) und Wohnzuschuss § 47 (Nutzungsvertrag bis 30.6.2009) nicht nachgebaut, Details in
  `wohnbeihilfe.lowerAustria._note` und Laenderwerte-2026.md. Salzburg (seit 2026-12-07, Status „teilweise“): S.WFG 2025 / S.WFV 2025 mit Anlage A nachgebaut
  (`calculateWohnbeihilfeSalzburg`). Tirol (seit 2026-12-07, Status „teilweise“): Mietzinsbeihilfe nach der Richtlinie
  Mietzins- und Annuitätenbeihilfe (Ausgabe 1.1.2025) nachgebaut (`calculateWohnbeihilfeTirol`, mit dem Beihilfenrechner des Landes
  auf den Euro abgeglichen); Satz je Gemeinde (2–6 €/m²), Bruttomiete und Behinderung ungeprüft, die Wohnbeihilfe für geförderte Wohnungen
  (Punkt 7) seit 13.12.2026 mit der optionalen Annuität nachgebaut (Familienabschlag 6 % am Landesrechner bestätigt; 4-€-Deckel vor 1.10.1996,
  Zinsobergrenze Euribor + 5,25 Prozentpunkte, Eigenheim, Staatsbürgerschaft und 5 Jahre Wohnsitz nicht nachgebaut), Details in `wohnbeihilfe.tyrol._note`. Vorarlberg (seit 2026-12-07, Status „teilweise“): Wohnbeihilferichtlinie 2026
  nachgebaut (`calculateWohnbeihilfeVorarlberg`, mit dem Wohnbeihilfe-Rechner 2026 des Landes an 434 Fällen abgeglichen: 369 von 378 vergleichbaren
  Fällen auf den Cent gleich, 9 Abweichungen wegen der 35-%-Grenze im Landesrechner); Betriebskosten (Pauschale 2,80 €/m²), Behinderung, Vermögen und
  Beschäftigungserfordernis ungeprüft, Details in `wohnbeihilfe.vorarlberg._note`. Kärnten (seit 2026-12-07, Status „teilweise“): Kärntner Wohnbeihilfegesetz (K-WBHG § 6, § 7) mit der Wohnbeihilfeverordnung 2026 (LGBl. Nr. 72/2025) nachgebaut (`calculateWohnbeihilfeKaernten`, Wohnbeihilfe und Betriebskostenunterstützung; förderrelevant je Bestandteil, Gegenprobe fünf Rechenbeispiele der Informationsbroschüre BW18 / Flyer BW491, Stand Juli 2026: 294,65 / 254,09 statt 254,10 / 480,68 / 126,00 / 51,99 €); Bruttomiete als Pauschalmiete (Hauptmietzins 61,54 %), Heizkosten, Kinderabsetzbetrag, Behinderung, Staatsbürgerschaft und AMS-/Pensionseinkommen ungeprüft, Details in `wohnbeihilfe.carinthia._note`. Burgenland (seit 2026-12-07, Status „teilweise“): Bgld. WFG 2018 § 18 und Richtlinie für die Gewährung von Wohnbeihilfen (ab 1.1.2026, Anlage 1, Richtwert 6,15 €/m², Deckel 5 €/m² und 250 €)
  nachgebaut (`calculateWohnbeihilfeBurgenland`; große Wohnungen: anrechenbar = min(Hauptmietzins je m², Richtwert) × anrechenbare Fläche); das Land veröffentlicht weder Rechner noch Rechenbeispiele, Gegenprobe nur durch eine unabhängige Nachrechnung (Python, Tabelle direkt aus dem PDF-Text) und von Hand
  gerechnete Tests; Hauptmietzins aus der Bruttomiete (Betriebskosten 1,908 €/m², 10 % USt; Kleinunternehmer oft ohne USt), Genossenschaftswohnungen (WGG, oft nur EVB), Einkommen laut Transparenzdatenbank, Behinderung und Staatsbürgerschaft ungeprüft,
  Details in `wohnbeihilfe.burgenland._note`. Das Näherungsmodell mit **„Näherung, ungeprüft“** gilt damit für kein Land mehr (NÖ seit 2026-12-13 nachgebaut, Status „teilweise“). Bewusst nicht
  „Wiener Werte“, weil dieses Land keine Wiener Werte verwendet. Belegt und umgesetzt ist dagegen das
  Zusammenspiel Wohnbeihilfe ↔ Sozialhilfe je Land (siehe Laenderwerte-2026.md).

## 5. Weitere offene Punkte / bekannte Vereinfachungen

- Sozialhilfe außerhalb Wiens: seit 2026-12-02 mit Landeswerten; Vereinfachungen siehe Laenderwerte-2026.md.
- Mindestsicherung: Partner:innen ohne Anspruch (§ 10 Abs. 1 WMG), Vermögen, Unterhalt und
  Altersstufen 18–25 sind nicht modelliert; Kinder ≥ 18 werden wie minderjährige Kinder behandelt.
- Wohnkosten: Das Eingabefeld ist seit 2026-12-02 die **Bruttomiete** (Hauptmietzins inkl. Betriebskosten,
  ohne Strom/Heizung), weil Wohnbeihilfe und Sozialhilfe auf den Wohnungsaufwand abstellen. Bei „Eigentum
  (mit Kredit)“ wird der Betrag wie Miete behandelt (unverändert gegenüber vorher).
- AVAB-Partnergrenze: Partner-„Einkünfte“ werden als Monatsbrutto × 12 angenähert (unverändert).
- Wohnbeihilfe Niederösterreich: Wohnzuschuss Modell 2009 nachgebaut (Status „teilweise“, Punkt E); Wohnbeihilfe § 46 / Wohnzuschuss § 47, Vorjahreseinkommen, Mindesteinkommen, Betriebskostenpauschale 1,00 € (die 1,50 € im Richtlinientext stammen von der befristeten 18. Änderung, Schlussbestimmung (24), 3/2024–2/2025) und Deckel 4,00 €/m² sind offen, siehe Laenderwerte-2026.md.
- Kinderbetreuung: landesweite Regeln belegt, Gemeinde-/Trägerbeiträge und Essen Schätzwerte (ungeprüft).
- Tirol: Freibetrag 35 % nach TMSG § 15 Abs. 3 lit. a auch dauerhaft für erwerbstätige Alleinerziehende mit Kind bis zum Ende des Pflichtschulalters; im Modell nur mit Wiedereinsteiger-Haken (konservativ).
