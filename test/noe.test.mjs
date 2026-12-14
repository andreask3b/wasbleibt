// Niederösterreich: Wohnzuschuss „Modell 2009“ (§ 48 NÖ Wohnungsförderungsrichtlinien 2019, WFRL)
// Gegenprobe mit dem offiziellen Wohnzuschuss-Rechner 2009 des Landes (test/fixtures/noe-wz2009-rechner.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runScenario, BenefitsCalculator as B, TaxCalculator as T, ROOT, readPage, textOf, sectionById, euro } from './helpers.mjs';

const fixture = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/noe-wz2009-rechner.json'), 'utf8'));
const config = B.getWohnbeihilfeConfig('lowerAustria');

const model = ({ incomeYear, annuity, size, partner = false, children = 0, benutzbarAb2009 = false }) =>
    B.noeWohnzuschussModel(config, { incomeYear, annuitaet: annuity, apartmentSize: size, partner, numChildren: children, benutzbarAb2009 });

// Direktaufruf wie calculateAllBenefits, aber mit Jahreseinkommen Y statt Löhnen
const calc = ({ incomeYear, annuity, size, partner = false, children = 0, benutzbarAb2009 = false, gefoerdert = true }) =>
    B.calculateWohnbeihilfeNoe({
        householdSize: 1 + (partner ? 1 : 0) + children, numAdults: partner ? 2 : 1, numChildren: children,
        familyStatus: partner ? 'married' : 'single', apartmentSize: size, monthlyRent: 700,
        annualNetLohnzettelMonthly: incomeYear / 12, taxCreditsMonthly: 0,
        gefoerdert, annuitaet: gefoerdert ? annuity : null, benutzbarAb2009
    });

test('Wohnzuschuss-Rechner 2009 des Landes: alle Referenzfälle exakt', () => {
    assert.ok(fixture.cases.length > 200);
    for (const c of fixture.cases) {
        const m = model(c.in);
        const label = JSON.stringify(c.in);
        assert.equal(m.assessableHousingCost, c.out.anerkannt, `anerkannt ${label}`);
        assert.equal(m.betriebskostenPauschale, c.out.pauschale, `pauschale ${label}`);
        assert.equal(m.reasonableHousingCost, c.out.zumutbar, `zumutbar ${label}`);
        assert.equal(m.amountRaw, c.out.wohnzuschuss, `wohnzuschuss ${label}`);
        // § 44 Abs. 2: Beträge nicht über 7 € werden nicht gewährt (der Rechner zeigt sie trotzdem an)
        const r = calc(c.in);
        assert.equal(r.amount, c.out.wohnzuschuss > 7 ? c.out.wohnzuschuss : 0, `amount ${label}`);
        assert.equal(r.eligible, c.out.wohnzuschuss > 7, `eligible ${label}`);
    }
});

test('Handrechnung § 48: 1 Person, Y = 15.000 €, Annuität 250 €, 50 m²', () => {
    // Gewichtungsfaktor 1 → gewichtetes Einkommen 15.000 € → Tabelle § 48 Abs. 4: bis 16.000 € 5 %
    // zumutbar = 5 % × 15.000 / 12 = 62,50 €; förderbare Nutzfläche 1 Person 50 m²; Pauschale 1,00 × 50 = 50 €
    // Deckel 4,50 €/m² (Benützbarkeit ab 2009): min(250, 225) = 225 → 225 + 50 − 62,50 = 212,50 → 213 € (Rechner des Landes)
    const neu = model({ incomeYear: 15000, annuity: 250, size: 50, benutzbarAb2009: true });
    assert.equal(neu.assessableHousingCost, 225);
    assert.equal(neu.betriebskostenPauschale, 50);
    assert.equal(neu.reasonableHousingCost, 62.5);
    assert.equal(neu.pctZumutbar, 5);
    assert.equal(neu.amountRaw, 213);
    // Deckel 4,00 €/m² (vor 2009, Standard der App): min(250, 200) = 200 → 200 + 50 − 62,50 = 187,50 → 188 €
    const alt = calc({ incomeYear: 15000, annuity: 250, size: 50 });
    assert.equal(alt.assessableHousingCost, 200);
    assert.equal(alt.amount, 188);
    assert.equal(alt.eligible, true);
    assert.equal(alt.programName, 'Wohnzuschuss Modell 2009');
    assert.equal(alt.variant, 'gefoerdert');
    assert.equal(alt.federalState, 'lowerAustria');
    assert.equal(alt.federalStateName, 'Niederösterreich');
    assert.equal(alt.eligibleArea, 50);
    assert.equal(alt.weightFactor, 1);
    assert.equal(alt.weightedIncome, 15000);
    assert.equal(alt.income, 15000);
    assert.equal(alt.annuitaet, 250);
    assert.match(alt.warning, /Modell 2009/);
});

test('§ 44 Abs. 2: Betrag nicht über 7 € wird nicht gewährt', () => {
    // Rechner des Landes: Y = 18.400 €, Annuität 225 €, 50 m², Deckel 4,50 → 225 + 50 − 268,33 = 6,67 → 7 €
    const r = calc({ incomeYear: 18400, annuity: 225, size: 50, benutzbarAb2009: true });
    assert.equal(model({ incomeYear: 18400, annuity: 225, size: 50, benutzbarAb2009: true }).amountRaw, 7);
    assert.equal(r.eligible, false);
    assert.equal(r.amount, 0);
    assert.equal(r.reason, 'Berechneter Betrag nicht über 7 € (§ 44 Abs. 2 NÖ Wohnungsförderungsrichtlinien 2019)');
    // Y = 18.100 €: 17,5 % × 18.100 / 12 = 263,96 → 225 + 50 − 263,96 = 11,04 → 11 € (über 7 €)
    const ok = calc({ incomeYear: 18100, annuity: 225, size: 50, benutzbarAb2009: true });
    assert.equal(ok.reasonableHousingCost, 263.96);
    assert.equal(ok.amount, 11);
    assert.equal(ok.eligible, true);
    // zumutbar deckt den anerkennbaren Aufwand
    const none = calc({ incomeYear: 30000, annuity: 250, size: 60 });
    assert.equal(none.amount, 0);
    assert.equal(none.reason, 'Zumutbarer Wohnungsaufwand deckt den anerkennbaren Aufwand');
});

test('nicht gefördert bzw. ohne Annuität: kein Wohnzuschuss', () => {
    const nein = calc({ incomeYear: 15000, annuity: 250, size: 50, gefoerdert: false });
    assert.equal(nein.eligible, false);
    assert.equal(nein.amount, 0);
    assert.equal(nein.reason, 'Wohnzuschuss/Wohnbeihilfe nur für geförderte Wohnungen und Eigenheime (§ 38, § 42 Abs. 1 NÖ Wohnungsförderungsrichtlinien 2019)');
    assert.match(nein.warning, /Geförderte Wohnung/);
    const ohne = calc({ incomeYear: 15000, annuity: null, size: 50 });
    assert.equal(ohne.eligible, false);
    assert.equal(ohne.amount, 0);
    assert.equal(ohne.reason, 'Annuität fehlt: Aufwand zum Wohnen ist die Annuität der Förderungsdarlehen, nicht die Miete (§ 43 Abs. 1)');
    assert.match(ohne.warning, /Ohne Angabe der Annuität/);
});

test('Gewichtungsfaktoren § 48 Abs. 4', () => {
    const w = (partner, numChildren) => B.noeWeightFactor(config, { partner, numChildren });
    assert.equal(w(false, 0), 1);
    assert.equal(w(true, 0), 1.5);
    assert.equal(w(false, 1), 1.4);   // 1 + 0,30 + 0,10 alleinerziehend
    assert.equal(w(true, 2), 2.15);   // 1 + 0,5 + 0,30 + 0,35
    assert.equal(w(false, 3), 2.15);  // 1 + 0,30 + 0,35 + 0,40 + 0,10
    assert.equal(w(true, 4), 2.95);   // 1 + 0,5 + 0,30 + 0,35 + 0,40 + 0,40
});

test('Prozentsatz zumutbar: Obergrenzen einschließlich (§ 48 Abs. 4)', () => {
    const p = x => B.noeZumutbarPct(config, x);
    assert.equal(p(14600), 0);
    assert.equal(p(14600.01), 5);
    assert.equal(p(16000), 5);
    assert.equal(p(16350), 7.5);
    assert.equal(p(17700), 15);
    assert.equal(p(20150), 17.5);
    assert.equal(p(22600), 20);
    assert.equal(p(22600.01), 25);
});

test('förderbare Nutzfläche nach Personen (Rechner des Landes)', () => {
    const areas = [1, 2, 3, 4, 5, 6, 7, 8].map(n => B.noeFoerderbareNutzflaeche(config, n));
    assert.deepEqual(areas, [50, 70, 80, 90, 105, 120, 135, 150]);
});

test('incomeFacts: Jahreslohnzettel Kz 245 − Kz 260', () => {
    const t = T.calculateMonthlyNet(2000, { federalState: 'lowerAustria' });
    const f = B.incomeFacts(t);
    assert.equal(f.annualNetLohnzettelHousehold, 12 * (2000 - t.socialSecurity.total) - t.annualTax);
    const p = T.calculateMonthlyNet(1200, { federalState: 'lowerAustria' });
    assert.equal(B.incomeFacts(t, p).annualNetLohnzettelHousehold,
        f.annualNetLohnzettelHousehold + 12 * (1200 - p.socialSecurity.total) - p.annualTax);
    assert.equal(B.incomeFacts(null).annualNetLohnzettelHousehold, 0);
});

test('App-Kette: NÖ, 1.500 € brutto, Miete 700 €, 50 m², gefördert mit Annuität 225 €', () => {
    const s = { federalState: 'lowerAustria', monthlyGross: 1500, familyStatus: 'single', monthlyRent: 700, apartmentSize: 50, housingType: 'rent' };
    const mit = runScenario({ ...s, gefoerdert: true, annuitaet: 225 }).benefits.wohnbeihilfe;
    assert.ok(mit.amount > 0, JSON.stringify(mit));
    assert.equal(mit.programName, 'Wohnzuschuss Modell 2009');
    // Einkommen = Lohnzettel (Kz 245 − Kz 260), ohne 13./14. Bezug
    const t = T.calculateMonthlyNet(1500, { federalState: 'lowerAustria' });
    assert.equal(Math.round(mit.income * 100), Math.round((12 * (1500 - t.socialSecurity.total) - t.annualTax) * 100));
    const ohne = runScenario(s).benefits.wohnbeihilfe;
    assert.equal(ohne.amount, 0);
    assert.notEqual(mit.amount, ohne.amount);
    // Betriebskosten-Feld wird in NÖ nicht verwendet (Aufwand = Annuität)
    const bk = runScenario({ ...s, gefoerdert: true, annuitaet: 225, betriebskosten: 150 }).benefits.wohnbeihilfe;
    assert.deepEqual(bk, mit);
    // gefördertes Eigenheim / Kredit: gleiche Rechnung
    const loan = runScenario({ ...s, housingType: 'loan', gefoerdert: true, annuitaet: 225 }).benefits.wohnbeihilfe;
    assert.equal(loan.amount, mit.amount);
});

// ---------- berechnungen.html: NÖ-Abschnitt = Code und Daten ----------

test('berechnungen.html: NÖ-Beispielrechnung (beide Fälle) = Code und Landesrechner', () => {
    const html = readPage('berechnungen.html');
    const block = textOf(sectionById(html, 'beispiel-wohnbeihilfe-noe'));
    // Fall 1: 1 Person, Y 15.000, Annuität 250, 50 m² (Deckel 4,00) – Landesrechner (Fertigstellung vor 2009): 188
    const f1 = model({ incomeYear: 15000, annuity: 250, size: 50 });
    assert.equal(f1.amountRaw, 188);
    for (const v of [15000, 250, f1.assessableHousingCost, f1.betriebskostenPauschale, f1.reasonableHousingCost, 187.5]) assert.ok(block.includes(euro(v)), `Fall 1: ${euro(v)}`);
    assert.ok(block.includes('€188/Monat'));
    assert.equal(model({ incomeYear: 15000, annuity: 250, size: 50, benutzbarAb2009: true }).amountRaw, 213);
    assert.ok(block.includes('€213'));
    // Fall 2: Paar + 2 Kinder, Y 33.000, Annuität 330, 90 m² – Landesrechner: 283
    const f2 = model({ incomeYear: 33000, annuity: 330, size: 90, partner: true, children: 2 });
    assert.equal(f2.weightFactor, 2.15);
    assert.equal(f2.weightedIncome, 15348.84);
    assert.equal(f2.pctZumutbar, 5);
    assert.equal(f2.reasonableHousingCost, 137.5);
    assert.equal(f2.amountRaw, 283);
    for (const v of [33000, 330, f2.assessableHousingCost, f2.betriebskostenPauschale, f2.weightedIncome, f2.reasonableHousingCost, 282.5]) assert.ok(block.includes(euro(v)), `Fall 2: ${euro(v)}`);
    assert.ok(block.includes('€283/Monat'));
});

test('berechnungen.html: NÖ-Abschnitt nennt Tabelle, Gewichtung, Gegenprobe (Anzahl = Fixture), offene Punkte, Quellen und Stand', () => {
    const html = readPage('berechnungen.html');
    const start = html.indexOf('<h3 id="wohnzuschuss-noe">');
    assert.ok(start > 0);
    const sec = html.slice(start, html.indexOf('</section>', start));
    const text = textOf(sec);
    // Zumutbarkeitstabelle = Daten
    for (const r of config.zumutbarTable) {
        const pct = String(r.pct).replace('.', ',') + ' %';
        assert.ok(text.includes(r.upTo ? `bis ${euro(r.upTo)}` : 'ab €22.600,01'), `Tabellenzeile ${r.upTo}`);
        assert.ok(text.includes(pct), `Prozentsatz ${pct}`);
    }
    assert.ok(text.includes('+0,30 für das erste, +0,35 für das zweite und je +0,40'));
    assert.ok(text.includes('120 m² plus 15 m² je weitere Person'));
    // Gegenprobe: Anzahl der Fälle im Text = Fixture
    assert.ok(text.includes(`mit ${fixture.cases.length} Fällen abgefragt`));
    assert.ok(text.includes(`in allen ${fixture.cases.length} Fällen`));
    // offene Punkte offengelegt
    for (const needle of ['Wohnbeihilfe', '§ 46', '§ 47', 'Mindesteinkommen', '€1,50', 'Vorjahr', 'Förderjahr', '€4,00', '105 m²']) assert.ok(text.includes(needle), `offener Punkt: ${needle}`);
    assert.ok(!/Näherung/.test(text), 'NÖ-Abschnitt trägt noch ein Näherungs-Label');
    // Quellen und Stand
    const st = B.data.laenderStatus.lowerAustria.wohnbeihilfe;
    for (const u of st.sources) assert.ok(sec.includes(u.replace(/&/g, '&amp;')), `Quelle ${u}`);
    assert.ok(text.includes('Stand 13.12.2026'));
    // #laender: Label = Daten, Zeile mit Stand
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(st.label));
    const row = html.match(/<tr id="land-lowerAustria"[^>]*>[\s\S]*?<\/tr>/)[0];
    assert.ok(textOf(row).includes('13.12.2026'));
    for (const u of st.sources) assert.ok(row.includes(u.replace(/&/g, '&amp;')), `Zeile Quelle ${u}`);
    // Einleitung und Näherungstabelle
    assert.match(textOf(html.slice(html.indexOf('id="wohnbeihilfe"'), html.indexOf('<h3', html.indexOf('id="wohnbeihilfe"')))), /Niederösterreich den Wohnzuschuss „Modell 2009“/);
    assert.ok(!/<td><strong>Niederösterreich<\/strong><\/td>/.test(sec), 'NÖ noch in der Näherungstabelle');
});

test('Daten: NÖ Wohnbeihilfe teilweise, Label = UI-Label, Quellen amtlich, kein Näherungs-Rest', () => {
    const st = B.data.laenderStatus.lowerAustria.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.equal(st.stand, '2026-12-13');
    assert.match(st.label, /ungeprüft/);
    assert.notEqual(st.label, 'Näherung, ungeprüft');
    assert.equal(config._uiLabel, st.label);
    assert.equal(config.incomeLimits, undefined);
    assert.equal(config.maxBenefit, undefined);
    assert.equal(config.maxRatePerSqm, undefined);
    assert.equal(config._stand, '2026-12-13');
    for (const k of ['_source', '_sourceRichtlinie', '_sourceBroschuere']) assert.ok(st.sources.includes(config[k]), `${k} in laenderStatus`);
});

// Review F1 (13.12.2026): förderbare Fläche bei 5 Personen = 105 m² (§ 48 Abs. 3, Broschüre S. 11, Landesrechner).
// Review N5: Grenzfälle mit Wohnung über der förderbaren Fläche für 1–6 Personen, Live-Abfragen am Landesrechner.
const grenz = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/noe-wz2009-grenzfaelle.json'), 'utf8'));

test('Review F1/N5: Landesrechner-Fälle mit Wohnung über der förderbaren Fläche (1–7 Personen)', () => {
    assert.ok(grenz.cases.length >= 20);
    const persons = new Set();
    for (const c of grenz.cases) {
        const m = model(c.in);
        const label = `${c.label} ${JSON.stringify(c.in)}`;
        const n = 1 + (c.in.partner ? 1 : 0) + c.in.children;
        if (c.in.size > m.eligibleArea) persons.add(n);
        assert.equal(m.assessableHousingCost, c.out.anerkannt, `anerkannt ${label}`);
        assert.equal(m.betriebskostenPauschale, c.out.pauschale, `pauschale ${label}`);
        assert.equal(m.reasonableHousingCost, c.out.zumutbar, `zumutbar ${label}`);
        assert.equal(m.amountRaw, c.out.wohnzuschuss, `wohnzuschuss ${label}`);
        const r = calc(c.in);
        assert.equal(r.amount, c.out.wohnzuschuss > 7 ? c.out.wohnzuschuss : 0, `amount ${label}`);
    }
    for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(persons.has(n), `Grenzfall über der förderbaren Fläche für ${n} Personen fehlt`);
});

test('Review F1: 5 Personen → 105 m² förderbare Fläche (Landesrechner live)', () => {
    assert.equal(B.noeFoerderbareNutzflaeche(config, 5), 105);
    // Paar + 3 Kinder, 120 m², Annuität 600 €, 40.000 €/Jahr, vor 2009 → 420 / 105 / 166,67 → 358 €
    const a = model({ incomeYear: 40000, annuity: 600, size: 120, partner: true, children: 3 });
    assert.equal(a.eligibleArea, 105);
    assert.equal(a.assessableHousingCost, 420);
    assert.equal(a.betriebskostenPauschale, 105);
    assert.equal(a.reasonableHousingCost, 166.67);
    assert.equal(calc({ incomeYear: 40000, annuity: 600, size: 120, partner: true, children: 3 }).amount, 358);
    // Alleinerziehend + 4 Kinder, 120 m², 600 €, 36.000 € → 525 €; ebenso 110 m², 480 € → 525 €
    assert.equal(calc({ incomeYear: 36000, annuity: 600, size: 120, children: 4 }).amount, 525);
    assert.equal(calc({ incomeYear: 36000, annuity: 480, size: 110, children: 4 }).amount, 525);
});
