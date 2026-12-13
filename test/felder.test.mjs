// Optionale Wohn-Felder (gemeinde, betriebskosten, gefoerdert, annuitaet):
// leer = Ergebnis byte-gleich wie vorher (Snapshot), gefüllt = Rechnung nach Landesrecht.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { runScenario, BenefitsCalculator as B, ROOT } from './helpers.mjs';

const snapshot = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/felder-leer-snapshot.json'), 'utf8'));

// gleiches Raster und gleicher Hash wie der Snapshot-Generator
const states = ['vienna', 'lowerAustria', 'upperAustria', 'steiermark', 'salzburg', 'tyrol', 'vorarlberg', 'carinthia', 'burgenland'];
const fams = {
    single: { familyStatus: 'single', childrenAges: [], children: [] },
    couple: { familyStatus: 'married', partnerIncome: 1200, childrenAges: [], children: [] },
    sp1: { familyStatus: 'single', childrenAges: [4], children: [{ age: 4 }] },
    fam3: { familyStatus: 'married', partnerIncome: 0, childrenAges: [3, 8, 13], children: [{ age: 3 }, { age: 8 }, { age: 13 }] },
};
function* grid() {
    for (const federalState of states) for (const g of [0, 800, 1500, 2500, 4000]) for (const [fk, f] of Object.entries(fams))
        for (const rent of [400, 900, 1400]) for (const size of [45, 75, 110]) for (const housingType of ['rent', 'loan']) {
            const s = { federalState, monthlyGross: g, ...f, monthlyRent: rent, apartmentSize: size, housingType };
            yield [[federalState, g, fk, rent, size, housingType].join('|'), s];
        }
}
// Review H5: Zahlenkorrektur im Warntext, keine Rechenänderung. Der Snapshot hasht das ganze Ergebnis inkl. Warntext;
// nur dieser eine Satzteil wird vor dem Hashen auf den alten Wortlaut zurückgesetzt, Beträge/Anspruch bleiben exakt verglichen.
const TIROL_SATZ_NEU = 'in 207 von 277 Gemeinden; in 52 Gemeinden niedriger, in 18 höher';
const TIROL_SATZ_ALT = 'in 207 von 280 Gemeinden; in 55 Gemeinden niedriger, in 18 höher';
const hash = r => createHash('sha256').update(JSON.stringify({ tax: r.tax, partner: r.partner, benefits: r.benefits }).replaceAll(TIROL_SATZ_NEU, TIROL_SATZ_ALT)).digest('hex').slice(0, 20);

// Niederösterreich ist ausgenommen: Die Näherung wurde bewusst durch den Wohnzuschuss Modell 2009
// (§ 48 NÖ WFRL 2019) ersetzt, ohne geförderte Wohnung gibt es dort jetzt keinen Wohnzuschuss (test/noe.test.mjs).
const skipState = federalState => federalState === 'lowerAustria';

function assertSnapshot(extra) {
    let n = 0;
    for (const [key, s] of grid()) {
        if (skipState(s.federalState)) continue;
        assert.equal(hash(runScenario({ ...s, ...extra })), snapshot[key], `${key} ${JSON.stringify(extra)}`);
        n++;
    }
    assert.equal(n, Object.keys(snapshot).filter(key => !skipState(key.split('|')[0])).length);
}

test('Felder leer: Ergebnisse unverändert (Snapshot, ohne neue Schlüssel)', () => assertSnapshot({}));

test('Felder leer: Ergebnisse unverändert (leere Werte übergeben)', () => {
    assertSnapshot({ gemeinde: '', betriebskosten: '', gefoerdert: false, annuitaet: '' });
    assertSnapshot({ gemeinde: '', betriebskosten: null, gefoerdert: false, annuitaet: '' });
});

// Review H8: ungültige Eingaben = wie ohne Angabe (Normalisierung in optionalHousingFields; NÖ ausgenommen, s. o.)
test('Felder ungültig: Ergebnisse wie ohne Angabe (Snapshot)', () => {
    for (const extra of [
        { annuitaet: 300, gefoerdert: false },   // Annuität ohne „gefördert“
        { betriebskosten: -5 },
        { betriebskosten: 99999 },               // größer als die Miete
        { betriebskosten: 'abc' },
        { gemeinde: '   ' },
        { gemeinde: 'Nirgendwo' },
    ]) assertSnapshot(extra);
});

test('optionalHousingFields: Normalisierung', () => {
    const f = s => B.optionalHousingFields({ monthlyRent: 800, housingType: 'rent', ...s });
    assert.deepEqual(f({}), { gemeinde: null, betriebskostenInput: null, gefoerdert: false, annuitaet: null });
    assert.equal(f({ betriebskosten: '150' }).betriebskostenInput, 150);
    assert.equal(f({ betriebskosten: 0 }).betriebskostenInput, 0);
    assert.equal(f({ betriebskosten: 900 }).betriebskostenInput, null, 'größer als die Miete');
    assert.equal(f({ betriebskosten: -1 }).betriebskostenInput, null);
    assert.equal(f({ betriebskosten: 150, housingType: 'loan' }).betriebskostenInput, null, 'nur bei Miete');
    assert.equal(f({ annuitaet: 300 }).annuitaet, null, 'nur wenn gefördert');
    assert.equal(f({ gefoerdert: true, annuitaet: 300 }).annuitaet, 300);
    assert.equal(f({ gefoerdert: true, annuitaet: 0 }).annuitaet, null);
    assert.equal(f({ gemeinde: 'Innsbruck' }).gemeinde, 'Innsbruck');
});

// Rechenbasis für die Länderfunktionen (explizites Einkommen)
const P = (extra) => ({
    householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [], familyStatus: 'single', housingType: 'rent',
    annualNetMonthly: 1800, taxCreditsMonthly: 0, monthlyNetIncome: 1800, monthlyGross: 2500,
    ...extra
});

test('Salzburg: Betriebskosten + Gemeinde → Hauptmietzins-Obergrenze core 12,57 / other 11,17 (§ 24 S.WFV 2025)', () => {
    // Hauptmietzins netto (700 − 100) / 1,10 = 545,45 € / 50 m² = 10,91 €/m²: unter beiden Grenzen
    const core = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 700, apartmentSize: 50, betriebskostenInput: 100, gemeinde: 'sbg-stadt' }));
    const other = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 700, apartmentSize: 50, betriebskostenInput: 100, gemeinde: 'sbg-sonstige' }));
    const noGemeinde = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 700, apartmentSize: 50, betriebskostenInput: 100 }));
    assert.equal(core.hauptmietzins, 545.45);
    assert.equal(core.assessableHousingCost, 545.45);
    assert.ok(core.amount > 0);
    assert.match(core.warning, /1,10 \(10 % Umsatzsteuer\)/);
    // (780 − 100) / 1,10 = 618,18 € / 50 m² = 12,36 €/m²: unter 12,57 (core), über 11,17 (sonstige Gemeinde)
    const core2 = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 780, apartmentSize: 50, betriebskostenInput: 100, gemeinde: 'sbg-stadt' }));
    const other2 = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 780, apartmentSize: 50, betriebskostenInput: 100, gemeinde: 'sbg-sonstige' }));
    assert.equal(core2.hauptmietzins, 618.18);
    assert.ok(core2.amount > 0);
    assert.equal(other2.eligible, false);
    assert.equal(other2.reason, 'Hauptmietzins über der Obergrenze von 11,17 €/m² (§ 24 S.WFV 2025): keine erweiterte Wohnbeihilfe');
    assert.deepEqual(noGemeinde, core, 'ohne Gemeinde = core');
    assert.equal(other.hauptmietzinsLimit, 11.17);
    assert.equal(other.eligible, true);
    assert.equal(other.amount, core.amount, 'netto 10,91 €/m² ≤ 11,17: auch in sonstiger Gemeinde Anspruch');
    assert.equal(other.assessableHousingCost, core.assessableHousingCost);
    // ohne Betriebskosten: nur Kappung und Warnung mit der Gemeinde-Grenze
    const g = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 700, apartmentSize: 50, gemeinde: 'sbg-sonstige' }));
    assert.equal(g.assessableHousingCost, 558.5);
    assert.match(g.warning, /^Bruttomiete über 11,17 €\/m²/);
    const ohne = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 700, apartmentSize: 50 }));
    assert.equal(ohne.assessableHousingCost, 628.5);
    assert.match(ohne.warning, /^Bruttomiete über 12,57 €\/m²/);
});

test('Salzburg F1 (Review 81affde): Hauptmietzins netto ohne USt für Obergrenze und Aufwand', () => {
    // 1 Person, 1.500 € netto, 60 m², Miete 850 € inkl. BK 150 €, andere Gemeinde
    const r = B.calculateWohnbeihilfeSalzburg(P({ annualNetMonthly: 1500, monthlyNetIncome: 1500, monthlyRent: 850, apartmentSize: 60, gemeinde: 'sbg-sonstige', betriebskostenInput: 150 }));
    assert.equal(r.hauptmietzins, 636.36, '(850 − 150) / 1,10');
    assert.ok(r.hauptmietzins / 60 < 11.17, 'netto 10,61 €/m² ≤ 11,17');
    assert.equal(r.eligibleArea, 55);
    assert.equal(r.assessableHousingCost, 583.33, '636,36 × 55/60');
    assert.equal(r.reasonableHousingCost, 180, '12 % von 1.500 €');
    assert.equal(r.eligible, true);
    assert.equal(r.amount, 403.33);
    // ohne USt-Abzug wäre 700 € = 11,67 €/m² > 11,17 → fälschlich ausgeschlossen (Stand 81affde)
});

test('Salzburg: geförderte Wohnung → Finanzierungsbeitrag, keine Obergrenze (§ 32 Abs. 2 S.WFG 2025)', () => {
    // 1 Person: förderbar 55 m²; Wohnung 110 m² → Hälfte der Annuität
    const r = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 1600, apartmentSize: 110, gefoerdert: true, annuitaet: 800 }));
    const plain = B.calculateWohnbeihilfeSalzburg(P({ monthlyRent: 1600, apartmentSize: 110 }));
    assert.equal(r.variant, 'gefoerdert');
    assert.equal(r.assessableHousingCost, 400);
    assert.equal(r.reasonableHousingCost, plain.reasonableHousingCost);
    assert.equal(r.amount, Math.round((400 - plain.reasonableHousingCost) * 100) / 100);
    assert.match(r.warning, /Finanzierungsbeitrag/);
    assert.equal(plain.variant, undefined);
});

test('Tirol: Satz je Gemeinde (Innsbruck 6 €, Schwaz 5 €)', () => {
    const base = { householdSize: 1, monthlyRent: 1000, apartmentSize: 50, annualNetMonthly: 1000 };
    const ibk = B.calculateWohnbeihilfeTirol(P({ ...base, gemeinde: 'Innsbruck' }));
    const schwaz = B.calculateWohnbeihilfeTirol(P({ ...base, gemeinde: 'Schwaz' }));
    const none = B.calculateWohnbeihilfeTirol(P(base));
    assert.equal(ibk.ratePerSqm, 6);
    assert.equal(ibk.amount, 300);
    assert.match(ibk.warning, /Innsbruck: 6,00 € pro m²/);
    assert.equal(schwaz.amount, 250);
    assert.equal(none.amount, 200);
    assert.equal(none.gemeinde, undefined);
    // tirolRatePerSqm hat Vorrang
    assert.equal(B.calculateWohnbeihilfeTirol(P({ ...base, gemeinde: 'Innsbruck', tirolRatePerSqm: 3 })).amount, 150);
    // unbekannte Gemeinde (z. B. Salzburger Wert) wird ignoriert
    assert.deepEqual(B.calculateWohnbeihilfeTirol(P({ ...base, gemeinde: 'sbg-stadt' })), none);
    assert.equal(B.data.wohnbeihilfe.tyrol.gemeindeRates['zzz (Pfons)'], undefined);
});

test('Tirol: Betriebskosten → Wohnungsaufwand ohne BK (Richtlinie Punkt 2)', () => {
    const base = { householdSize: 1, monthlyRent: 250, apartmentSize: 50, annualNetMonthly: 1000 };
    assert.equal(B.calculateWohnbeihilfeTirol(P(base)).amount, 200, 'Höchstbetrag 4 € × 50 m²');
    const r = B.calculateWohnbeihilfeTirol(P({ ...base, betriebskostenInput: 100 }));
    assert.equal(r.assessableHousingCost, 150);
    assert.equal(r.amount, 150);
});

test('Tirol: geförderte Wohnung → Wohnbeihilfe WBF-Richtlinie Punkt 7 (Beihilfenrechner des Landes)', () => {
    const cases = [
        // [Personen, Einkommen, m², Annuität, erwartet]
        [1, 1000, 50, 400, 400],
        [1, 1000, 100, 400, 200],
        [1, 2000, 50, 400, 118],
        [3, 2200, 70, 600, 290],
        [6, 2200, 200, 900, 497],
        [2, 1500, 60, 700, 669],
        [1, 2000, 50, 289, 7],
        [1, 2000, 50, 285, 0],
    ];
    for (const [persons, income, size, ann, expected] of cases) {
        for (const housingType of ['rent', 'loan']) {
            const r = B.calculateWohnbeihilfeTirol({
                householdSize: persons, numAdults: persons, numChildren: 0, familyStatus: 'single', housingType,
                monthlyRent: ann + 150, apartmentSize: size, annualNetMonthly: income, monthlyNetIncome: income, taxCreditsMonthly: 0,
                gefoerdert: true, annuitaet: ann
            });
            assert.equal(r.amount, expected, `${persons} P, ${income} €, ${size} m², ${ann} € (${housingType})`);
            assert.equal(r.variant, 'gefoerdert');
        }
    }
    // Eigentum ohne Kredit: weiterhin keine Beihilfe
    const owned = B.calculateWohnbeihilfeTirol(P({ housingType: 'owned', monthlyRent: 200, apartmentSize: 50, gefoerdert: true, annuitaet: 400 }));
    assert.equal(owned.amount, 0);
    assert.equal(owned.variant, undefined);
});

test('Tirol Punkt 7: Familienabschlag 6 % (Review H3, Beihilfenrechner des Landes)', () => {
    // Reviewer-Abfrage am Landesrechner (portal.tirol.gv.at/FitWeb/beihilfenrechner.show) am 13.12.2026:
    // Förderungstyp 25 (Wohnbeihilfe, geförderte Wohnung), Vergünstigung „Familie“ (verguenstid=339);
    // Rohdaten wasbleibt-notes/tools/review-fields/ti-probe-typ25.json.
    // „Familie“ im Code: familyStatus 'married' (oder Kind); Einkommen = annualNetMonthly = Familieneinkommen.
    const cases = [
        // [Personen, Familieneinkommen, m², Annuität, Landesrechner]
        [3, 2100, 70, 500, 372],
        [5, 3100, 95, 900, 401],
        [3, 2900, 80, 700, 233],
    ];
    for (const [persons, income, size, ann, expected] of cases) {
        const r = B.calculateWohnbeihilfeTirol({
            householdSize: persons, numAdults: 2, numChildren: persons - 2, familyStatus: 'married', housingType: 'rent',
            monthlyRent: ann + 150, apartmentSize: size, annualNetMonthly: income, monthlyNetIncome: income, taxCreditsMonthly: 0,
            gefoerdert: true, annuitaet: ann
        });
        assert.equal(r.income, income);
        assert.equal(r.variant, 'gefoerdert');
        assert.ok(r.reductionPercent > 0, 'Familienabschlag angewendet');
        assert.equal(r.amount, expected, `${persons} P Familie, ${income} €, ${size} m², ${ann} €`);
    }
});

test('Tirol: gefördert ohne Annuität → Mietzinsbeihilfe mit Hinweis (Review H4)', () => {
    const base = { monthlyRent: 600, apartmentSize: 50, annualNetMonthly: 1500 };
    const plain = B.calculateWohnbeihilfeTirol(P(base));
    const satz = ' Geförderte Wohnung angegeben, aber keine Annuität: berechnet ist die Mietzinsbeihilfe (gilt für nicht geförderte Wohnungen). Für die Wohnbeihilfe für geförderte Wohnungen (Punkt 7) bitte die Annuität angeben.';
    for (const annuitaet of [undefined, null, 0]) {
        const r = B.calculateWohnbeihilfeTirol(P({ ...base, gefoerdert: true, annuitaet }));
        assert.equal(r.amount, plain.amount);
        assert.equal(r.warning, plain.warning + satz);
    }
    assert.ok(!plain.warning.includes('keine Annuität'));
    assert.deepEqual(B.calculateWohnbeihilfeTirol(P({ ...base, gefoerdert: false })), plain);
    // über die ganze Kette (Normalisierung: Annuität leer → null)
    const s = { federalState: 'tyrol', monthlyGross: 2000, familyStatus: 'single', childrenAges: [], children: [], monthlyRent: 600, apartmentSize: 50, housingType: 'rent' };
    assert.match(runScenario({ ...s, gefoerdert: true, annuitaet: '' }).benefits.wohnbeihilfe.warning, /aber keine Annuität/);
    assert.ok(!/keine Annuität/.test(runScenario(s).benefits.wohnbeihilfe.warning));
});

test('Tirol: Gemeindesätze – Verteilung wie im Warntext (Review H5)', () => {
    const rates = Object.values(B.data.wohnbeihilfe.tyrol.gemeindeRates);
    assert.equal(rates.length, 277);
    assert.equal(rates.filter(v => v === 4).length, 207);
    assert.equal(rates.filter(v => v < 4).length, 52);
    assert.equal(rates.filter(v => v > 4).length, 18);
    assert.equal(rates.filter(v => v === 3).length, 10);
    const none = B.calculateWohnbeihilfeTirol(P({ monthlyRent: 1000, apartmentSize: 50, annualNetMonthly: 1000 }));
    assert.ok(none.warning.includes(TIROL_SATZ_NEU));
    assert.ok(B.data.wohnbeihilfe.tyrol._note.includes('in 207 von 277 Gemeinden; in 52 Gemeinden niedriger, in 18 höher'));
});

test('Vorarlberg: Betriebskosten → Miete ohne BK + Pauschale 2,80 €/m² (§ 7 Abs. 3)', () => {
    const base = { monthlyRent: 500, apartmentSize: 50, annualNetMonthly: 1500 };
    const plain = B.calculateWohnbeihilfeVorarlberg(P(base));
    const r = B.calculateWohnbeihilfeVorarlberg(P({ ...base, betriebskostenInput: 200 }));
    assert.equal(plain.ratePerSqm, 10);
    assert.equal(r.ratePerSqm, 8.8, '300 / 50 + 2,80');
    assert.equal(r.assessableHousingCost, 440);
    assert.equal(r.reasonableHousingCost, plain.reasonableHousingCost);
    assert.match(r.warning, /eingegebene Miete ohne Betriebs- und Heizkosten/);
    assert.ok(!r.warning.includes('hier wird angenommen'));
    // gefoerdert wird ignoriert
    assert.deepEqual(B.calculateWohnbeihilfeVorarlberg(P({ ...base, gefoerdert: true, annuitaet: 100 })), plain);
});

test('Kärnten: Betriebskosten → Aufteilung laut Eingabe', () => {
    const base = { monthlyRent: 500, apartmentSize: 50, annualNetMonthly: 1200 };
    const plain = B.calculateWohnbeihilfeKaernten(P(base));
    const r = B.calculateWohnbeihilfeKaernten(P({ ...base, betriebskostenInput: 100 }));
    const explicit = B.calculateWohnbeihilfeKaernten(P({ ...base, hauptmietzins: 400, betriebskosten: 100 }));
    assert.equal(plain.pauschalmiete, true);
    assert.equal(r.pauschalmiete, false);
    assert.equal(r.hauptmietzins, 400);
    assert.equal(r.betriebskosten, 100);
    assert.equal(r.amount, explicit.amount);
    assert.notEqual(r.amount, plain.amount);
    assert.match(r.warning, /Aufteilung laut Eingabe/);
    // explizite Aufteilung (params.hauptmietzins) hat Vorrang
    assert.equal(B.calculateWohnbeihilfeKaernten(P({ ...base, hauptmietzins: 300, betriebskosten: 200, betriebskostenInput: 100 })).hauptmietzins, 300);
    assert.deepEqual(B.calculateWohnbeihilfeKaernten(P({ ...base, gefoerdert: true, annuitaet: 100 })), plain);
});

test('Burgenland: Betriebskosten → Hauptmietzins = (Miete − BK) / 1,10; gefördert nur Hinweis', () => {
    const base = { monthlyRent: 500, apartmentSize: 50, annualNetMonthly: 1000 };
    const plain = B.calculateWohnbeihilfeBurgenland(P(base));
    const r = B.calculateWohnbeihilfeBurgenland(P({ ...base, betriebskostenInput: 170 }));
    assert.equal(r.betriebskosten, 170);
    assert.equal(r.hauptmietzins, 300);
    assert.equal(r.pauschalmiete, false);
    assert.ok(!r.warning.includes('1,908'));
    assert.match(r.warning, /geteilt durch 1,10/);
    assert.equal(plain.hauptmietzins, Math.round((500 - 95.4) / 1.1 * 100) / 100);
    const g = B.calculateWohnbeihilfeBurgenland(P({ ...base, gefoerdert: true, annuitaet: 100 }));
    assert.equal(g.amount, plain.amount);
    assert.equal(g.warning, plain.warning + ' Geförderte/gemeinnützige Wohnung: angerechnet wird nach der Richtlinie nur der Finanzierungsanteil (Beilage A); das ist hier nicht nachgebaut, das Ergebnis ist eher zu hoch.');
});

// NÖ liest gefoerdert/annuitaet (Wohnzuschuss Modell 2009, test/noe.test.mjs)
test('Wien, Steiermark, OÖ: Felder werden ignoriert', () => {
    const filled = { gemeinde: 'Innsbruck', betriebskosten: 150, gefoerdert: true, annuitaet: 300 };
    for (const federalState of ['vienna', 'steiermark', 'upperAustria']) {
        for (const [, s] of grid()) {
            if (s.federalState !== federalState) continue;
            assert.deepEqual(runScenario({ ...s, ...filled }).benefits, runScenario(s).benefits, federalState);
        }
    }
});

// Formular (form.js ohne DOM): Hinweise je Land und Gemeinde-Optionen
const FormManager = createRequire(import.meta.url)('../js/form.js');
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
const landNames = Object.fromEntries([...indexHtml.matchAll(/<option value="(\w+)"(?: selected)?>([^<]+)<\/option>/g)]
    .filter(([, v]) => states.includes(v)).map(([, v, t]) => [v, t]));

test('form.js: Hinweis „wird in … nicht berücksichtigt“ (Review H2)', () => {
    for (const id of ['betriebskostenUnused', 'gefoerdertUnused']) {
        assert.ok(indexHtml.includes(`<small class="input-hint" id="${id}" style="display: none;"></small>`), id);
    }
    assert.equal(Object.keys(landNames).length, 9);
    const unused = {
        betriebskosten: ['vienna', 'lowerAustria', 'upperAustria', 'steiermark'],
        gefoerdert: ['vienna', 'upperAustria', 'steiermark', 'vorarlberg', 'carinthia', 'burgenland'],
    };
    for (const [field, list] of Object.entries(unused)) {
        for (const state of states) {
            const text = FormManager.unusedFieldHint(field, state, landNames[state]);
            if (list.includes(state)) assert.ok(text.startsWith(`In ${landNames[state]} wird dieses Feld nicht berücksichtigt`), `${field} ${state}`);
            else assert.equal(text, '', `${field} ${state}`);
        }
    }
    assert.equal(FormManager.unusedFieldHint('betriebskosten', 'lowerAustria', 'Niederösterreich'),
        'In Niederösterreich wird dieses Feld nicht berücksichtigt (der Aufwand ist dort die Annuität).');
    assert.equal(FormManager.unusedFieldHint('betriebskosten', 'vienna', 'Wien'), 'In Wien wird dieses Feld nicht berücksichtigt.');
    assert.equal(FormManager.unusedFieldHint('gemeinde', 'vienna', 'Wien'), '');
});

test('form.js: Annuität-Hinweis Salzburg und Gemeinde-Optionen (Review H1, H7)', () => {
    const sbg = FormManager.ANNUITAET_HINTS.salzburg;
    for (const s of ['Finanzierungsbeitrag/Annuität', 'Erhaltungs- und Verbesserungsbeitrag (EVB)', 'Rücklage', '§ 32 Abs. 2 S.WFG 2025', 'ohne Betriebskosten, Heizkosten und Umsatzsteuer']) {
        assert.ok(sbg.includes(s), s);
    }
    assert.deepEqual(FormManager.SALZBURG_GEMEINDEN.map(([v]) => v), ['sbg-stadt', 'sbg-stadtgemeinde', 'sbg-umland', 'sbg-sonstige']);
    assert.deepEqual(Object.keys(B.SALZBURG_GEMEINDE_CATEGORY).sort(), FormManager.SALZBURG_GEMEINDEN.map(([v]) => v).sort());
    const label = Object.fromEntries(FormManager.SALZBURG_GEMEINDEN);
    assert.equal(label['sbg-stadtgemeinde'], 'größere Stadtgemeinde (Bischofshofen, Hallein …)');
    assert.equal(label['sbg-umland'], 'Umlandgemeinde der Stadt Salzburg');
    const hint = FormManager.GEMEINDE_HINTS.salzburg;
    assert.ok(hint.includes('12,57 bzw. 11,17 €/m²'));
    for (const g of ['Bischofshofen', 'Hallein', 'Neumarkt am Wallersee', 'Saalfelden am Steinernen Meer', 'Seekirchen am Wallersee', 'St. Johann im Pongau', 'Zell am See',
        'Bergheim', 'Hallwang', 'Koppl', 'Elsbethen', 'Anif', 'Grödig', 'Wals-Siezenheim']) assert.ok(hint.includes(g), g);
});
