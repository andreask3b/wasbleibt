// Länderwerte: every Land/category is either sourced (official URL + Stand) or visibly flagged "ungeprüft";
// the sourced values match the official texts; berechnungen.html shows the same status and sources.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BenefitsCalculator as B, data, readPage, textOf, sectionById, euro, round2, runScenario } from './helpers.mjs';

const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)*(gv\.at|bka\.gv\.at|wien\.gv\.at|steiermark\.at|burgenland\.at|ktn\.gv\.at|noe\.gv\.at|salzburg\.gv\.at|tirol\.gv\.at|vorarlberg\.at|statistik\.at)\//;
const CATEGORIES = ['sozialhilfe', 'wohnbeihilfe', 'kinderbetreuung'];
const STATUS = new Set(['belegt', 'teilweise', 'ungeprüft']);

function selectStates() {
    const html = readPage('index.html');
    const select = html.slice(html.indexOf('<select id="federalState">'), html.indexOf('</select>', html.indexOf('<select id="federalState">')));
    return [...select.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]);
}

test('Jedes Land im Rechner: je Kategorie belegt (amtliche URL + Stand) oder als ungeprüft gekennzeichnet', () => {
    const states = selectStates();
    assert.equal(states.length, 9);
    for (const st of states) {
        const l = data.laenderStatus[st];
        assert.ok(l, `${st}: laenderStatus fehlt`);
        assert.ok(l.name, `${st}: name fehlt`);
        for (const c of CATEGORIES) {
            const e = l[c];
            assert.ok(e, `${st}.${c} fehlt`);
            assert.ok(STATUS.has(e.status), `${st}.${c}: status "${e.status}"`);
            assert.match(e.stand || '', /^2026-\d\d-\d\d$/, `${st}.${c}: Stand fehlt`);
            assert.ok(Array.isArray(e.sources) && e.sources.length > 0, `${st}.${c}: keine Quelle`);
            for (const u of e.sources) assert.match(u, OFFICIAL, `${st}.${c}: Quelle nicht amtlich: ${u}`);
            if (e.status === 'belegt') assert.ok(!/ungeprüft/.test(e.label), `${st}.${c}: belegt, aber Label "ungeprüft"`);
            else assert.match(e.label, /ungeprüft/, `${st}.${c}: nicht belegt, aber ohne "ungeprüft"`);
        }
    }
});

test('Sozialhilfe: jedes Land hat eigene belegte Werte oder trägt "Wiener Werte, ungeprüft"', () => {
    for (const st of selectStates()) {
        const label = data.laenderStatus[st].sozialhilfe.label;
        if (st === 'vienna') continue;
        const cfg = data.sozialhilfeLaender[st];
        if (cfg) {
            assert.match(cfg._source, OFFICIAL, `${st}: Quelle`);
            assert.equal(cfg._status, 'verifiziert 2026');
            assert.match(cfg._stand, /^2026-/);
        } else {
            assert.equal(label, 'Wiener Werte, ungeprüft', `${st}: ohne Landeswerte muss "Wiener Werte, ungeprüft" stehen`);
        }
    }
});

test('Fallback: Land ohne Konfiguration rechnet mit Wiener Werten und wird als "Wiener Werte, ungeprüft" ausgewiesen', () => {
    const saved = B.data.sozialhilfeLaender.burgenland;
    const savedStatus = B.data.laenderStatus.burgenland;
    try {
        delete B.data.sozialhilfeLaender.burgenland;
        delete B.data.laenderStatus.burgenland;
        const { benefits } = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 500, housingType: 'rent', federalState: 'burgenland' });
        assert.equal(benefits.sozialhilfe.fallbackWien, true);
        const note = B.getLandNote('burgenland', benefits);
        assert.ok(note.ungeprueft);
        for (const item of note.items) assert.equal(item.label, 'Wiener Werte, ungeprüft');
    } finally {
        B.data.sozialhilfeLaender.burgenland = saved;
        B.data.laenderStatus.burgenland = savedStatus;
    }
});

test('Ergebnis-Hinweis (Länderhinweis) zeigt ungeprüfte Kategorien', () => {
    const html = readPage('index.html');
    assert.match(html, /id="landNote"/);
    const stmk = B.getLandNote('steiermark');
    assert.match(stmk.text, /Kinderbetreuung Sozialstaffel 2026\/27 belegt, Essen: Schätzwert, ungeprüft/);
    const ooe = B.getLandNote('upperAustria');
    assert.ok(ooe.ungeprueft);
    assert.match(ooe.text, /Wohnbeihilfe Näherung, ungeprüft/);
    const wien = B.getLandNote('vienna');
    assert.ok(!wien.ungeprueft);
});

test('berechnungen.html #laender: Status-Labels und alle Quellen je Land', () => {
    const html = sectionById(readPage('berechnungen.html'), 'laender');
    const text = textOf(html);
    for (const st of selectStates()) {
        const l = data.laenderStatus[st];
        assert.ok(text.includes(l.name), `${st}: Name fehlt`);
        for (const c of CATEGORIES) {
            assert.ok(text.includes(l[c].label), `${st}.${c}: Label "${l[c].label}" fehlt`);
            for (const u of l[c].sources) assert.ok(html.includes(u.replace(/&/g, '&amp;')), `${st}.${c}: Quelle ${u} fehlt`);
        }
    }
    assert.ok(text.includes('Wiener Werte, ungeprüft'), 'Erklärung "Wiener Werte, ungeprüft" fehlt');
});

// ---- Werte gegen die Quellen ----

test('Steiermark Sozialunterstützung 2026 (StSUG-DVO § 3, StSUG § 8)', () => {
    const c = data.sozialhilfeLaender.steiermark;
    assert.equal(c.single, 1168.40);
    const r = x => Math.round(x * 100) / 100;
    assert.equal(r(c.single * 0.70), c.couplePerPerson);
    assert.deepEqual(c.minorRates, [0.25, 0.20, 0.15, 0.125, 0.12].map(p => r(c.single * p)));
    assert.deepEqual(c.singleParentSupplement, [0.09, 0.06, 0.03].map(p => r(c.single * p)));
    // Alleinstehend ohne Einkommen, 600 € Wohnkosten: 60 % Lebensunterhalt + Wohnkosten bis 55 %
    const sh = B.calculateSozialhilfeLand({ numChildren: 0, monthlyNetIncome: 0, monthlyRent: 600, familyStatus: 'single' }, 'steiermark');
    assert.equal(sh.amount, 1301.04);
    const low = B.calculateSozialhilfeLand({ numChildren: 0, monthlyNetIncome: 0, monthlyRent: 300, familyStatus: 'single' }, 'steiermark');
    assert.equal(low.amount, r(1168.40 * 0.6 + 300), 'Wohnanteil höchstens tatsächliche Kosten');
});

test('Steiermark: keine Wohnunterstützung bei Anspruch auf Sozialunterstützung (StWUG § 2 Abs. 8)', () => {
    const { benefits } = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 600, housingType: 'rent', federalState: 'steiermark' });
    assert.ok(benefits.sozialhilfe.amount > 0);
    assert.equal(benefits.wohnbeihilfe.amount, 0);
});

test('Steiermark Wohnunterstützung (StWUG-DVO §§ 2, 4–6)', () => {
    const r = B.calculateWohnbeihilfeSteiermark({ householdSize: 1, childrenAges: [], annualIncomeMonthly: 1500, monthlyRent: 500 });
    assert.equal(r.amount, 95.38); // 196,91 × (1 − (1500 − 1308,39) / (1680 − 1308,39))
    const full = B.calculateWohnbeihilfeSteiermark({ householdSize: 3, childrenAges: [4, 7], annualIncomeMonthly: 2300, monthlyRent: 700 });
    // (2300 − 130 − 175) / (0,5 + 0,5 + 2 × 0,3) = 1246,88 < Untergrenze → voller Höchstbetrag für 3 Personen
    assert.equal(full.amount, 265.82);
    const over = B.calculateWohnbeihilfeSteiermark({ householdSize: 1, childrenAges: [], annualIncomeMonthly: 1700, monthlyRent: 500 });
    assert.equal(over.amount, 0);
    const capped = B.calculateWohnbeihilfeSteiermark({ householdSize: 1, childrenAges: [], annualIncomeMonthly: 1000, monthlyRent: 150 });
    assert.equal(capped.amount, 150, 'höchstens die Wohnungskosten');
});

test('Steiermark Kinderbetreuung: Sozialstaffel 2026/27', () => {
    const c = B.CHILDCARE_COSTS.steiermark;
    // Stufe 1 (bis 2.266,50 €): Kindergarten ganztags 0 €, Krippe ganztags 95,30 €
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 4, fullDay: true }, 1, 2000), 0);
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 1, fullDay: true }, 1, 2000), 95.30);
    // Stufe 10 (über 3.777,58 €): 302,25 € / 397,55 €; verpflichtendes Jahr halbtags frei
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 4, fullDay: true }, 1, 5000), 302.25);
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 2, fullDay: true }, 1, 5000), 397.55);
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 5, fullDay: false }, 1, 5000), 0);
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 5, fullDay: true }, 1, 5000), 120.90);
    // Rückstufung je weiterem Kind: Stufe 10 → 9 bei 2 Kindern
    assert.equal(B.getSozialstaffelBeitrag(c, { age: 4, fullDay: true }, 2, 5000), 272.00);
});

test('Wien Wohnbeihilfe nach WrWbG (§§ 4, 6–8)', () => {
    const r = B.calculateWohnbeihilfeVienna({ householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [], monthlyNetIncome: 1300, monthlyRent: 600, apartmentSize: 50 });
    // Nullzumutbarkeitsgrenze 75 % × 1.229,89; Stufe 277 € zu 50 %, Rest zu 70 %; 60 m² × 8,76 €
    assert.equal(Math.round(r.zeroLimit * 100) / 100, 922.42);
    assert.equal(r.assessableHousingCost, 525.6);
    assert.equal(r.amount, 316.69);
    assert.equal(Math.round(r.incomeLimit * 100) / 100, 1706.29);
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-wohnbeihilfe-wien'));
    assert.ok(block.includes(euro(r.amount)), 'Beispiel auf berechnungen.html');
    const st = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-wohnunterstuetzung'));
    assert.ok(st.includes('€95,38'), 'Steiermark-Beispiel auf berechnungen.html');
});

test('Länder-Sozialhilfe: Wohnbeihilfe-Zusammenspiel laut Landesrecht', () => {
    const base = { numChildren: 0, monthlyNetIncome: 0, monthlyRent: 600, familyStatus: 'single' };
    // NÖ: Wohnbeihilfe mindert den Wohnanteil; OÖ: zählt als Einkommen; Tirol: Alleinstehende max. 825 € Wohnen
    assert.equal(B.calculateSozialhilfeLand({ ...base, wohnbeihilfe: 200 }, 'lowerAustria').amount, 1029.89);
    assert.equal(B.calculateSozialhilfeLand({ ...base, wohnbeihilfe: 200 }, 'upperAustria').amount, 1029.89);
    const ti = B.calculateSozialhilfeLand({ ...base, monthlyRent: 1000 }, 'tyrol');
    assert.equal(ti.housing, 825);
    // Burgenland: keine Wohnbeihilfe neben Sozialunterstützung
    const { benefits } = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 600, housingType: 'rent', federalState: 'burgenland' });
    assert.equal(benefits.wohnbeihilfe.amount, 0);
    assert.equal(benefits.sozialhilfe.amount, 1229.89);
});

test('Länder-Sozialhilfe: Beträge laut Landesquellen 2026', () => {
    const sl = data.sozialhilfeLaender;
    for (const st of ['lowerAustria', 'upperAustria', 'salzburg', 'carinthia', 'burgenland', 'tyrol', 'vorarlberg']) {
        assert.equal(sl[st].single, 1229.89, st);
        assert.equal(sl[st].couplePerPerson, 860.92, st);
    }
    assert.deepEqual(sl.lowerAustria.minorRates, [307.47, 245.98, 184.48, 153.74, 147.59]);
    assert.deepEqual(sl.upperAustria.minorRates, sl.lowerAustria.minorRates);
    assert.deepEqual(sl.salzburg.minorRates, [307.47]);
    assert.deepEqual(sl.carinthia.minorRates, [258.28]);
    assert.deepEqual(sl.burgenland.minorRates, [282.87]);
});

test('Wien Wohnbeihilfe: Übergröße nach § 8 Abs. 1 WrWbG (Auslegung: anteilige Kosten)', () => {
    const base = { householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [], monthlyNetIncome: 1300 };
    const oversize = B.calculateWohnbeihilfeVienna({ ...base, monthlyRent: 700, apartmentSize: 100 });
    // 700 × 60/100 = 420 (unter dem Höchstsatz 60 × 8,76 = 525,60)
    assert.equal(oversize.assessableHousingCost, 420);
    assert.equal(oversize.amount, 211.09);
    const capped = B.calculateWohnbeihilfeVienna({ ...base, monthlyRent: 1000, apartmentSize: 100 });
    // 1.000 × 60/100 = 600, daher Höchstsatz 525,60
    assert.equal(capped.assessableHousingCost, 525.6);
    assert.equal(capped.amount, 316.69);
});

test('Wien: Wechsel zwischen Wohnbeihilfe und Mindestsicherung (§ 3 Abs. 5 WrWbG)', () => {
    const couple = runScenario({
        monthlyGross: 3000, familyStatus: 'married', partnerIncome: 0, monthlyRent: 900,
        apartmentSize: 75, children: [{ age: 2 }], childrenAges: [2], federalState: 'vienna', housingType: 'rent'
    });
    assert.equal(couple.benefits.wohnbeihilfe.amount, 395.21);
    assert.equal(couple.benefits.sozialhilfe.amount, 0);
    assert.equal(couple.benefits.sozialhilfe.excludedBy, 'wohnbeihilfe');
    assert.equal(round2(couple.benefits.disposableIncome), 2091.01);

    // 1 Person, 1.500 € brutto, 600 € Miete, 120 m²: beide Leistungen wären positiv, MS ist höher
    const aloneWbh = B.calculateWohnbeihilfeVienna({
        householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [],
        monthlyNetIncome: 1269.45, monthlyRent: 600, apartmentSize: 120
    });
    const aloneSh = B.calculateSozialhilfe({ householdSize: 1, numChildren: 0, monthlyNetIncome: 1269.45, monthlyRent: 600 });
    assert.equal(aloneWbh.amount, 112.48);
    assert.equal(aloneSh.amount, 252.97);
    assert.ok(aloneSh.amount > aloneWbh.amount);
    const msWins = runScenario({
        monthlyGross: 1500, familyStatus: 'single', monthlyRent: 600, apartmentSize: 120,
        federalState: 'vienna', housingType: 'rent'
    });
    assert.equal(msWins.benefits.sozialhilfe.amount, 252.97);
    assert.equal(msWins.benefits.wohnbeihilfe.amount, 0);
    assert.equal(msWins.benefits.wohnbeihilfe.reason, 'Kein Anspruch bei Bezug von Mindestsicherung');
});

test('Tirol und Vorarlberg: Kinder- und AE-Sätze = Prozentsätze × 1.229,89 €', () => {
    const sl = data.sozialhilfeLaender;
    const r = x => Math.round(x * 100) / 100;
    const az = 1229.89;
    assert.equal(sl.tyrol.minorRatesMode, 'byCount');
    assert.deepEqual(sl.tyrol.minorRates, [0.30, 0.25, 0.21, 0.17, 0.14, 0.12].map(p => r(az * p)));
    assert.deepEqual(sl.tyrol.singleParentSupplement, [0.10, 0.075, 0.05, 0.03].map(p => r(az * p)));
    assert.equal(sl.vorarlberg.minorRatesMode, 'byRank');
    assert.deepEqual(sl.vorarlberg.minorRates, [0.32, 0.32, 0.32, 0.22, 0.22, 0.22, 0.17].map(p => r(az * p)));
    assert.deepEqual(sl.vorarlberg.singleParentSupplement, [r(az * 0.03)]);
    const vbg = B.calculateSozialhilfeLand({
        numChildren: 4, monthlyNetIncome: 0, monthlyRent: 0, familyStatus: 'single'
    }, 'vorarlberg');
    assert.equal(vbg.maxEntitlement, 2828.75);
});
