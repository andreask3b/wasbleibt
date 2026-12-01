# Link-Check 2026-11-29

Erzeugt mit `node scripts/check-links.mjs --report <datei>` (GET, Redirects folgen, Browser-User-Agent).

- Interne Referenzen geprüft: 77, Probleme: 0
- Externe URLs geprüft: 49, nicht OK: 1

## Externe URLs

| Status | URL | Ziel (nach Redirects) | Seitentitel / Typ | Fundstelle |
|---|---|---|---|---|
| ✅ 200 | https://arbeiterkammer.at | https://arbeiterkammer.at/index.html | Arbeiterkammer \| Arbeiterkammer | armutsfalle.html |
| ✅ 200 | https://armutskonferenz.at | https://www.armutskonferenz.at/ | Armutskonferenz - Die Armutskonferenz | armutsfalle.html |
| ✅ 200 | https://bruttonetto.arbeiterkammer.at | https://bruttonetto.arbeiterkammer.at/ | Online Brutto-Netto-Rechner der Arbeiterkammern | index.html |
| ✅ 200 | https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement |  | GitHub General Privacy Statement - GitHub Docs | datenschutz.html |
| ✅ 200 | https://ris.bka.gv.at/eli/bgbl/1988/400/P16/NOR40274823 |  | RIS - Einkommensteuergesetz 1988 &#167; 16 - Bundesrecht konsolidiert | js/calculator.js |
| ✅ 200 | https://ris.bka.gv.at/eli/bgbl/1988/400/P33/NOR40279893 |  | RIS - Einkommensteuergesetz 1988 &#167; 33 - Bundesrecht konsolidiert | benefits-data.json:_kindermehrbetragSource, benefits-data.json:alleinverdiener._sourceLaw, berechnungen.html, js/calculator.js |
| ✅ 200 | https://ris.bka.gv.at/eli/bgbl/1988/400/P67/NOR40280879 |  | RIS - Einkommensteuergesetz 1988 &#167; 67 - Bundesrecht konsolidiert | berechnungen.html, js/calculator.js |
| ✅ 200 | https://ris.bka.gv.at/eli/bgbl/i/2019/41/P7/NOR40269822 |  | RIS - Sozialhilfe-Grundsatzgesetz &#167; 7 - Bundesrecht konsolidiert | armutsfalle.html, benefits-data.json:sozialhilfe._wiedereinsteigerSource, berechnungen.html |
| ✅ 200 | https://ris.bka.gv.at/eli/lgbl/WI/2010/38/P10/LWI40017624 |  | RIS - Wiener Mindestsicherungsgesetz (WMG) &#167; 10 - Landesrecht konsolidiert Wien | armutsfalle.html, benefits-data.json:sozialhilfe._notCountedSource, berechnungen.html |
| ✅ 200 | https://ris.bka.gv.at/eli/lgbl/WI/2010/38/P9/LWI40017912 |  | RIS - Wiener Mindestsicherungsgesetz (WMG) &#167; 9 - Landesrecht konsolidiert Wien | benefits-data.json:sozialhilfe._sourceLaw, berechnungen.html |
| ✅ 200 | https://sozialministerium.gv.at | https://www.sozialministerium.gv.at/ | Bundesministerium für Arbeit, Soziales, Gesundheit, Pflege und Konsumentenschutz | armutsfalle.html |
| ✅ 200 | https://vorarlberg.at/kinderbetreuung | https://vorarlberg.at/-/elementarpaedagogik | Elementarpädagogik | benefits-data.json:childcareCosts.vorarlberg._source |
| ✅ lokal | https://was-bleibt.at/ |  | eigene Domain – gegen lokale Datei geprüft | index.html |
| ✅ lokal | https://was-bleibt.at/armutsfalle.html |  | eigene Domain – gegen lokale Datei geprüft | armutsfalle.html |
| ✅ lokal | https://was-bleibt.at/berechnungen.html |  | eigene Domain – gegen lokale Datei geprüft | berechnungen.html |
| ✅ lokal | https://was-bleibt.at/datenschutz.html |  | eigene Domain – gegen lokale Datei geprüft | datenschutz.html |
| ✅ lokal | https://was-bleibt.at/impressum.html |  | eigene Domain – gegen lokale Datei geprüft | impressum.html |
| ✅ lokal | https://was-bleibt.at/og-image.png |  | eigene Domain – gegen lokale Datei geprüft | armutsfalle.html, berechnungen.html, index.html |
| ✅ 200 | https://wifo.ac.at | https://www.wifo.ac.at/ | Österreichisches Institut für Wirtschaftsforschung | armutsfalle.html |
| ✅ 200 | https://www.arbeiterkammer.at | https://www.arbeiterkammer.at/index.html | Arbeiterkammer \| Arbeiterkammer | index.html |
| ✅ 200 | https://www.bmf.gv.at | https://www.bmf.gv.at/ | Das Bundesministerium für Finanzen | index.html |
| ✅ 200 | https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/steuertarif-steuerabsetzbetraege.html |  | Steuertarif | berechnungen.html, js/calculator.js |
| ✅ 200 | https://www.bmf.gv.at/themen/steuern/arbeitnehmerveranlagung/steuertarif-steuerabsetzbetraege/uebersicht-steuerabsetzbetraege.html |  | Steuerabsetzbeträge | benefits-data.json:alleinverdiener._source, benefits-data.json:familienbonusPlus._source, berechnungen.html, js/calculator.js |
| ✅ 200 | https://www.bundeskanzleramt.gv.at/agenda/familie/familienbeihilfe/basisinformation-zur-familienbeihilfe/familienbeihilfenbetraege.html |  | Familienbeihilfenbetr&auml;ge - Bundeskanzleramt Österreich | benefits-data.json:_kinderabsetzbetragSource, benefits-data.json:familienbeihilfe._source, benefits-data.json:siblingBonus._source, berechnungen.html, index.html |
| ✅ 200 | https://www.burgenland.at/themen/gesellschaft/familie/informationen-fuer-eltern/gratiskindergarten/ |  | Gratiskindergarten - Land Burgenland | benefits-data.json:childcareCosts.burgenland._source |
| ✅ 200 | https://www.burgenland.at/themen/wohnen/wohnbeihilfe-1/ |  | Wohnbeihilfe - Land Burgenland | benefits-data.json:wohnbeihilfe.burgenland._source, berechnungen.html |
| ✅ 200 | https://www.dsb.gv.at/ | https://dsb.gv.at/ | Österreichische Datenschutzbehörde | datenschutz.html |
| ✅ 200 | https://www.graz.at/cms/beitrag/10460440/9229453/Elternfoerderung_Kinderkrippen_Kindergaerten_Horte.html |  | Elternförderung Kinderkrippen, Kindergärten, Horte und Schulische Tagesbetreuung 2026/2027 | benefits-data.json:childcareCosts.steiermark._source |
| ✅ 200 | https://www.ktn.gv.at/Service/Formulare-und-Leistungen/SG-A14-WBH |  |  | benefits-data.json:wohnbeihilfe.carinthia._source, berechnungen.html |
| ✅ 200 | https://www.ktn.gv.at/Themen-AZ/Details?thema=113 |  | Details - Land Kärnten | benefits-data.json:childcareCosts.carinthia._source |
| ❌ 404 | https://www.land-oberoesterreich.gv.at/kinderbetreuung.htm |  | Land Ober&ouml;sterreich - Seite nicht gefunden - Fehler 404 | benefits-data.json:childcareCosts.upperAustria._source |
| ✅ 200 | https://www.land-oberoesterreich.gv.at/wohnbeihilfe.htm |  | Land Ober&ouml;sterreich - Wohnbeihilfe | benefits-data.json:wohnbeihilfe.upperAustria._source, berechnungen.html |
| ✅ 200 | https://www.noe.gv.at/noe/Kinderbetreuung/Kinderbetreuung.html |  | Kinderbetreuung - Land Niederösterreich | benefits-data.json:childcareCosts.lowerAustria._source |
| ✅ 200 | https://www.noe.gv.at/noe/wohnen-leben/foerd_wohnzuschuss_wohnbeihilfe.html |  | Wohnzuschuss / Wohnbeihilfe - Förderung - Land Niederösterreich | benefits-data.json:wohnbeihilfe.lowerAustria._source, berechnungen.html |
| ✅ 200 | https://www.oegk.at/cdscontent/?contentid=10007.904620 |  | Arbeitslosenversicherungsbeiträge bei geringem Einkommen | berechnungen.html, js/calculator.js |
| ✅ 200 | https://www.oegk.at/cdscontent/?contentid=10007.908421 |  | Veränderliche Werte 2026 | berechnungen.html, js/calculator.js |
| ✅ 200 | https://www.oesterreich.gv.at | https://www.oesterreich.gv.at/de | Startseite von oesterreich.gv.at | index.html |
| ✅ 200 | https://www.ris.bka.gv.at/Dokumente/LgblAuth/LGBLA_WI_20251219_72/LGBLA_WI_20251219_72.pdf |  | application/pdf | benefits-data.json:sozialhilfe._source, benefits-data.json:sozialhilfe.mietbeihilfeObergrenze._source, berechnungen.html |
| ✅ 200 | https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001326 |  | RIS - Stmk. Wohnunterst&#252;tzungsgesetz-Durchf&#252;hrungsverordnung – StWUG-DVO - Lande | benefits-data.json:wohnbeihilfe.steiermark._source, berechnungen.html |
| ✅ 200 | https://www.salzburg.gv.at/themen/bauen-wohnen/wohnbeihilfe |  | Wohnbeihilfe (Mietzuschuss) - Land Salzburg | benefits-data.json:wohnbeihilfe.salzburg._source, berechnungen.html |
| ✅ 200 | https://www.sozialversicherung.at/cdscontent/load?contentid=10008.806858 |  | application/pdf | berechnungen.html, js/calculator.js |
| ✅ 200 | https://www.stadt-salzburg.at/kinderbildungundkinderbetreuung |  | Stadt Salzburg - Kinderbildung und Kinderbetreuung | benefits-data.json:childcareCosts.salzburg._source |
| ✅ 200 | https://www.tirol.gv.at/bauen-wohnen/wohnbaufoerderung/beihilfe/mietzins-und-annuitaetenbeihilfe/ |  | Mietzins- und Annuitätenbeihilfe \| Land Tirol | benefits-data.json:wohnbeihilfe.tyrol._source, berechnungen.html |
| ✅ 200 | https://www.tirol.gv.at/bildung/elementarbildung/wissenswertes-fuer-eltern/ |  | Wissenswertes für Eltern \| Land Tirol | benefits-data.json:childcareCosts.tyrol._source |
| ✅ 200 | https://www.vorarlberg.at/web/land-vorarlberg/wohnbeihilfe | https://vorarlberg.at/-/wohnbeihilfe | Wohnbeihilfe | benefits-data.json:wohnbeihilfe.vorarlberg._source, berechnungen.html |
| ✅ 200 | https://www.wien.gv.at/amtswege/wohnbeihilfe-antrag |  | Wohnbeihilfe - Antrag - Stadt Wien | berechnungen.html, index.html, js/benefits.js |
| ✅ 200 | https://www.wien.gv.at/bildung/kindergarten-staedtisch-kosten-oeffnungszeiten |  | Städtische Kindergärten - Kosten, Zeiten, Besuchsmodelle, Gruppen - Stadt Wien | benefits-data.json:childcareCosts.vienna._source, berechnungen.html |
| ✅ 200 | https://www.wien.gv.at/wohnen/wohnbeihilfe-haushaltseinkommen-ahs-info |  | Einkommen Ihres Haushalts - Information, Berechnung - Stadt Wien | benefits-data.json:wohnbeihilfe.vienna.minIncome._source, berechnungen.html, js/benefits.js |
| ✅ 200 | https://www.wien.gv.at/wohnen/wohnbeihilfe-wohnungsaufwand-ahs-info |  | Informationen über den anrechenbaren Wohnungsaufwand - Stadt Wien | benefits-data.json:wohnbeihilfe.vienna._source, berechnungen.html |

## Manuelle Bewertung (2026-11-29)

- **Behoben vor diesem Lauf (durch aktuelle offizielle URLs ersetzt):**
  - `https://www.gesundheitskasse.at/cdscontent/?contentid=10007.897029` lieferte 200, leitete aber auf eine
    fremde Seite um (ÖGK-Rehazentrum statt Beitragswerte) → ersetzt durch ÖGK „Veränderliche Werte 2026“,
    ÖGK „AV bei geringem Einkommen“ und die DVSV-Übersicht „Beitragsrechtliche Werte 2026“.
  - `https://www.bmf.gv.at/themen/steuern/arbeitnehmerinnenveranlagung/…` (404) → `…/arbeitnehmerveranlagung/…`.
  - 404 → neu: NÖ Wohnbeihilfe, Salzburg Wohnbeihilfe, Tirol Mietzins-/Annuitätenbeihilfe, Burgenland Wohnbeihilfe,
    Burgenland Gratiskindergarten, Graz Elternförderung 2026/27, Tirol Elementarbildung, Stadt Salzburg Kinderbetreuung.
  - `https://www.oesterreich.gv.at/themen/familie_und_partnerschaft/…Seite.080714.html` und
    `…/soziales/armut/2/Seite.1693914.html` (Sekundärquellen, Erreichbarkeit nicht geprüft) → durch BKA- bzw.
    RIS-Primärquellen ersetzt.
- **Nicht behebbar:** `https://www.land-oberoesterreich.gv.at/kinderbetreuung.htm` (404). Kein gleichwertiger
  offizieller Ersatz gefunden; nur in `benefits-data.json` als Quelle eines ohnehin „2026 nicht verifizierten“
  Schätzwerts verwendet und dort mit `_sourceStatus` gekennzeichnet. Nicht auf einer Seite verlinkt.
- **Eigene Domain:** Die URLs unter `https://was-bleibt.at/` (OG-Bild, Rechtsseiten) existieren erst nach dem
  Deployment von `main`; geprüft wurde, dass die Dateien im Repository vorhanden sind.
- Seitentitel aller übrigen Ziele passen zum erwarteten Inhalt (kein „200, aber falsche Seite“ erkannt).
