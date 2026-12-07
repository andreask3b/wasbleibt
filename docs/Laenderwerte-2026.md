# Länderwerte 2026: Belegstand je Bundesland

**Stand:** 2026-12-02; Wohnbeihilfe Oberösterreich, Salzburg, Tirol, Vorarlberg und Kärnten 2026-12-07 · Daten: `js/data/benefits-data.json` (`laenderStatus`, `sozialhilfeLaender`,
`wohnbeihilfe`, `childcareCosts`) · Tests: `test/laender.test.mjs`

Regeln: Nur amtliche Quellen (RIS, Landes-/Stadtseiten, Statistik Austria für den Richtwert). **belegt** = alle
verwendeten Werte an der Quelle geprüft. **teilweise** = landesweite Regel belegt, Rest im Label als ungeprüft
ausgewiesen. **ungeprüft** = Näherung/Schätzwert. Ein Land ohne eigene Sozialhilfe-Konfiguration würde mit Wiener
Werten rechnen und als **„Wiener Werte, ungeprüft“** ausgewiesen (Test erzwingt das); derzeit betrifft das kein Land.
Der Hinweis steht im Rechner unter dem Ergebnis (`#landNote`) und auf `berechnungen.html#laender`.
Alle unten genannten URLs lieferten am 2026-12-02 bzw. (Wohnbeihilfe Oberösterreich, Salzburg, Tirol, Vorarlberg, Kärnten) 2026-12-07 HTTP 200.

## Übersicht

| Land | Sozialhilfe | Wohnbeihilfe | Kinderbetreuung |
|---|---|---|---|
| Wien | belegt: belegt (WMG-VO 2026) | belegt: belegt (WrWbG) | belegt: belegt (städtische Kindergärten) |
| Steiermark | belegt: Sozialunterstützung belegt (StSUG-DVO 2026) | belegt: Wohnunterstützung belegt (StWUG-DVO) | teilweise: Sozialstaffel 2026/27 belegt, Essen: Schätzwert, ungeprüft |
| Niederösterreich | belegt: belegt | ungeprüft: Näherung, ungeprüft | teilweise: Vormittag beitragsfrei (belegt), Nachmittag und Essen: Schätzwert, ungeprüft |
| Oberösterreich | belegt: belegt | belegt: belegt (Oö. Wohnbeihilfen-VO 2012) | teilweise: bis 13 Uhr beitragsfrei (belegt), Nachmittag und Essen: Schätzwert, ungeprüft |
| Salzburg | belegt: belegt (regionale Wohnkosten-Obergrenze nicht berücksichtigt) | teilweise: Verfahren belegt (S.WFG/S.WFV 2025); Miete = Bruttomiete, Hauptmietzins-Grenze und Gemeinde ungeprüft | teilweise: ab 3 Jahren 20 h beitragsfrei (belegt), darüber und Essen: Schätzwert, ungeprüft |
| Tirol | belegt: belegt (bezirksweise Wohnkosten-Höchstbeträge nicht berücksichtigt) | teilweise: Mietzinsbeihilfe (Richtlinie Ausgabe 1.1.2025) belegt; Satz je Gemeinde, Bruttomiete und Behinderung ungeprüft; Wohnbeihilfe für geförderte Wohnungen nicht erfasst | teilweise: 4- und 5-Jährige halbtags beitragsfrei (belegt), sonst Schätzwert, ungeprüft |
| Vorarlberg | belegt: belegt | teilweise: Wohnbeihilferichtlinie 2026 belegt (Rechner des Landes als Gegenprobe); Betriebskosten (Pauschale 2,80 €/m²), Behinderung, Vermögen und Teilzeit-Ausnahmen ungeprüft | teilweise: 5-Jährige bis 25 h beitragsfrei (belegt), sonst Schätzwert innerhalb der Landestariftabelle, ungeprüft |
| Kärnten | belegt: belegt | teilweise: K-WBHG und Wohnbeihilfeverordnung 2026 belegt (Gegenprobe Informationsbroschüre BW18 und Flyer BW491); Hauptmietzins-Anteil (61,54 %), Heizkosten, Kinderabsetzbetrag, Behinderung, Staatsbürgerschaft und AMS-/Pensionseinkommen ungeprüft | teilweise: Betreuung beitragsfrei (belegt, Übergang bis Ende 2026), Essen: Schätzwert, ungeprüft |
| Burgenland | belegt: belegt | ungeprüft: Näherung, ungeprüft | teilweise: Betreuung beitragsfrei (belegt), Essen: Schätzwert, ungeprüft |

## Details und Quellen je Land

### Wien

- **Sozialhilfe** (belegt): belegt (WMG-VO 2026)
  - <https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_WI_20251219_72/LGBLA_WI_20251219_72.pdf>
- **Wohnbeihilfe** (belegt): belegt (WrWbG)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrW&Gesetzesnummer=20000697>
  - <https://www.wien.gv.at/amtswege/wohnbeihilfe-antrag>
  - <https://www.statistik.at/fileadmin/pages/2114/VOe_Richtwerte_Kategoriemieten_20260401.pdf>
- **Kinderbetreuung** (belegt): belegt (städtische Kindergärten)
  - <https://www.wien.gv.at/bildung/kindergarten-staedtisch-kosten-oeffnungszeiten>

  Sozialhilfe: Wiener Mindestsicherung, WMG-VO 2026 (LGBl. für Wien Nr. 72/2025). Die Mindeststandards ENTHALTEN einen Grundbetrag zur Deckung des Wohnbedarfs (25 %). Darüber hinaus gibt es Mietbeihilfe nach § 9 Abs. 3 WMG bis zur Mietbeihilfenobergrenze (die den Grundbetrag beinhaltet). Gilt nur für Wien; die übrigen Länder stehen in sozialhilfeLaender.

  Wohnbeihilfe: Wiener Wohnbeihilfegesetz (WrWbG, LGBl. für Wien Nr. 65/2025): Mindest- und Höchsthaushaltseinkommen (§ 4), angemessene Nutzfläche (§ 6 Abs. 1), Höchstsatz je m² (§ 6 Abs. 4), Nullzumutbarkeitsgrenze und Zumutbarkeitsstufen (§ 7 Abs. 7), Höhe (§ 8). Keine Wohnbeihilfe bei Bezug von Mindestsicherung (§ 3 Abs. 5). Mindeststandard = § 8 Abs. 2 Z 1 WMG (WMG-VO 2026). Nicht modelliert: Erhöhung auf 90 % bei Menschen mit Behinderung, Altverträge > 20 Jahre, fiktiver Unterhalt.

  Kinderbetreuung: Städtische Kindergärten beitragsfrei; Essen ab September 2026: 99,49 €/Monat (Befreiung über MA 11 möglich).

### Steiermark

- **Sozialhilfe** (belegt): Sozialunterstützung belegt (StSUG-DVO 2026)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001661>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001656>
  - <https://www.soziales.steiermark.at/cms/beitrag/12706097/61183307/>
- **Wohnbeihilfe** (belegt): Wohnunterstützung belegt (StWUG-DVO)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001326>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001325>
- **Kinderbetreuung** (teilweise): Sozialstaffel 2026/27 belegt, Essen: Schätzwert, ungeprüft
  - <https://www.verwaltung.steiermark.at/cms/beitrag/11684917/153162395/>
  - <https://www.verwaltung.steiermark.at/cms/dokumente/11684917_153162395/40e640ad/Sozialstaffel%20Erhalter_inst.KBE%202026_27.pdf>
  - <https://www.verwaltung.steiermark.at/cms/dokumente/11684917_153162395/a95c3c6d/sozialstaffel%20Erhalter%20U3_inst.KBE%202026_27.pdf>

  Sozialhilfe: Höchstsatz 1.168,40 € ab 1.2.2026 (StSUG-DVO § 3 idF LGBl. Nr. 11/2026; 95 % des Netto-Ausgleichszulagenrichtsatzes, StSUG § 8 Abs. 2). Prozentsätze StSUG § 8 Abs. 3; Wohnanteil 40 % (§ 8 Abs. 5) plus Wohnkostenpauschale bis 15 % (§ 8 Abs. 6), höchstens die tatsächlichen Wohnkosten (§ 8 Abs. 7). Einkommen: Jahresnetto inkl. Sonderzahlungen / 12 (DVO § 2 Abs. 1). Wiedereinsteiger-Freibetrag 35 %, höchstens 20 % des Höchstsatzes (StSUG § 7 Abs. 4). Keine Wohnunterstützung neben Sozialunterstützung (StWUG § 2 Abs. 8). Jänner 2026 galt noch der Wert idF LGBl. Nr. 94/2025 (nicht modelliert).

  Wohnbeihilfe: StWUG § 4 (Gewichtung, Begrenzung mit Wohnungskosten) und StWUG-DVO (Fassung 2.12.2026): Einkommen § 1/§ 2 (Jahresnetto inkl. Sonderzahlungen / 12, Steuer vor Absetzbeträgen, Familienbeihilfe zählt, Freibeträge 130/175/220 € je minderjährigem Kind), Obergrenze 1.680,00 €/Untergrenze 1.308,39 € (§ 4, ab 1.1.2026), Höchstbeträge § 5, Formel § 6. Keine Förderung bei Anspruch auf Sozialunterstützung (StWUG § 2 Abs. 8) und bis 10 € (StWUG § 5 Abs. 2). Die Höchstbeträge im StWUG § 4 Abs. 6 (188,25 € …) sind älter; maßgeblich ist DVO § 5 (seit 1.1.2025). Nicht modelliert: erhöhte Familienbeihilfe/Behinderung (Gewicht 0,8), Vermögen.

  Kinderbetreuung: Sozial gestaffelte Elternbeiträge des Landes Steiermark, Kinderbetreuungsjahr 2026/27 (14.9.2026–12.9.2027), gelten, wenn der Träger die Sozialstaffel anwendet. Stufe nach monatlichem Familiennetto ohne 13./14. Bezug und ohne Familienbeihilfe/KAB; Rückstufung um eine Stufe je weiterem Kind mit Familienbeihilfe. Halbtags = Tabelle 5–6 h, ganztags = Tabelle 9–10 h; verpflichtendes Kindergartenjahr (Alter 5) bis 6 h täglich beitragsfrei. Essensbeitrag: Schätzwert, 2026 nicht verifiziert (Sache des Trägers).

### Niederösterreich

- **Sozialhilfe** (belegt): belegt
  - <https://www.noe.gv.at/noe/Sozialhilfe/Richtsaetze_Sozialhilfe.html>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrNO&Gesetzesnummer=20001239>
- **Wohnbeihilfe** (ungeprüft): Näherung, ungeprüft
  - <https://www.noe.gv.at/noe/wohnen-leben/foerd_wohnzuschuss_wohnbeihilfe.html>
- **Kinderbetreuung** (teilweise): Vormittag beitragsfrei (belegt), Nachmittag und Essen: Schätzwert, ungeprüft
  - <https://www.noe.gv.at/noe/Kindergaerten-Schulen/Elternfragen_zum_Thema_Kindergarten.html>
  - <https://www.noe.gv.at/noe/Kinderbetreuung/Noe_Kinderbetreuungsbeitrag.html>

  Sozialhilfe: Richtsätze 2026 laut Land NÖ; NÖ SAG § 14: Wohnanteil 40 % (bei Eigentum 20 %), Kürzung bei geringerem Wohnaufwand oder bedarfsdeckender Wohnbeihilfe/Wohnzuschuss (§ 14 Abs. 2). Freibetrag 35 % des Erwerbsnettos nach Sozialhilfebezug (NÖ SAG § 15a).

  Wohnbeihilfe: Keine pauschalen Einkommensgrenzen, individuelle Berechnung. Richtwerte für das Näherungsmodell (Befund E: Landesverfahren nicht nachgebaut, Näherung ungeprüft); unverändert aus Rechenstand 2025.

  Kinderbetreuung: NÖ: Landeskindergarten (ab 2 Jahren) Mo–Fr 7–13 Uhr kostenlos; unter 3 Jahren in Tagesbetreuungseinrichtungen über den NÖ Kinderbetreuungsbeitrag ebenfalls vormittags beitragsfrei (vor 7/nach 13 Uhr: 55,58–200,11 €/Monat ab März 2026, Förderrichtlinie). Kindergarten-Nachmittag und Mittagessen legt die Gemeinde fest – Ganztags- und Essensbetrag sind Schätzwerte, ungeprüft.

### Oberösterreich

- **Sozialhilfe** (belegt): belegt
  - <https://www.land-oberoesterreich.gv.at/23004.htm>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrOO&Gesetzesnummer=20001049>
- **Wohnbeihilfe** (belegt): belegt (Oö. Wohnbeihilfen-VO 2012)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrOO&Gesetzesnummer=20000661>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrOO&Gesetzesnummer=10000366>
  - <https://www.land-oberoesterreich.gv.at/wohnbeihilfe.htm>
- **Kinderbetreuung** (teilweise): bis 13 Uhr beitragsfrei (belegt), Nachmittag und Essen: Schätzwert, ungeprüft
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrOO&Gesetzesnummer=20000460>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrOO&Gesetzesnummer=20001301>

  Sozialhilfe: Richtsätze 2026 laut Land OÖ (Oö. SOHAG § 7). Ohne oder mit geringeren Wohnkosten Kürzung um bis zu 25 % (§ 7 Abs. 9). Wohnbeihilfe zählt als Leistung Dritter (§ 9 Abs. 2). Freibetrag 35 %, höchstens 20 % des Netto-AZ-Richtsatzes = 245,98 € (§ 9 Abs. 4).

  Wohnbeihilfe: Oö. Wohnbeihilfen-Verordnung 2012 idF LGBl. Nr. 79/2025 (gilt für Bewilligungen mit Laufzeitbeginn 2026; RIS-Fassung 7.12.2026) und Oö. WFG 1993 §§ 2 Z 11/12, 23–25: zumutbarer Wohnungsaufwand = Haushaltseinkommen/12 − (Gewichtungsfaktoren × 580 € + 100 € Teuerungsfreibetrag) (§ 4), anrechenbar höchstens 3,70 €/m² für 45 m² + 15 m² je weitere Person bzw. die kleinere tatsächliche Fläche (§ 3 Abs. 3), Wohnbeihilfe = Differenz, höchstens 300 €, ab 7 € (§ 2). Einkommen: Jahresnetto inkl. Sonderzahlungen / 12, Familienbeihilfe und Familienbonus zählen nicht; Anspruch nur, wenn mindestens eine Person im Haushalt eigenes Einkommen über der Geringfügigkeitsgrenze hat (§ 23 Abs. 4 WFG; nicht die Haushaltssumme) und für Hauptmieter (nicht Eigentum). Auslegung: Die Geringfügigkeitsgrenze (551,10 €, § 5 Abs. 2 ASVG) ist ein Monatswert für das laufende Entgelt; verglichen wird das Jahresnetto inkl. Sonderzahlungen ÷ 12, weil § 23 Abs. 4 auf das Einkommen nach § 2 Z 11 verweist. Die Werbungskostenpauschale von 132 € im Jahr (§ 2 Z 11) wird nicht abgezogen (Einkommen etwas zu hoch, Beihilfe eher zu niedrig, konservativ). Das Land rechnet Sozialhilfe/Mindestsicherung als Einkommen für die Wohnbeihilfe an; der Rechner setzt die Wohnbeihilfe ohne diesen Betrag an. Weil die Sozialhilfe-Richtsätze unter dem gewichteten Haushaltseinkommen liegen (1 Person: 1.515,20 €), bleibt der zumutbare Aufwand in der Praxis 0, die Vereinfachung ist ohne Wirkung. Die Verordnung LGBl. Nr. 88/2026 gilt erst ab 1.1.2027 (andere Flächen 50/70/85/95 m², Faktoren 2,48/3,91) und ist bewusst NICHT übernommen. Nicht modelliert: Pensionsbonus +1 €/m² (Einpersonenhaushalt mit Eigenpension), Zuschlag +0,5 bei erheblicher Behinderung, Studierende/Schüler, Unterhaltsanrechnung, 7-/8-€/m²-Grenze für nicht geförderte Neuvermietungen (braucht Hauptmietzins ohne Betriebskosten), Wartezeit/Staatsbürgerschaft. Vereinfachung: Der Rechner setzt die eingegebene Bruttomiete als Wohnungsaufwand an (das Land rechnet Hauptmietzins ohne Betriebskosten); wegen der m²-Obergrenze wirkt sich das nur bei sehr niedriger Miete aus.

  Kinderbetreuung: Oö. KBBG § 3 Abs. 3a: Krabbelstube und Kindergarten bis 13 Uhr beitragsfrei. Nachmittag: Oö. Elternbeitragsverordnung 2024 § 5: 3 % der Berechnungsgrundlage (Familien-Bruttoeinkommen/14, minus 200 € je weiterem Kind), Basis mindestens 50 €/höchstens 128 € pro Monat, ab 2025/26 nach VPI valorisiert – die valorisierten Beträge sind nicht amtlich veröffentlicht gefunden, daher bleibt der Ganztagsbetrag ein Schätzwert, ungeprüft. Verpflegung ist nicht im Elternbeitrag enthalten (Träger) – Schätzwert, ungeprüft.

### Salzburg

- **Sozialhilfe** (belegt): belegt (regionale Wohnkosten-Obergrenze nicht berücksichtigt)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrSbg&Gesetzesnummer=20001585>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrSbg&Gesetzesnummer=20000685>
- **Wohnbeihilfe** (teilweise): Verfahren belegt (S.WFG/S.WFV 2025); Miete = Bruttomiete, Hauptmietzins-Grenze und Gemeinde ungeprüft
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrSbg&Gesetzesnummer=20001524>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrSbg&Gesetzesnummer=20001522>
  - <https://www.ris.bka.gv.at/Dokumente/Landesnormen/LSB40029026/Anlage_A.pdf>
  - <https://www.salzburg.gv.at/themen/bauen-wohnen/wohnbeihilfe>
  - <https://www.salzburg.gv.at/fileadmin/SP-Dateien/bauenwohnen_/Documents/wbf_miete.pdf>
- **Kinderbetreuung** (teilweise): ab 3 Jahren 20 h beitragsfrei (belegt), darüber und Essen: Schätzwert, ungeprüft
  - <https://www.salzburg.gv.at/fileadmin/Dateien/Soziales/Kinder-und-Jugendhilfe/Eltern_und_Kind_Tarife_2026.pdf>

  Sozialhilfe: Kundmachung der Richtsätze 2026 (LGBl. Nr. 124/2025). Sbg. SUG § 11: Wohngrundbetrag 40 % der Richtsätze, bei höheren Wohnkosten erweiterter Wohngrundbetrag bis 70 %, Kürzung bei geringerem Wohnbedarf. Die regionale Obergrenze (höchstzulässiger Wohnungsaufwand, Verordnung) ist nicht modelliert – sie kann niedriger sein. Erwerbsfreibetrag (§ 6 Abs. 4): 110,69 € bis 20 Wochenstunden, 221,38 € darüber; das Modell nimmt über 20 Stunden an.

  Wohnbeihilfe: Salzburger Wohnbauförderungsgesetz 2025 (S.WFG 2025, LGBl. Nr. 123/2024) §§ 31–33, 11, 13, 14 und Wohnbauförderungsverordnung 2025 (S.WFV 2025, LGBl. Nr. 134/2024 idF 99/2026) §§ 23–25 mit Anlage A (RIS-Fassung 7.12.2026; Zumutbarkeitstabelle Anlage A unverändert aus LGBl. 134/2024, mit der Broschüre „Wohnbauförderung Miete“ des Landes, 15. Auflage April 2026, abgeglichen). Wohnbeihilfe = maßgeblicher − zumutbarer Wohnungsaufwand (§ 32 S.WFG 2025). Zumutbar = Prozentsatz (Anlage A nach Haushaltsgröße und monatlichem Haushaltseinkommen; Abschläge je Kind 4 Prozentpunkte, Alleinerziehende 3, kinderreich (ab 3 Kindern) 1; höchstens 25 %) × Haushaltseinkommen (§ 23 S.WFV). Maßgeblicher Aufwand nur für die förderbare Wohnnutzfläche (§ 11 S.WFG: 55/65/80/90 m² + 10 m² je weitere Person; Alleinerziehende 80 m² + 10 m² je weitere Person, als Maximum mit der Flächenregel nach Personen; höchstens 150 m²); bei größerer Wohnung anteilig gekürzt (Land Salzburg, Broschüre S. 13/20). Auszahlung ab 5 € (§ 25 Abs. 2 S.WFV). Die erweiterte Wohnbeihilfe (alle nicht geförderten Mietwohnungen) braucht Hauptmietzins (ohne Betriebskosten) höchstens Richtwert 9,31 € + 35 % = 12,57 €/m² (Stadt Salzburg, Umland und größere Orte) bzw. + 20 % = 11,17 €/m² (übrige Gemeinden) (§ 24 S.WFV; Land Salzburg, Stand April 2026). AUSLEGUNGEN: (1) Der Rechner kennt weder Betriebskosten noch die Gemeinde: Die eingegebene Bruttomiete wird als Hauptmietzins angesetzt und höchstens mit 12,57 €/m² × Wohnfläche (gesetzliche Obergrenze für Anspruchsberechtigte), das Ergebnis ist daher eine Obergrenze bezogen auf die Miete („bis zu“). Begünstigungen für junge Familien (wachsende Familie/Jungfamilie: 90 m² und −1 Prozentpunkt) und bei Behinderung sind nicht berücksichtigt, dort liegt das Ergebnis eher zu niedrig. Die Hauptmietzins-Grenze selbst (12,57 bzw. 11,17 €/m²) kann nicht geprüft werden. (2) Die 25-%-Grenze (§ 23 Abs. 2 S.WFV, § 32 Abs. 3 S.WFG; Broschüre: „Maximal sind 25 % zumutbar“) wird auf den Prozentsatz nach den Abschlägen angewendet; ein negativer Prozentsatz wird 0. (3) Einkommen = Jahresnetto inkl. Sonderzahlungen ÷ 12 des Haushalts (Land: „gesamtes Netto-Haushaltseinkommen (Jahreszwölftel)“); die Werbungskostenpauschale von 132 € wird nicht abgezogen (Einkommen etwas zu hoch, Beihilfe eher zu niedrig). Familienbeihilfe zählt nicht (§ 13 Abs. 2 Z 4 S.WFG). Auslegung: Der Familienbonus Plus ist in der Lohnsteuer des Rechners nicht enthalten (annualNet vor FB); dass er nicht als Einkommen gilt, stützt sich auf § 13 Abs. 2 Z 5 („Kinderabsetz- und Kinderfreibeträge“). (4) Förderbare Fläche für Alleinerziehende: 80 m² + 10 m² je weitere Person (§ 11 Abs. 2 Z 2 S.WFG; Broschüre; Förderrechner des Landes), als Maximum mit § 11 Abs. 1, höchstens 150 m². (5) Ob das höchstzulässige Einkommen (§ 4 S.WFV) auch für die Wohnbeihilfe gilt, ist offen; wegen der 25-%-Grenze wirkt es sich nicht aus (Test). Nicht modelliert: Jungfamilie (−1 Prozentpunkt) und wachsende Familie (90 m²; beides braucht das Alter der Erwachsenen), Kinder mit Behinderung (−5) und Behindertenpass (−3), Flächenerhöhung bei Pflegegeld/Behinderung, Ausstattungskategorie A, schriftlicher Mietvertrag, Unterhalt, geförderte Mietwohnungen mit eigenem Mietentgelt, Hauptwohnsitz, Staatsbürgerschaft (§ 5 S.WFV), Wartezeit.

  Kinderbetreuung: Land Salzburg: ab 3 Jahren (Stichtag 1.9.) übernimmt das Land den Elternbeitrag für 20 Wochenstunden; unter 3 keine Beitragsfreiheit. Rahmen für Ganztagsbeiträge ohne Verpflegung ab 1.9.2026: unter 3 Jahren 85–440 €, ab 3 Jahren höchstens 360 € (Gemeinde) bzw. 440 € (privat); die konkrete Höhe legt der Träger fest – Ganztags- und Essensbetrag sind Schätzwerte, ungeprüft. Halbtags für unter 3-Jährige ungeprüft.

### Tirol

- **Sozialhilfe** (belegt): belegt (bezirksweise Wohnkosten-Höchstbeträge nicht berücksichtigt)
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrT&Gesetzesnummer=20000455>
  - <https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_TI_20251229_98/LGBLA_TI_20251229_98.html>
  - <https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_TI_20260629_45/LGBLA_TI_20260629_45.pdf>
- **Wohnbeihilfe** (teilweise): Mietzinsbeihilfe (Richtlinie Ausgabe 1.1.2025) belegt; Satz je Gemeinde, Bruttomiete und Behinderung ungeprüft; Wohnbeihilfe für geförderte Wohnungen nicht erfasst
  - <https://www.tirol.gv.at/bauen-wohnen/wohnbaufoerderung/beihilfe/mietzins-und-annuitaetenbeihilfe/>
  - <https://www.tirol.gv.at/fileadmin/themen/bauen-wohnen/wohnbaufoerderung/downloads_2019/rl-muab_01-01-2025.pdf>
  - <https://www.tirol.gv.at/fileadmin/themen/bauen-wohnen/wohnbaufoerderung/downloads_2019/wbf-richtlinie_01-01-2026.pdf>
  - <https://www.tirol.gv.at/bauen-wohnen/wohnbaufoerderung/beihilfe/wohnbeihilfe/wohnbeihilfe-information/>
  - <https://portal.tirol.gv.at/FitWeb/beihilfenrechner.show>
- **Kinderbetreuung** (teilweise): 4- und 5-Jährige halbtags beitragsfrei (belegt), sonst Schätzwert, ungeprüft
  - <https://www.tirol.gv.at/bildung/elementarbildung/foerderungen/gratis-kindergarten/>

  Sozialhilfe: TMSG idF ab 1.7.2026: Bemessungsgrundlage § 5a (100/70 %, Kinder 30/25/21/17/14/12 %), Lebensunterhalt 60 % (§ 5b), Wohnen nach tatsächlichem Aufwand plus 15-%-Pauschale, höchstens 70 % der Bemessungsgrundlage (§ 5c), Alleinstehende höchstens 825 € (LGBl. Nr. 45/2026 § 1 Abs. 2), Zuschläge Alleinerziehende 10/7,5/5/3 % (§ 5d). Ausgangsbetrag 2026: 1.229,89 € (LGBl. Nr. 98/2025); Euro-Beträge daraus abgeleitet. Die bezirksweisen Höchstbeträge (Anlage zu LGBl. Nr. 45/2026) sind nicht modelliert; der Rechner nimmt die gesetzliche Obergrenze von 70 % an (in vielen Bezirken niedriger). Mietzins-/Wohnbeihilfe mindert die Wohnleistung. Freibetrag 35 %, höchstens 35 % des Ausgangsbetrags. Der Freibetrag gilt laut TMSG § 15 Abs. 3 lit. a auch dauerhaft für erwerbstätige Alleinerziehende mit Kind bis zum Ende des Pflichtschulalters; der Rechner wendet ihn nur an, wenn der Wiedereinsteiger-Haken gesetzt ist (konservativ). Jänner–Juni 2026 galt das alte System (nicht modelliert).

  Wohnbeihilfe: Tiroler Mietzinsbeihilfe nach der Richtlinie „Mietzins- und Annuitätenbeihilfe“ (Amt der Tiroler Landesregierung, Ausgabe 1.1.2025; am 7.12.2026 auf der Landesseite als geltende Richtlinie verlinkt). Die Zumutbarkeitstabelle (Anlage) ist Ziffer für Ziffer gleich der Anlage 2 der Wohnbauförderungsrichtlinie 2026 (Ausgabe 1.1.2026). KLASSIFIZIERUNG: Tirol kennt zwei Beihilfen. (a) „Wohnbeihilfe“ (Wohnbauförderungsrichtlinie 2026 Punkt 7, Anlage 2): nur für geförderte Wohnungen (Förderungskredit nach WFG/TWFG), der Wohnungsaufwand ist der Annuitäten-/Kreditanteil des Mietzinses; NICHT nachgebaut, weil der Rechner keine Eingabe „geförderte Wohnung“ und keine Annuität hat. (b) „Mietzinsbeihilfe“ (Richtlinie Mietzins- und Annuitätenbeihilfe) für nicht geförderte Mietwohnungen bei Vermietung direkt durch den Eigentümer: eine Förderung von Land (80 %) und Gemeinde (20 %); die Gemeinde muss mitzahlen, sonst gibt es keine Beihilfe (Punkt 8). Diese Beihilfe ist nachgebaut. Beihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (Punkt 1), kaufmännisch auf volle Euro gerundet, unter 7 € keine Beihilfe (Punkt 6). Anrechenbar ist der Aufwand für die förderbare Fläche (bei größeren Wohnungen anteilig: Aufwand × förderbare/tatsächliche Fläche), höchstens Satz je m² × förderbare Nutzfläche (Punkt 2); kleinere Wohnungen werden nicht hochgerechnet: Satz höchstens 4 €/m², auf Ansuchen einzelner Gemeinden bis 6 €/m²; förderbare Nutzfläche 1 Person 50 m² (unabhängig von der tatsächlichen Fläche), je weitere Person +20 m², höchstens 110 m²; bei Wohnungen über 110 m² die tatsächliche Fläche, bei 5 Personen höchstens 130 m², ab 6 Personen höchstens 150 m². Zumutbar = Prozentsatz laut Zumutbarkeitstabelle (Personen im Haushalt × monatliches Familieneinkommen) × Familieneinkommen; der Prozentsatz beginnt bei (1.200 + 100 × Personen) € mit 0,1 %, steigt je 5 € um 0,1 Prozentpunkte und beträgt höchstens (24 − Personen) % (23 % bei 1 Person bis 14 % bei 10 Personen). Bei „Familie“ (verheiratet oder eingetragene Partner, Alleinerziehende oder Lebensgemeinschaft mit Kind mit Familienbeihilfe), bei Minderung der Erwerbsfähigkeit ab 50 % und bei behindertem Kind sinkt der Prozentsatz bis 2.799,99 € um 6 Prozentpunkte, ab 2.800 € je 10 € Überschreitung um 0,1 weniger (Punkt 1). Gegenprobe: Der Beihilfenrechner des Landes (portal.tirol.gv.at/FitWeb/beihilfenrechner.show) wurde am 7.12.2026 mit über 300 Fällen (1–11 Personen, alle Stufen- und Grenzwerte, Familie/Behinderung, Fläche, Aufwand) und zusätzlich mit den Fällen „große Wohnung, Aufwand unter dem Höchstbetrag“ (anteilige Kürzung) verglichen; nach dieser Korrektur stimmt das Modell mit dem Rechner auf den Euro überein (ein Gleitkomma-Artefakt des Landesrechners bei 12 Personen bleibt außer Betracht). AUSLEGUNGEN: (1) Satz je Gemeinde: Die Richtlinie nennt höchstens 4 €/m² (auf Antrag der Gemeinde bis 6 €/m²); der Beihilfenrechner des Landes liefert je Gemeinde 2,00 bis 6,00 €/m² (Abfrage aller 280 Einträge am 7.12.2026: 207 × 4,00 €, 27 × 3,50 €, 13 × 3,00 €, 13 × 5,00 €, 8 × 2,00 €, 4 × 6,00 € (Innsbruck, Kitzbühel, Kirchberg, Westendorf), 8 Gemeinden mit 2,20 bis 2,60 € bzw. 5,50 €). Der Rechner kennt die Gemeinde nicht und rechnet mit 4 €/m² (Höchstsatz der Richtlinie, in 207 von 280 Gemeinden; in 55 Gemeinden niedriger, in 18 höher); je nach Gemeinde liegt die Beihilfe höher oder niedriger (ungeprüft). Die Funktion kennt dafür den optionalen Parameter tirolRatePerSqm. (2) Wohnungsaufwand: Laut Richtlinie der Hauptmietzins zuzüglich vorgeschriebener angemessener Instandhaltungs- und Verwaltungskosten und Umsatzsteuer (ohne Betriebskosten, Formblatt F8a); der Rechner setzt die eingegebene Bruttomiete (inkl. Betriebskosten) an. Das wirkt nur, wenn der — bei größerer Wohnung anteilige — Aufwand unter dem Höchstbetrag (4 € × förderbare Fläche) liegt; dann ist die Beihilfe eher zu hoch. (3) Familieneinkommen = gesamtes Netto-Jahreseinkommen inkl. Sonderzahlungen ÷ 12 des Haushalts (Land Tirol, Wohnbeihilfe – Information; Richtlinie Punkt 4: Jahresbrutto ohne Familienbeihilfe − Werbungskosten ohne Pauschale − Lohnsteuer). Auslegung: Familienbonus Plus und AVAB/AEAB mindern die Lohnsteuer und erhöhen daher das Einkommen (wie die einbehaltene Lohnsteuer am Lohnzettel). Ein AVAB/AEAB, der mangels Lohnsteuer erst über die Veranlagung erstattet wird, steht nicht als einbehaltene Lohnsteuer am Lohnzettel, wird hier aber mitgezählt (Einkommen dann etwas zu hoch, Beihilfe eher zu niedrig). Nicht erfasst: Einkommen weiterer Haushaltsmitglieder ohne Familienbeihilfe (z. B. volljährige Kinder: ein Drittel des Einkommens, mindestens der TMSG-Mindestsatz), steuerfreie Bezüge, Unterhalt, ein angemessener Anteil der Sozialhilfe/Mindestsicherung (Richtlinie Punkt 4; die Beihilfe ist dann eher zu hoch, die Sozialhilfe eher zu niedrig) und ein mögliches Mindesteinkommen bzw. eine Ablehnung bei besonders unrealistischem Einkommen („kann“, Richtlinie Punkt 4; Wohnbauförderungsrichtlinie 2026, 2.2.6; bei Einkommen 0 zahlt der Rechner wie der Beihilfenrechner des Landes den vollen anrechenbaren Betrag). Kinder im Rechner = Kinder mit Familienbeihilfe. (4) „Familie“: „Paar“ im Rechner gilt als verheiratet (eine Lebensgemeinschaft ohne Kind wäre keine Familie; der Rechner zieht dann 6 Prozentpunkte ab, die Beihilfe ist zu hoch); Alleinerziehende oder Paar mit Kind gelten als Familie. Die Minderung bei Behinderung (Minderung der Erwerbsfähigkeit ab 50 %, behindertes Kind) ist nicht erfasst (Beihilfe dann zu niedrig). (5) Stufen: Die Tabelle nennt je 50-€-Spanne einen Prozentbereich („0,1–1“); der Rechner steigert um 0,1 Prozentpunkte je angefangene 5 € (wie in der Spalte „ab 2.250 €“ der Tabelle), die Minderung ab 2.800 € je angefangene 10 € über 2.799,99 € (2.800 € ist die erste Stufe); beides stimmt mit dem Beihilfenrechner des Landes überein. Die Tabelle endet bei 10 Personen; ab 11 Personen setzt der Rechner die Tabellenregel fort (so rechnet auch der Beihilfenrechner des Landes). (6) Nicht geprüft/nicht modelliert: zweijähriger Hauptwohnsitz in der Gemeinde (bzw. 15 Jahre), Staatsbürgerschaft/Gleichstellung (Drittstaatsangehörige 5 Jahre Hauptwohnsitz in Tirol), Mietvertrag direkt mit dem Eigentümer, Wohnung nicht gefördert, Studierende (Punkt 9), Ablehnung oder Kürzung nach Ermessen (Punkte 10 und 11), Eigentum (Annuitätenbeihilfe braucht die Kreditannuität). Bewilligung jeweils für ein Jahr. Zusammenspiel: Die Mietzins-/Wohnbeihilfe mindert bei der Tiroler Sozialhilfe die Wohnleistung (Modus „housing“, TMSG).

  Kinderbetreuung: Tiroler Gratis-Kindergarten: halbtags (20 Wochenstunden) kostenlos für 4- und 5-Jährige. Für jüngere Kinder, Ganztag und Essen legt der Erhalter die Beiträge fest (Krippe: unverbindlicher Richtwert 1,20 €/Stunde ab 2026/27) – Halbtag unter 4 Jahren, Ganztag und Essen sind Schätzwerte, ungeprüft.

### Vorarlberg

- **Sozialhilfe** (belegt): belegt
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrVbg&Gesetzesnummer=20001618>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrVbg&Gesetzesnummer=20001631>
- **Wohnbeihilfe** (teilweise): Wohnbeihilferichtlinie 2026 belegt (Rechner des Landes als Gegenprobe); Betriebskosten (Pauschale 2,80 €/m²), Behinderung, Vermögen und Teilzeit-Ausnahmen ungeprüft
  - <https://vorarlberg.at/-/wohnbeihilfe>
  - <https://vorarlberg.at/documents/302033/26772673/Wohnbeihilferichtlinie+2026.pdf/495e1576-aa99-c4dc-d4fd-0ca735446ecf?t=1767090607766>
  - <https://vorarlberg.at/documents/302033/26772134/Wohnbeihilfe-Rechner+2026+%28unverbindlich%29.xlsx/584fa250-e546-c916-ff1d-278d40a20faf?t=1767090889046>
  - <https://vorarlberg.at/documents/302033/26796064/Brosch%C3%BCre+Wohnbeihilfe+2026.pdf/99e7aa39-c119-77a7-1a85-2ad498fd9935?t=1767090701005>
  - <https://ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrVbg&Gesetzesnummer=20000363>
- **Kinderbetreuung** (teilweise): 5-Jährige bis 25 h beitragsfrei (belegt), sonst Schätzwert innerhalb der Landestariftabelle, ungeprüft
  - <https://vorarlberg.at/documents/302033/34132061/Anlage.pdf/94366b1a-427a-0a07-35a1-5b3e09a3b260?t=1784101108624>
  - <https://vorarlberg.at/-/leistbare-kinderbetreuung-soziale-staffelung-2026/2027>

  Sozialhilfe: Sozialleistungsgesetz § 10 Abs. 2: 100/70 %, Kinder 32 % (1.–3.), 22 % (4.–6.), 17 % (ab 7.), bei Alleinerziehenden je Kind +3 %; Basis Netto-AZ-Richtsatz 2026 1.229,89 € (Euro-Beträge abgeleitet). 60 % Lebensunterhalt / 40 % Wohnen (§ 10 Abs. 4, SLV § 3 Abs. 1, Kürzung bei geringerem Wohnbedarf); Wohnkostenpauschale bis 70 % (§ 10 Abs. 5), höchstens 650/800/875/960/1.100/1.240 € je Haushaltsgröße (SLV § 3 Abs. 2). Freibetrag 25 % des Nettoeinkommens, höchstens 35 % des Netto-AZ = 430,46 € (SLV § 2 Abs. 1).

  Wohnbeihilfe: Vorarlberger Wohnbeihilfe nach der Wohnbeihilferichtlinie 2026 (Beschluss der Landesregierung vom 25.11.2025, gültig 1.1.–31.12.2026, auf der Landesseite am 7.12.2026 als aktuelle Richtlinie verlinkt) auf Grundlage der §§ 15–18 Vorarlberger Wohnbauförderungsgesetz (§ 16 Abs. 1: Beihilfe = Unterschied zwischen anrechenbarem und zumutbarem Wohnungsaufwand; Einzelheiten in der Richtlinie nach § 18 Abs. 1 lit. i, j). KLASSIFIZIERUNG: einkommensabhängige Wohnbeihilfe für Mietwohnungen (bei Eigentum für Kreditrückzahlungen, hier nicht erfasst); kein Rechtsanspruch, Auszahlung nach Maßgabe der Landesmittel (§ 2 Richtlinie). Beihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (§ 6). Anrechenbare Nutzfläche (§ 8): 1 Person 50 m², 2 Personen 70 m², 3 Personen 80 m², je weitere Person +10 m², nie mehr als die tatsächliche Fläche. Anrechenbarer Wohnungsaufwand (§ 7 Abs. 3): m²-Preis höchstens 11,50 € einschließlich Betriebskostenanteil von 2,80 €, mal anrechenbare Nutzfläche; im Wohnbeihilfe-Rechner des Landes ist der m²-Preis die Miete geteilt durch die tatsächliche Nutzfläche plus 2,80 € (auf Cent gerundet), größere Wohnungen werden also anteilig gekürzt, kleinere nicht hochgerechnet. Zumutbarer Wohnungsaufwand (§ 9, Anhang): Prozentsatz laut Einkommenstabelle (1–40 %, je Haushaltsgröße 1–10; bis zum Betrag der ersten Zeile immer 1 %) mal Haushaltseinkommen; die Tabelle ist linear: Zeile p gilt bis 1.243 € + 22 € × p + 260 € × (Personen − 1) (alle 400 Tabellenwerte nachgeprüft). Begünstigungsklauseln (§ 9 Abs. 2): drei und mehr unterhaltspflichtige Kinder −10 Prozentpunkte, Alleinerziehende −5, Behinderung/Pflegegeld ab Stufe 2/behindertes Kind −10, zusammen höchstens −15. Wohnungen unter 25 m² sind ausgeschlossen (§ 4 Abs. 1 lit. a); Beträge unter 7 € monatlich werden nicht ausgezahlt (§ 12 Abs. 2); Bewilligung höchstens ein Jahr. Gegenprobe: Der Wohnbeihilfe-Rechner 2026 des Landes (Excel, „unverbindlich“) wurde am 7.12.2026 mit LibreOffice mit 434 Fällen neu berechnet (alle Haushaltsgrößen 1–12, Tabellengrenzen ±0,01 €, größere und kleinere Wohnungen, Mindestgröße, Alleinerziehende, drei Kinder, Obergrenze 11,50 €, Zufallsfälle); von 378 vergleichbaren Fällen stimmen 369 auf den Cent überein, 9 weichen ab (siehe Auslegung 2); 56 Fälle (Behinderungsklausel, widersprüchliche Angaben) sind nicht vergleichbar. Beispiele 1 und 2 der Landesbroschüre 2026 (210 € und 690 €) stimmen (Beispiel 3 ist Eigentum mit Kreditrückzahlung, nicht erfasst). AUSLEGUNGEN: (1) Betriebskosten: Der Rechner fragt die „Miete ohne Betriebskosten“ und addiert die Pauschale 2,80 €/m². Unser Formular fragt die Bruttomiete inklusive Betriebskosten; wir nehmen an, dass die Betriebskosten darin der Pauschale entsprechen (m²-Preis = Bruttomiete ÷ Nutzfläche, höchstens 11,50 €). Liegen die tatsächlichen Betriebskosten über 2,80 €/m², ist die Beihilfe zu hoch, darunter zu niedrig. (2) Grenze 35 %: Der Rechner meldet „Keine Wohnbeihilfe möglich“, sobald der zumutbare Satz über 35 % liegt; die Richtlinie kennt diese Grenze nicht (die Tabelle reicht bis 40 %, die markierten Richtwerte liegen bis 39 %). Wir rechnen nach der Richtlinie; in den Vergleichsfällen (vor allem bei größeren Haushalten ab 3 Personen mit hoher Miete) ist unser Betrag dann höher als der des Rechners, der keinen Anspruch ausweist. Liegt der zumutbare Satz über 35 %, weist das Ergebnis darauf hin. (3) Die Tabelle endet bei 10 Personen und 40 %; für 11 und 12 Personen und für Zeilen über 40 % nach Abzug einer Begünstigung setzen wir die Tabellenregel fort (so rechnet der Rechner des Landes bis 12 Personen und 51 %). Ab 13 Personen ist das eigene Auslegung. (4) Nach Abzug einer Begünstigung gilt mindestens 1 % (so im Rechner; wörtlich gelesen wäre der Satz bis zu 0 %, die Beihilfe dann um höchstens 1 % des Einkommens höher, z. B. 18,73 € bei Alleinerziehenden mit 2 Kindern bis 1.873 €, 25,03 € bei einem Paar mit 3 Kindern bis 2.503 €, 39,13 € bei 10 Personen mit −15 Prozentpunkten bis 3.913 €). (5) Alleinerziehend = „Alleinstehend“ mit Kind, „Paar“ = Ehepaar/eingetragene Partnerschaft; als unterhaltspflichtige Kinder zählen die Kinder mit Familienbeihilfe aus der Eingabe. (6) Einkommen: Jahresnettoeinkommen inklusive Sonderzahlungen ÷ 12, ohne Familienbeihilfe; ein Jahresausgleich wird nach der Richtlinie dem Einkommen zugerechnet, deshalb sind Familienbonus Plus und AVAB/AEAB eingerechnet (ein erst über die Veranlagung erstatteter AVAB/AEAB wird so mitgezählt, passend zum Jahresausgleich; die Wirkung ist klein). Nicht erfasst: erhaltener Kindesunterhalt bzw. Unterhaltsvorschuss (§ 4 Abs. 1 lit. i, Abs. 2 lit. i: der amtlich festgesetzte Betrag zählt auch ohne Zahlung, außer bei gerichtlich festgestellter Uneinbringlichkeit; die Beihilfe ist dann bei Alleinerziehenden eher zu hoch), Freibetrag 850 € für Einkommen von Kindern bis 25, Abzug amtlich festgesetzter gezahlter Alimente, Mindesteinkommen bei Selbständigen und Rentnern. (7) Beschäftigungserfordernis: Ohne Erwerbseinkommen eines Erwachsenen über der Geringfügigkeitsgrenze (551,10 €/Monat) weist der Rechner keine Wohnbeihilfe aus (§ 4 Abs. 2 lit. g), außer Alleinerziehende mit Kind unter 6 oder mit 3+ Kindern (lit. h). AMS, Pension und Krankengeld kennt der Rechner nicht (jedes erfasste Einkommen zählt). Teilzeit über der Grenze wird nicht ausgeschlossen, aber mit Warnung versehen (Ausnahmen Gesundheit, Wiedereinstieg, Alter bzw. branchenüblich ab 30 Wochenstunden nicht geprüft). Nicht modelliert/ungeprüft: Minderung bei Behinderung (Grad ab 55 %, Pflegegeld ab Stufe 2, behindertes Kind: Beihilfe dann zu niedrig), Vermögen (15.000 € plus 5.000 € je weitere Person, § 4 Abs. 2 lit. b), Studierende und Schüler (§ 11), Personenkreis (§ 5 Abs. 2: Drittstaatsangehörige erst nach mehr als 10 Jahren in Österreich, 8 Jahren Versicherungszeit, mehr als der halben Lebenszeit oder mit Daueraufenthalt/subsidiärem Schutz; Hauptwohnsitz in der Wohnung, § 4 Abs. 1 lit. b; keine weitere Wohnung, § 13 Abs. 1 lit. d), Untermiete (§ 10), Prüfung der Angemessenheit der Miete durch die Förderstelle (§ 7 Abs. 1 lit. b), Minderung um andere Zuschüsse (§ 7 Abs. 2), Nachweis der Mietzahlung (§ 12 Abs. 1). Die Richtlinie gilt nur bis 31.12.2026. Zusammenspiel: Die Wohnbeihilfe zählt bei der Vorarlberger Sozialhilfe als Einkommen (Modus „income“); umgekehrt zählt die Sozialhilfe nicht zum Einkommen der Wohnbeihilfe (§ 4 Abs. 1 lit. i).

  Kinderbetreuung: Landestariftabelle 2026/27 (Mindest-/Höchsttarif, Träger wählt innerhalb): 5-Jährige bis 25 h 0 €; 3–4-Jährige bis 25 h 48–55 €; unter 2 Jahren 277–360 €, 2-Jährige 193–277 € (25 h). Soziale Staffelung (Sozialhilfe, Wohnbeihilfe, geringes Einkommen): 0–6 Jahre bis 25 h beitragsfrei – nicht modelliert. Halbtags-/Ganztags- und Essensbeträge sind Schätzwerte, ungeprüft.

### Kärnten

- **Sozialhilfe** (belegt): belegt
  - <https://www.ktn.gv.at/Service/Formulare-und-Leistungen/GS-L67>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrK&Gesetzesnummer=20000380>
- **Wohnbeihilfe** (teilweise): K-WBHG und Wohnbeihilfeverordnung 2026 belegt (Gegenprobe Informationsbroschüre BW18 und Flyer BW491); Hauptmietzins-Anteil (61,54 %), Heizkosten, Kinderabsetzbetrag, Behinderung, Staatsbürgerschaft und AMS-/Pensionseinkommen ungeprüft
  - <https://www.ktn.gv.at/Service/Formulare-und-Leistungen/BW-L58>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrK&Gesetzesnummer=20000951>
  - <https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_KA_20251127_72/LGBLA_KA_20251127_72.html>
  - <https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_KA_20261202_79/LGBLA_KA_20261202_79.html>
  - <https://portal.ktn.gv.at/Forms/Download/BW18>
  - <https://portal.ktn.gv.at/Forms/Download/BW491>
- **Kinderbetreuung** (teilweise): Betreuung beitragsfrei (belegt, Übergang bis Ende 2026), Essen: Schätzwert, ungeprüft
  - <https://www.ktn.gv.at/kinderstipendium>

  Sozialhilfe: K-SHG 2021 § 12 Abs. 2: 100/70 % des Netto-AZ-Richtsatzes (1.229,89 € laut Land Kärnten), Kinder 21 % = 258,28 €, Alleinerziehende 12/9/6/3 % (Euro-Beträge abgeleitet). Wohnbedarf = 25 % der Summe (§ 12 Abs. 5); eine Leistung nach dem Kärntner Wohnbeihilfegesetz (K-WBHG) ersetzt diesen Anteil (Differenz wird ausbezahlt). Keine Kürzung bei geringeren Wohnkosten im Gesetz. Freibetrag 35 %, höchstens 20 % des Satzes = 245,98 € (§ 8 Abs. 5).

  Wohnbeihilfe: Kärntner Wohnbeihilfegesetz (K-WBHG, LGBl. Nr. 82/2024 i.d.F. LGBl. Nr. 86/2025) § 6, § 7 und Kärntner Wohnbeihilfeverordnung 2026 (LGBl. Nr. 72/2025, gültig 1.1.–31.12.2026; die Umstellung auf die Verordnung 2027, LGBl. Nr. 79/2026, folgt im Jänner 2027). Förderrelevant je Bestandteil: min(tatsächlicher Hauptmietzins, 4,00 € × Fläche) + min(tatsächliche Betriebs-/Heizkosten, 2,50 € × Fläche); Fläche = tatsächliche, höchstens 50 m² + 10 m² je weitere Person, mindestens fiktiv 50 m². Beihilfe = förderrelevant − zumutbar (Einkommensteile 0 / 30 / 40 / 50 / 60 / 70 % nach Verordnung 2026, kaufmännisch auf Cent; Grenzbeträge +200 € je minderjährigem Kind), höchstens 500 €; unter 5 € keine Leistung. Hauptmietzins über 11,66 € je m² (bei Pauschalmiete 61,54 % der Miete) schließt aus. Eigentum ohne Kredit: Betriebskostenunterstützung nach § 7 (min(BK, 2,50 € × Fläche) − 38,46 % der zumutbaren Kosten, höchstens 192,30 €). Einkommen: Jahresnetto inkl. Sonderzahlungen ÷ 12, Familienbonus Plus nicht eingerechnet; Kinderabsetzbetrag (§ 33 Abs. 3, in lit. e genannt) nicht abgezogen (Auslegung; wörtlich denkbar, Beihilfe dann höher). Gegenprobe: fünf Rechenbeispiele der Informationsbroschüre BW18 und des Flyers BW491 (Stand Juli 2026; Beispiel 2 des Landes 254,10 €, Rechner 254,09 € wegen kaufmännischer Rundung von 9,108 €). Nicht modelliert: getrennte Angabe von Hauptmietzins und Betriebs-/Heizkosten (Formular: Pauschalmiete), Heizkosten (fehlen senkt den förderrelevanten Betriebskostenanteil, Beihilfe eher zu niedrig), Behinderung (+200 € Grenzbetrag), Staatsbürgerschaft/Personenkreis, Einkommen aus AMS, Pension und Sozialhilfe, Alimente, andere Zuschüsse, Eigentum mit Kredit (Produktidee: Feld „davon Betriebs-/Heizkosten“).

  Kinderbetreuung: K-KBBG (LGBl. Nr. 13/2023): beitragsfrei ab dem 1. Lebensjahr bis zum Schuleintritt (Kindergarten, Kita ab 20 h/Woche, halb- und ganztags). Nicht umgestellte Einrichtungen dürfen bis 31.12.2026 noch Beiträge verlangen (dann Kinderstipendium). Verpflegung ausgenommen, Höhe legt die Einrichtung fest – Essensbetrag ist ein Schätzwert, ungeprüft.

### Burgenland

- **Sozialhilfe** (belegt): belegt
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrBgld&Gesetzesnummer=20001464>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrBgld&Gesetzesnummer=20001445>
  - <https://www.burgenland.at/themen/soziales/burgenlaendische-sozialunterstuetzung/anspruch/>
- **Wohnbeihilfe** (ungeprüft): Näherung, ungeprüft
  - <https://www.burgenland.at/themen/wohnen/wohnbeihilfe-1/>
- **Kinderbetreuung** (teilweise): Betreuung beitragsfrei (belegt), Essen: Schätzwert, ungeprüft
  - <https://www.burgenland.at/themen/gesellschaft/familie/informationen-fuer-eltern/gratiskindergarten/>
  - <https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrBgld&Gesetzesnummer=20000713>

  Sozialhilfe: Bgld. Höchstsatzverordnung § 1 idF LGBl. Nr. 102/2025 (ab 1.1.2026): Höchstsätze inkl. 40 % Wohnanteil, Kürzung bei geringerem Wohnbedarf; keine Zuschläge für Alleinerziehende. Freibetrag 35 % nach sechsmonatigem Bezug (Bgld. SUG § 10 Abs. 4). Laut Land keine Wohnbeihilfe bei Anspruch auf Sozialunterstützung.

  Wohnbeihilfe: maxRatePerSqm (max. 5 €/m²) und minBenefit (Beträge bis 10 € werden nicht gewährt) auf burgenland.at verifiziert. Einkommensgrenzen und Deckel 250 €: 2026 nicht verifiziert (Befund E: Landesverfahren nicht nachgebaut, Näherung ungeprüft). Laut Land keine Wohnbeihilfe bei Anspruch auf Sozialunterstützung (nicht modelliert).

  Kinderbetreuung: Gratiskindergarten seit 1.11.2019: Kindergarten- und Krippengruppen bis zum Schuleintritt beitragsfrei (Bgld. KBBG § 3 Abs. 7; öffentliche und beauftragte private Einrichtungen). Mittagessen: höchstens kostendeckender Beitrag des Erhalters (§ 4 Abs. 3), kein Landesbetrag – Essensbetrag ist ein Schätzwert, ungeprüft.

## Wohnbeihilfe: Stand je Land (Verfahren nachgebaut?)

- **Nachgebaut und belegt:** Wien (WrWbG), Steiermark (StWUG), Oberösterreich (Oö. Wohnbeihilfen-VO 2012 idF
  LGBl. 79/2025, Oö. WFG 1993 §§ 23–25; Stand 2026-12-07). Oberösterreich: Das ab 1.1.2027 geltende LGBl. 88/2026
  (Flächen 50/70/85/95 m², Faktoren 2,48/3,91, kein 300-€-Deckel mehr) ist bewusst nicht übernommen.
- **Salzburg – Verfahren nachgebaut, Status „teilweise“ (S.WFG 2025 §§ 31–33, S.WFV 2025 §§ 23–25 mit Anlage A; Stand 2026-12-07):**
  Zumutbarkeitstabelle (101 Einkommensstufen × 1–6 Personen, mit der Broschüre des Landes abgeglichen), Abschläge je Kind/Alleinerziehende/kinderreich,
  25-%-Grenze, förderbare Fläche mit anteiliger Kürzung, Mindestbetrag 5 €. **Offen:** Der Rechner hat weder Betriebskosten noch Gemeinde;
  die Bruttomiete gilt als Hauptmietzins (höchstens 12,57 €/m²), das Ergebnis ist eine Obergrenze, die Hauptmietzins-Grenze (12,57 bzw. 11,17 €/m²) kann
  nicht geprüft werden. Mit neuen Eingaben „davon Betriebskosten“ und „Gemeinde (Stadt/Umland oder sonstige)“ wäre „belegt“ möglich.
  Nicht modelliert: Jungfamilie/wachsende Familie (Alter fehlt), Behinderung, Unterhalt, Staatsbürgerschaft.
- **Tirol – Mietzinsbeihilfe nachgebaut, Status „teilweise“ (Richtlinie Mietzins- und Annuitätenbeihilfe, Ausgabe 1.1.2025; Zumutbarkeitstabelle
  identisch mit Anlage 2 der Wohnbauförderungsrichtlinie 2026; Stand 2026-12-07):** Tirol hat zwei Beihilfen. Die „Wohnbeihilfe“
  (WBF-Richtlinie 2026 Punkt 7) gilt nur für **geförderte** Wohnungen (Aufwand = Annuität, Förderungskredit) und ist wie in NÖ ohne
  die Eingaben „geförderte Wohnung/Annuität“ nicht abbildbar → nicht nachgebaut. Die **Mietzinsbeihilfe** (nicht geförderte Mietwohnung,
  Vermietung direkt durch den Eigentümer) ist eine Förderung von **Land (80 %) und Gemeinde (20 %)**; sie ist nachgebaut: anrechenbarer −
  zumutbarer Aufwand, Zumutbarkeitstabelle (0,1 Prozentpunkte je 5 € ab 1.200 + 100 × Personen €, höchstens 24 − Personen %), Familien-/Behinderungs-Minderung
  6 Prozentpunkte bis 2.799,99 € (danach 0,1 je angefangene 10 €), förderbare Nutzfläche 50/70/90/110 m² (5 Personen bis 130 m², ab 6 bis 150 m²
  bei großer Wohnung), Aufwand für die förderbare Fläche (bei größeren Wohnungen anteilig), Satz höchstens 4 €/m², Rundung auf volle €, ab 7 €. Gegenprobe: Beihilfenrechner des Landes
  (<https://portal.tirol.gv.at/FitWeb/beihilfenrechner.show>), über 300 Fälle auf den Euro gleich (inkl. anteilige Kürzung). **Offen:** Der **Satz je Gemeinde** liegt laut
  Beihilfenrechner zwischen 2,00 und 6,00 €/m² (280 Einträge: 207 × 4,00, 27 × 3,50, 13 × 3,00, 13 × 5,00, 8 × 2,00, 4 × 6,00 u. a. Innsbruck, Kitzbühel,
  8 sonstige); der Rechner hat keine Gemeinde-Eingabe und nimmt 4 €/m² (Höchstsatz der Richtlinie, in 207 von 280 Gemeinden; in 55 Gemeinden niedriger, in 18 höher; Funktionsparameter `tirolRatePerSqm` vorhanden). Weiter:
  Bruttomiete statt Hauptmietzins (+ Instandhaltung/Verwaltung/USt, ohne Betriebskosten), „Paar“ = verheiratet, Behinderungs-Minderung und Einkommen weiterer
  Personen ohne Familienbeihilfe nicht erfasst, 2 Jahre Hauptwohnsitz in der Gemeinde, Staatsbürgerschaft, Studierende, Ermessen/Härtefälle nicht geprüft. Mit neuen Eingaben
  „Gemeinde“ und „davon Betriebskosten“ wäre „belegt“ möglich (Gemeindesätze: auf den Landesseiten keine Tabelle gefunden, nur über den Beihilfenrechner abfragbar).
- **Vorarlberg – nachgebaut, Status „teilweise“ (Wohnbeihilferichtlinie 2026, Landesregierung 25.11.2025, gültig 1.1.–31.12.2026; §§ 15–18 Vbg. WFG; Stand 2026-12-07):**
  Beihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (§ 6). Anrechenbare Nutzfläche 50/70/80 m² (+10 je weitere Person), nie mehr als die tatsächliche
  Fläche (§ 8); m²-Preis = Miete ÷ tatsächliche Fläche inklusive **Betriebskosten-Pauschale 2,80 €/m²**, höchstens 11,50 €/m² (§ 7 Abs. 3; größere Wohnungen
  werden anteilig gekürzt); zumutbar = Prozentsatz der Einkommenstabelle (1–40 %, Zeile p bis 1.243 + 22·p + 260·(Personen−1) €; alle 400 Tabellenwerte nachgeprüft)
  mal Haushaltseinkommen; Begünstigung −10 Prozentpunkte (3+ Kinder, Behinderung), −5 (Alleinerziehende), zusammen höchstens −15 (§ 9 Abs. 2); Wohnung ab 25 m²; Beträge unter 7 €
  werden nicht ausgezahlt (§ 12 Abs. 2); kein Rechtsanspruch (§ 2). Gegenprobe: Wohnbeihilfe-Rechner 2026 des Landes (Excel, „unverbindlich“), mit LibreOffice an 434 Fällen neu
  gerechnet: von 378 vergleichbaren Fällen stimmen 369 auf den Cent, 9 weichen ab, weil der Rechner bei einem zumutbaren Satz über 35 % „Keine Wohnbeihilfe möglich“ meldet, die Richtlinie
  (Tabelle bis 40 %) aber keine solche Grenze kennt (wir folgen der Richtlinie, Beihilfe dann höher als im Rechner, vor allem bei größeren Haushalten ab 3 Personen mit hoher Miete; im Ergebnis erscheint dann ein Hinweis); Beispiele 1 und 2 der Broschüre 2026 (210 € und 690 €) stimmen (Beispiel 3 ist Eigentum, Kreditrückzahlung, nicht erfasst).
  Ohne Erwerbseinkommen eines Erwachsenen über der Geringfügigkeitsgrenze (551,10 €/Monat) weist der Rechner keine Wohnbeihilfe aus (§ 4 Abs. 2 lit. g), außer Alleinerziehende mit Kind unter 6 bzw. 3+ Kindern (lit. h); Teilzeit über der Grenze nur mit Warnung.
  **Offen:** Der Rechner hat keine „Miete ohne Betriebskosten“: Die Bruttomiete (inkl. Betriebskosten) gilt als „Miete ohne Betriebskosten + 2,80 €/m²“; weichen die tatsächlichen
  Betriebskosten von 2,80 €/m² ab, ist die Beihilfe zu hoch bzw. zu niedrig. Nicht modelliert: Behinderungsklausel (Beihilfe dann zu niedrig), Vermögen (15.000 € + 5.000 € je weitere Person),
  Teilzeit-Ausnahmen (Gesundheit, Wiedereinstieg, Alter), Freibetrag 850 € für Einkommen von Kindern bis 25, erhaltener Unterhalt und gezahlte Alimente, Studierende, Personenkreis (§ 5 Abs. 2, Hauptwohnsitz, keine weitere Wohnung), Untermiete, Angemessenheit der Miete,
  Minderung um andere Zuschüsse, Eigentum (Kreditrückzahlungen). Mit neuen Eingaben „davon Betriebskosten“, „Behinderung“ und „Vermögen“ wäre „belegt“ möglich.
  Zusammenspiel: Wohnbeihilfe zählt bei der Sozialhilfe als Einkommen (Modus `income`), Sozialhilfe zählt nicht zum Einkommen der Wohnbeihilfe (§ 4 Abs. 1 lit. i).
- **Kärnten – nachgebaut, Status „teilweise“ (K-WBHG §§ 5–9, LGBl. Nr. 82/2024 idF 86/2025; Kärntner Wohnbeihilfeverordnung 2026, LGBl. Nr. 72/2025; Stand 2026-12-07):**
  Wohnbeihilfe = förderrelevant − zumutbar (§ 6 Abs. 1), höchstens 500 € (Abs. 8). Förderrelevant ist **je Bestandteil** der kleinere Wert: tatsächlicher Hauptmietzins höchstens 4,00 € × Fläche, plus tatsächliche Betriebs-/Heizkosten höchstens 2,50 € × Fläche
  (Informationsbroschüre BW18, Flyer BW491; nicht Fläche × 6,50 mit Deckel erst am Ende). Fläche = tatsächliche, höchstens 50 m² + 10 m² je weitere Person im Haushalt (Alleinerziehende ohne Sonderregel), kleinere Wohnungen zählen fiktiv mit 50 m² (Abs. 2, 3); größere Wohnungen werden
  nicht anteilig gekürzt, nur der Höchstbetrag je Bestandteil gilt für die förderbare Fläche. Zumutbar = Einkommensteile 0 % bis 1.027 €, 30 % bis 1.233 €, 40 % bis 1.438 €, 50 % bis 1.643 €, 60 % bis 1.849 €, 70 % darüber
  (Verordnung 2026; Gesetzesbeträge 1.000/1.200/…/1.800 € sind valorisiert, § 8 Abs. 4), kaufmännisch auf Cent (halbe auf); die Grenzbeträge steigen um 200 € je haushaltsangehörigem minderjährigen Kind oder Menschen mit Behinderung (Abs. 7; Haushaltsgrenzen, nicht je Person). Hauptmietzins
  über 11,66 €/m² schließt aus (Abs. 4); bei Pauschalmiete inkl. Betriebskosten gilt 61,54 % als Hauptmietzins (Abs. 5). Unter 5 € keine Leistung (§ 9 Abs. 7). Eigentum ohne Kredit: Betriebskostenunterstützung (§ 7:
  min(BK, 2,50 € × Fläche) − 38,46 % der zumutbaren Kosten, höchstens 192,30 €). Einkommen (§ 5): Jahreseinkommen inkl. Sonderzahlungen ÷ 12 (Bruttobezüge − Werbungskosten − Lohnsteuer); Familienbeihilfe und Wohnbeihilfen zählen nicht; Familienbonus Plus zählt nicht zum Einkommen (lit. e, wörtlich); Kinderabsetzbetrag (§ 33 Abs. 3, in lit. e genannt) wird nicht abgezogen (Auslegung). Kein Beschäftigungserfordernis, kein Vermögenstest.
  Gegenprobe: fünf amtliche Rechenbeispiele in der Informationsbroschüre BW18 und im Flyer BW491 (Stand Juli 2026). Vier stimmen auf den Cent (294,65 / 480,68 / 126,00 / 51,99 €); Beispiel 2 des Landes 254,10 €, Rechner 254,09 € (40 % × 22,77 = 9,108, kaufmännisch 9,11, Broschüre 9,10). Für 2026 gelten die Werte der Verordnung 2026; die Umstellung auf die Verordnung 2027 (LGBl. Nr. 79/2026: 1.056/1.268/1.478/1.689/1.901 €, in den Daten als `bands2027` hinterlegt) folgt im Jänner 2027.
  **Offen (Auslegung/ungeprüft):** Die Bruttomiete gilt als Pauschalmiete (Hauptmietzins 61,54 %; offene Produktfrage: Feld „davon Betriebs-/Heizkosten“); der Kinderabsetzbetrag wird nicht abgezogen (wörtlich denkbar, Beihilfe dann höher);
  Heizkosten (nachgewiesen, zählen zu den Betriebskosten) sind nicht erfasst und senken den förderrelevanten Betriebskostenanteil (Beihilfe eher zu niedrig); Behinderung (+200 € Grenzbetrag), Staatsbürgerschaft (Österreicher oder Gleichgestellte, keine Grundversorgung), volljährig, Hauptmieter, nahestehende Vermieter, Zahlungsrückstand,
  Einkommen aus Arbeitslosengeld/Notstandshilfe/Pension/Sozialhilfe (§ 5 Abs. 3 Z 5) und Unterhalt (Z 6), anderweitige Zuschüsse (§ 8 Abs. 1), Vorjahreseinkommen als Berechnungsbasis (§ 5 Abs. 5), Eigentum mit Kredit nicht modelliert.
  Zusammenspiel: Eine Leistung nach dem K-WBHG ersetzt den Wohnbedarf-Anteil (25 %) der Sozialhilfe (K-SHG § 12 Abs. 5, Modus `housing`); umgekehrt zählt die Sozialhilfe nach § 5 Abs. 3 Z 5 K-WBHG zum Einkommen der Wohnbeihilfe (Zirkelbezug, nicht modelliert).

- **Niederösterreich – nicht umgesetzt (bewusst):** Die Regeln sind öffentlich (NÖ Wohnungsförderungsrichtlinien 2019,
  §§ 38–50 und Beilage B), aber die Wohnbeihilfe gibt es nur für **geförderte** Wohnungen, der Aufwand ist die
  **Annuität** (je m² gedeckelt, 4,00/4,50/2,00 €), nicht die Miete, und das Einkommen ist das Vorjahres-Jahreseinkommen.
  Der Rechner kennt weder „geförderte Wohnung“ noch Annuität/Förderart. Ohne diese Eingaben wäre jeder Wert erfunden
  → Label bleibt „Näherung, ungeprüft“. Details und Vorschlag für neue Eingaben:
  `wasbleibt-notes/noe-wbh-findings.md` (nicht im Repo). Bgld: noch nicht bearbeitet.

## Rechenregeln Sozialhilfe der Länder (Modell)

- Bedarf = Erwachsene + Kinder + Alleinerziehenden-Zuschläge − im Satz enthaltener Wohnanteil + anerkannte Wohnkosten
  (bis zur Landesobergrenze; wo das Gesetz es vorsieht, gekürzt auf die tatsächlichen Kosten).
- Wohnbeihilfe: `excluded` (Steiermark, Burgenland: keine Wohnbeihilfe neben Sozialhilfe), `housing` (NÖ, Tirol,
  Kärnten: mindert den Wohnanteil), `income` (OÖ, Salzburg, Vorarlberg: zählt als Einkommen, § 7 Abs. 1 SH-GG).
  Wien: günstigere der beiden Leistungen (§ 3 Abs. 5 WrWbG).
- Einkommen: laufendes Netto (Steiermark: Jahresnetto inkl. Sonderzahlungen ÷ 12). FB, KAB, AVAB/AEAB nicht angerechnet
  (§ 7 Abs. 4 SH-GG). Freibetrag für (Wieder-)Einsteiger:innen je Land (Salzburg: fixer Erwerbsfreibetrag,
  angenommen über 20 Wochenstunden).
- Nicht modelliert: Zuschläge bei Behinderung, Vermögen, Unterhalt, Sonderbedarfe, 175-%-Deckel, regionale
  Wohnkosten-Obergrenzen (Salzburg Verordnung, Tirol Bezirkstabelle), Vorarlberger Pauschalen je m² (SLV § 3 Abs. 1: BK 1,50 €, Heizung 0,75 €, Hausrat/Strom 0,95 €),
  Tirol Jänner–Juni 2026 (altes System), Steiermark Jänner 2026 (alter Höchstsatz). Kinder ≥ 18 wie Minderjährige.
