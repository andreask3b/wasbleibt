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
    const noe = B.getLandNote('lowerAustria');
    assert.ok(noe.ungeprueft);
    assert.match(noe.text, /Wohnbeihilfe Wohnzuschuss Modell 2009 \(§ 48 WFRL 2019\)/);
    assert.ok(!/Näherung/.test(noe.text), 'NÖ: kein Näherungs-Label mehr');
    assert.equal(noe.items.find(i => i.key === 'wohnbeihilfe').status, 'teilweise');
    const ooe = B.getLandNote('upperAustria');
    assert.ok(!/Wohnbeihilfe Näherung/.test(ooe.text), 'OÖ: Wohnbeihilfe ist belegt');
    assert.match(ooe.text, /Wohnbeihilfe belegt/);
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

// ---- Oberösterreich: Wohnbeihilfe nach Oö. WBH-VO 2012 (idF LGBl. 79/2025) und Oö. WFG 1993 §§ 23–25 ----
// Handrechnung: gewichtetes Einkommen = Faktor × 580 + 100; zumutbar = Einkommen − gewichtetes Einkommen;
// anrechenbar = min(Wohnungsaufwand, min(Fläche, 45 + 15 × (n−1)) × 3,70); WBH = anrechenbar − zumutbar, max. 300, ab 7 €.
const ooe = (o) => B.calculateWohnbeihilfeOOE({ householdSize: 1, monthlyNetIncome: 1450, monthlyRent: 520, apartmentSize: 65, housingType: 'rent', ...o });

test('OÖ Wohnbeihilfe: Status belegt, Werte = Verordnung 2026 (keine 2027-Werte)', () => {
    const st = data.laenderStatus.upperAustria.wohnbeihilfe;
    assert.equal(st.status, 'belegt');
    assert.ok(!/ungeprüft/.test(st.label));
    assert.match(st.stand, /^2026-12-07$/);
    assert.ok(st.sources.some(u => /ris\.bka\.gv\.at.*20000661/.test(u)), 'Wohnbeihilfen-VO');
    assert.ok(st.sources.some(u => /ris\.bka\.gv\.at.*10000366/.test(u)), 'Oö. WFG 1993');
    const c = data.wohnbeihilfe.upperAustria;
    assert.deepEqual(c.weightingFactors, { one: 2.44, two: 3.84, further: 0.8 }); // 2027: 2,48 / 3,91
    assert.deepEqual(c.appropriateSize, { first: 45, further: 15 });            // 2027: 50/70/85/95
    assert.equal(c.sockelbetrag, 580);
    assert.equal(c.teuerungsfreibetrag, 100);
    assert.equal(c.maxRatePerSqm, 3.7);
    assert.equal(c.maxBenefit, 300);
    assert.equal(c.minBenefit, 7);
    assert.equal(c.geringfuegigkeitsgrenze, 551.1);
    assert.equal(c._status, 'verifiziert 2026');
});

test('OÖ Wohnbeihilfe: Normalfall (Beispiel Land OÖ: 1 Person, 1.450 €, 520 €, 65 m²)', () => {
    // gewichtet 2,44 × 580 + 100 = 1.515,20 > 1.450 → zumutbar 0; anrechenbar min(520; 45 m² × 3,70 = 166,50) = 166,50
    const r = ooe({});
    assert.equal(r.weightedIncome, 1515.2);
    assert.equal(r.reasonableHousingCost, 0);
    assert.equal(r.assessableHousingCost, 166.5);
    assert.equal(r.amount, 166.5);
    // Einkommen 1.600: zumutbar 84,80 → 166,50 − 84,80 = 81,70
    assert.equal(ooe({ monthlyNetIncome: 1600 }).amount, 81.7);
});

test('OÖ Wohnbeihilfe: Flächen- und Kostendeckel (Beispiel Land OÖ: 4 Personen, 89 m², 705,10 €)', () => {
    // Faktor 3,84 + 0,8 + 0,8 = 5,44 → 3.155,20 + 100 = 3.255,20; zumutbar 3.355 − 3.255,20 = 99,80
    // angemessen 45 + 3 × 15 = 90 m², tatsächlich 89 m² → 89 × 3,70 = 329,30 (< 705,10); WBH 329,30 − 99,80 = 229,50
    const r = ooe({ householdSize: 4, monthlyNetIncome: 3355, monthlyRent: 705.10, apartmentSize: 89 });
    assert.equal(r.weightedIncome, 3255.2);
    assert.equal(r.assessableHousingCost, 329.3);
    assert.equal(round2(r.reasonableHousingCost), 99.8);
    assert.equal(r.amount, 229.5);
    // Wohnung größer als angemessen (120 m²): Deckel bei 90 m² → 333,00; zumutbar 99,80 → 233,20
    assert.equal(ooe({ householdSize: 4, monthlyNetIncome: 3355, monthlyRent: 1200, apartmentSize: 120 }).amount, 233.2);
    // Miete unter dem Deckel: 100 € Aufwand, Einkommen unter der Grenze → 100,00
    assert.equal(ooe({ monthlyRent: 100, apartmentSize: 45, monthlyNetIncome: 1000 }).amount, 100);
    // kleine Wohnung (30 m²): Deckel 30 × 3,70 = 111,00
    assert.equal(ooe({ monthlyRent: 400, apartmentSize: 30, monthlyNetIncome: 1000 }).amount, 111);
});

test('OÖ Wohnbeihilfe: Höchstbetrag 300 € gilt für die Differenz, nicht für den Aufwand', () => {
    // 4 Personen, 3.000 € < 3.255,20 → zumutbar 0; anrechenbar 90 m² × 3,70 = 333,00 → WBH 333 → gedeckelt 300
    const r = ooe({ householdSize: 4, monthlyNetIncome: 3000, monthlyRent: 900, apartmentSize: 90 });
    assert.equal(r.assessableHousingCost, 333);
    assert.equal(r.amount, 300);
    // 5 Personen: Deckel 105 m² × 3,70 = 388,50 → ebenfalls 300 bei niedrigem Einkommen
    assert.equal(ooe({ householdSize: 5, monthlyNetIncome: 2000, monthlyRent: 1100, apartmentSize: 105 }).amount, 300);
    // knapp darunter: 3.255,20 + 33 = 3.288,20 → zumutbar 33,00 → 333 − 33 = 300 exakt; 3.298,20 → 323 → 290
    assert.equal(ooe({ householdSize: 4, monthlyNetIncome: 3298.2, monthlyRent: 900, apartmentSize: 90 }).amount, 290);
});

test('OÖ Wohnbeihilfe: Einkommensgrenzen (Obergrenzen laut Land OÖ, mit Teuerungsfreibetrag)', () => {
    // Obergrenze = Faktor × 580 + 100 + Deckel(angemessene Fläche × 3,70) − 7; dort genau 7,00 €, 1 Cent darüber nichts
    const cases = [
        [1, 1674.70, 45, 166.5],  // 1.515,20 + 166,50 − 7
        [2, 2542.20, 60, 222],    // 2.327,20 + 222 − 7
        [3, 3061.70, 75, 277.5],  // 2.791,20 + 277,50 − 7
        [4, 3581.20, 90, 333],    // 3.255,20 + 333 − 7
        [5, 4100.70, 105, 388.5]  // 3.719,20 + 388,50 − 7
    ];
    for (const [n, limit, area, cap] of cases) {
        const at = ooe({ householdSize: n, monthlyNetIncome: limit, monthlyRent: 2000, apartmentSize: area });
        assert.equal(at.amount, 7, `${n} Personen bei ${limit}`);
        assert.equal(round2(at.incomeLimit), limit, `${n} Personen: Obergrenze`);
        assert.equal(at.assessableHousingCost, cap);
        const over = ooe({ householdSize: n, monthlyNetIncome: round2(limit + 0.01), monthlyRent: 2000, apartmentSize: area });
        assert.equal(over.amount, 0, `${n} Personen über ${limit}`);
        assert.equal(over.eligible, false);
    }
});

test('OÖ Wohnbeihilfe: Geringfügigkeitsgrenze (§ 23 Abs. 4 WFG) und Eigentum', () => {
    assert.equal(ooe({ monthlyNetIncome: 551.10 }).amount, 0);
    assert.match(ooe({ monthlyNetIncome: 551.10 }).reason, /Geringfügigkeitsgrenze/);
    assert.equal(ooe({ monthlyNetIncome: 551.11 }).amount, 166.5);
    // Je Person, nicht die Haushaltssumme: 525 + 525 = 1.050 über der Grenze, aber niemand allein
    const split = ooe({
        householdSize: 2, monthlyNetIncome: 1050, monthlyRent: 700, apartmentSize: 70,
        annualNetOwnMonthly: 525, annualNetPartnerMonthly: 525
    });
    assert.equal(split.amount, 0);
    assert.match(split.reason, /Geringfügigkeitsgrenze/);
    // Eine Person allein über der Grenze reicht (Partner:in ohne Einkommen)
    assert.ok(ooe({
        householdSize: 2, monthlyNetIncome: 1600, monthlyRent: 700, apartmentSize: 70,
        annualNetOwnMonthly: 1600, annualNetPartnerMonthly: 0
    }).amount > 0);
    for (const t of ['owned', 'loan']) {
        const r = ooe({ housingType: t });
        assert.equal(r.amount, 0);
        assert.match(r.reason, /Eigentum/);
    }
});

test('OÖ Wohnbeihilfe: Geringfügigkeitsgrenze je Person im Rechner (Paar 450/450, 500/500, 1.600/0)', () => {
    const base = { familyStatus: 'married', monthlyRent: 700, apartmentSize: 70, housingType: 'rent', federalState: 'upperAustria' };
    // Review F1: beide je 450 € brutto — Jahresnetto/12 = 525,00 je Person, Haushaltssumme 1.050 > 551,10,
    // aber niemand allein über der Grenze → keine Wohnbeihilfe
    const low = runScenario({ ...base, monthlyGross: 450, partnerIncome: 450 });
    assert.equal(low.tax.annualNet / 12, 525);
    assert.equal(low.partner.annualNet / 12, 525);
    assert.equal(low.benefits.wohnbeihilfe.amount, 0);
    assert.match(low.benefits.wohnbeihilfe.reason, /Geringfügigkeitsgrenze/);
    // 1.600 € + 0 €: nur eine Person hat eigenes Einkommen, das liegt über 551,10 → Anspruch
    const one = runScenario({ ...base, monthlyGross: 1600, partnerIncome: 0 });
    assert.ok(one.benefits.wohnbeihilfe.amount > 0);
    assert.equal(one.benefits.wohnbeihilfe.amount, 222); // 2 Personen, zumutbar 0, 60 m² × 3,70
    // Review-Fall 500 € + 500 €: laufendes Brutto je 500 < 551,10. Auslegung Jahresnetto/12:
    // 7.000 / 12 = 583,33 je Person, also über der Grenze → Wohnbeihilfe 222,00 (nicht 0).
    const mid = runScenario({ ...base, monthlyGross: 500, partnerIncome: 500 });
    assert.equal(round2(mid.tax.annualNet / 12), 583.33);
    assert.equal(mid.benefits.wohnbeihilfe.amount, 222);
});

test('OÖ Wohnbeihilfe im Rechner: Basis Jahresnetto/12, Wiring über calculateAllBenefits', () => {
    const sc = runScenario({ monthlyGross: 1600, familyStatus: 'single', monthlyRent: 520, apartmentSize: 65, housingType: 'rent', federalState: 'upperAustria' });
    const inc = sc.tax.annualNet / 12;
    const hand = Math.max(0, round2(166.5 - Math.max(0, inc - 1515.2)));
    assert.ok(inc > 1515.2 && inc < 1674.7, `Einkommen ${inc}`); // über dem gewichteten Einkommen → Differenzrechnung
    assert.ok(hand >= 7);
    assert.equal(sc.benefits.wohnbeihilfe.amount, hand); // 166,50 − (1.574,02 − 1.515,20) = 107,68
    // Familienbeihilfe zählt nicht zum Einkommen: ein Kind ändert die Basis nicht, nur Faktor/Fläche
    const kid = runScenario({ monthlyGross: 1900, familyStatus: 'single', monthlyRent: 700, apartmentSize: 60, children: [{ age: 5 }], childrenAges: [5], housingType: 'rent', federalState: 'upperAustria' });
    const inc2 = kid.tax.annualNet / 12;
    // 2 Personen: 3,84 × 580 + 100 = 2.327,20 ≥ Einkommen → zumutbar 0; 60 m² × 3,70 = 222
    assert.ok(inc2 < 2327.2);
    assert.equal(kid.benefits.wohnbeihilfe.amount, 222);
});

test('OÖ: Wohnbeihilfe zählt als Einkommen der Sozialhilfe (Oö. SOHAG § 9 Abs. 2) – Zusammenspiel im Rechner', () => {
    const sc = runScenario({ monthlyGross: 900, familyStatus: 'single', monthlyRent: 520, apartmentSize: 65, housingType: 'rent', federalState: 'upperAustria' });
    // Einkommen unter 1.515,20 → Wohnbeihilfe 166,50; Sozialhilfe um genau diesen Betrag niedriger als ohne Wohnbeihilfe
    assert.equal(sc.benefits.wohnbeihilfe.amount, 166.5);
    const ohne = B.calculateSozialhilfeLand({ numChildren: 0, familyStatus: 'single', housingType: 'rent', monthlyGross: 900, monthlyNetIncome: sc.tax.netLaufend, monthlyRent: 520, wohnbeihilfe: 0 }, 'upperAustria');
    assert.ok(ohne.amount > 166.5);
    assert.equal(sc.benefits.sozialhilfe.amount, round2(ohne.amount - 166.5));
    // Wohnbeihilfe wird NICHT ausgeschlossen (anders als Stmk/Bgld)
    assert.ok(sc.benefits.wohnbeihilfe.eligible);
    // Gegenprobe NÖ (Wohnbeihilfe mindert Wohnanteil) bleibt wie belegt
    assert.equal(B.calculateSozialhilfeLand({ numChildren: 0, monthlyNetIncome: 0, monthlyRent: 600, familyStatus: 'single', wohnbeihilfe: 200 }, 'lowerAustria').amount, 1029.89);
});

test('berechnungen.html: OÖ-Wohnbeihilfe ohne Näherungs-Label, mit Quellen und Stand', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Oberösterreich -->');
    const ooeBlock = sec.slice(i, sec.indexOf('<!-- Salzburg -->'));
    assert.ok(i > 0 && ooeBlock.length > 500, 'OÖ-Abschnitt fehlt');
    assert.ok(!/Näherung|ungeprüft/.test(textOf(ooeBlock)), 'OÖ-Abschnitt trägt noch ein Näherungs-Label');
    for (const u of data.laenderStatus.upperAustria.wohnbeihilfe.sources) assert.ok(ooeBlock.includes(u.replace(/&/g, '&amp;')), `Quelle ${u}`);
    assert.ok(textOf(ooeBlock).includes('Stand 07.12.2026'));
    assert.ok(textOf(ooeBlock).includes('€1.674,70'), 'Einkommensobergrenze 1 Person');
    assert.ok(textOf(ooeBlock).includes('mindestens eine Person mit eigenem Einkommen über 551,10 €'));
    assert.match(textOf(ooeBlock), /Auslegung/);
    assert.match(textOf(ooeBlock), /Werbungskostenpauschale/);
    assert.match(textOf(ooeBlock), /Sozialhilfe/);
    // Laender-Abschnitt
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes('belegt (Oö. Wohnbeihilfen-VO 2012)'));
    // Das Näherungsmodell wird nicht mehr für OÖ ausgewiesen
    assert.ok(!/<td><strong>Oberösterreich<\/strong><\/td>\s*<td>€1\.451/.test(html));
});

// ---- Salzburg: (erweiterte) Wohnbeihilfe nach S.WFG 2025 §§ 31–33 und S.WFV 2025 §§ 23–25 mit Anlage A ----
// Handrechnung: zumutbar = Prozentsatz × Haushaltseinkommen; Prozentsatz = Anlage A (Spalte = Personen im Haushalt, Zeile = erste
// Stufe „bis“ ≥ Einkommen) − 4 je Kind − 3 Alleinerziehende − 1 ab 3 Kindern, mindestens 0, höchstens 25.
// maßgeblich = min(Miete; 12,57 × Fläche) × min(1; förderbare Fläche / Fläche); WBH = maßgeblich − zumutbar; ab 5 €.
// AUSLEGUNGEN (siehe wohnbeihilfe.salzburg._note) sind unten jeweils mit „Auslegung“ markiert.
const sbg = (o) => B.calculateWohnbeihilfeSalzburg({ householdSize: 1, numChildren: 0, familyStatus: 'single', monthlyNetIncome: 1650, monthlyRent: 640, apartmentSize: 80, housingType: 'rent', ...o });

test('Salzburg Wohnbeihilfe: Status teilweise, Quellen, Stand und Werte aus Gesetz/Verordnung 2026', () => {
    const st = data.laenderStatus.salzburg.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.match(st.label, /ungeprüft/);        // Miete = Bruttomiete, Hauptmietzins-Grenze/Gemeinde nicht prüfbar
    assert.ok(!/^Näherung, ungeprüft$/.test(st.label));
    assert.equal(st.stand, '2026-12-07');
    assert.ok(st.sources.some(u => /LrSbg&Gesetzesnummer=20001524/.test(u)), 'S.WFV 2025');
    assert.ok(st.sources.some(u => /LrSbg&Gesetzesnummer=20001522/.test(u)), 'S.WFG 2025');
    assert.ok(st.sources.some(u => /LSB40029026\/Anlage_A\.pdf/.test(u)), 'Anlage A');
    const c = data.wohnbeihilfe.salzburg;
    assert.equal(c._status, 'teilweise verifiziert 2026');
    assert.equal(c.zumutbarTable.rows.length, 101);
    assert.equal(c.zumutbarTable.firstUpTo, 668.1);
    assert.equal(c.zumutbarTable.step, 45.9);
    // Anlage A: Zeile „bis 1.677,90 €“ (Index 22) und letzte Zeile „bis 5.258,10 €“
    assert.deepEqual(c.zumutbarTable.rows[22], [14.25, 12, 10.5, 9, 9.75, 10.5]);
    assert.deepEqual(c.zumutbarTable.rows[100], [64.75, 57.25, 53, 50.75, 50.25, 50.75]);
    assert.equal(round2(668.1 + 22 * 45.9), 1677.9);
    assert.equal(round2(668.1 + 100 * 45.9), 5258.1);
    assert.equal(c.maxPct, 25);
    assert.deepEqual(c.reductions, { perChild: 4, singleParent: 3, manyChildren: 1, manyChildrenFrom: 3 });
    assert.deepEqual(c.appropriateSize, { bySize: [55, 65, 80, 90], furtherPerson: 10, singleParent: { base: 80, basePersons: 2, furtherPerson: 10 }, max: 150 });
    // Richtwert 9,31 € (ab 1.4.2026) + 35 % bzw. + 20 %, kaufmännisch auf 2 Stellen: 12,57 / 11,17
    assert.equal(round2(c.hauptmietzinsLimit.richtwert * 1.35), c.hauptmietzinsLimit.core);
    assert.equal(round2(c.hauptmietzinsLimit.richtwert * 1.2), c.hauptmietzinsLimit.other);
    assert.equal(c.hauptmietzinsLimit.core, 12.57);
    assert.equal(c.hauptmietzinsLimit.other, 11.17);
    assert.equal(c.minBenefit, 5);
});

test('Salzburg Wohnbeihilfe: Normalfall (Beispiel des Landes: Alleinerzieherin, 1 Kind, 1.650 €, 80 m², 640 €)', () => {
    // 2 Personen, „bis 1.677,90“: 12,00 % − 4 (Kind) − 3 (Alleinerziehende) = 5 % → 82,50; 640 − 82,50 = 557,50
    const r = sbg({ householdSize: 2, numChildren: 1 });
    assert.equal(r.tablePercent, 12);
    assert.equal(r.zumutbarPercent, 5);
    assert.equal(r.reasonableHousingCost, 82.5);
    assert.equal(r.eligibleArea, 80);
    assert.equal(r.assessableHousingCost, 640);
    assert.equal(r.amount, 557.5);
    // 1 Person, 1.200 €, 600 €, 50 m²: „bis 1.218,90“ = 6,75 % → 81,00; 600 − 81 = 519,00
    assert.equal(sbg({ monthlyNetIncome: 1200, monthlyRent: 600, apartmentSize: 50 }).amount, 519);
});

test('Salzburg Wohnbeihilfe: Einkommensstufen („bis“ inklusive), Nullstufe und 0 %-Bereich', () => {
    const o = { monthlyRent: 600, apartmentSize: 50 };
    // genau an der Stufengrenze 1.218,90 → 6,75 % → 1.218,90 × 6,75 % = 82,2758 → 82,28 (kaufmännisch) → 600 − 82,28 = 517,72
    const at = sbg({ ...o, monthlyNetIncome: 1218.9 });
    assert.equal(at.tablePercent, 6.75);
    assert.equal(at.reasonableHousingCost, 82.28);
    assert.equal(at.amount, 517.72);
    // 1 Cent darüber: nächste Stufe „bis 1.264,80“ = 7,50 % → 91,42 (1.218,91 × 7,5 % = 91,41825) → 508,58
    const over = sbg({ ...o, monthlyNetIncome: 1218.91 });
    assert.equal(over.tablePercent, 7.5);
    assert.equal(over.reasonableHousingCost, 91.42);
    assert.equal(over.amount, 508.58);
    // 0 %-Bereich 1 Person bis 805,80 €; 851,70 € → 0,75 %
    assert.equal(sbg({ ...o, monthlyNetIncome: 805.8 }).tablePercent, 0);
    assert.equal(sbg({ ...o, monthlyNetIncome: 805.8 }).amount, 600);
    assert.equal(sbg({ ...o, monthlyNetIncome: 805.81 }).tablePercent, 0.75);
    assert.equal(sbg({ ...o, monthlyNetIncome: 300 }).tablePercent, 0);       // unter der ersten Stufe 668,10
    assert.equal(sbg({ ...o, monthlyNetIncome: 668.1 }).tablePercent, 0);
    assert.equal(sbg({ ...o, householdSize: 2, monthlyNetIncome: 989.4 }).tablePercent, 0.75); // 2 Personen: 0 % bis 943,50, dann 0,75 % bis 989,40
    assert.equal(sbg({ ...o, householdSize: 2, monthlyNetIncome: 943.5 }).tablePercent, 0);
});

test('Salzburg Wohnbeihilfe: Spalte je Haushaltsgröße (Haushaltssumme, jede Person zählt) und ab 7 Personen', () => {
    // Zeile „bis 2.045,10“ (Einkommen 2.000): 1 P. 20,25 | 2 P. 18,00 | 3 P. 16,50 | 4 P. 15,00 | 5 P. 15,25 | 6 P. 15,75
    // (die Spalten sind NICHT monoton: 5 und 6 Personen liegen über 4 Personen)
    const expected = [20.25, 18, 16.5, 15, 15.25, 15.75];
    expected.forEach((pct, i) => assert.equal(B.salzburgPercent(data.wohnbeihilfe.salzburg, i + 1, 2000), pct, `${i + 1} Personen`));
    // Fußnote 1: ab der 7. Person je weitere Person −1 Prozentpunkt
    assert.equal(B.salzburgPercent(data.wohnbeihilfe.salzburg, 7, 2000), 14.75);
    assert.equal(B.salzburgPercent(data.wohnbeihilfe.salzburg, 8, 2000), 13.75);
    // Paar mit 2 Kindern = 4 Personen: 15,00 − 8 = 7 % von 2.000 = 140,00
    const fam = sbg({ householdSize: 4, numChildren: 2, familyStatus: 'married', monthlyNetIncome: 2000, monthlyRent: 800, apartmentSize: 90 });
    assert.equal(fam.zumutbarPercent, 7);
    assert.equal(fam.reasonableHousingCost, 140);
    assert.equal(fam.amount, 660);
});

test('Salzburg Wohnbeihilfe: Abschläge je Kind, Alleinerziehende (nur ohne Partner) und kinderreich', () => {
    const o = { monthlyNetIncome: 2000, monthlyRent: 700, apartmentSize: 80 };
    // Paar ohne Kinder (2 P.): 18,00 % → 360,00
    assert.equal(sbg({ ...o, householdSize: 2, familyStatus: 'married' }).reasonableHousingCost, 360);
    // Paar mit 1 Kind (3 P.): 16,50 − 4 = 12,5 % → 250,00
    assert.equal(sbg({ ...o, householdSize: 3, numChildren: 1, familyStatus: 'married' }).reasonableHousingCost, 250);
    // Alleinerziehend mit 1 Kind (2 P.): 18,00 − 4 − 3 = 11 % → 220,00 (Paar mit Kind bekommt die 3 Punkte NICHT)
    const sp = sbg({ ...o, householdSize: 2, numChildren: 1, familyStatus: 'single' });
    assert.equal(sp.zumutbarPercent, 11);
    assert.equal(sp.reasonableHousingCost, 220);
    // Paar mit 3 Kindern (5 P.): 15,25 − 12 − 1 (kinderreich ab 3 Kindern) = 2,25 % → 45,00; mit 2 Kindern kein Zusatzabzug (4 P.: 15 − 8 = 7)
    assert.equal(sbg({ ...o, householdSize: 5, numChildren: 3, familyStatus: 'married' }).reasonableHousingCost, 45);
    assert.equal(sbg({ ...o, householdSize: 4, numChildren: 2, familyStatus: 'married' }).zumutbarPercent, 7);
    // Alleinerziehend mit 3 Kindern (4 P.): 15,00 − 12 − 3 − 1 = −1 → Auslegung: nicht unter 0 % → zumutbar 0, WBH = ganzer maßgeblicher Aufwand
    const big = sbg({ ...o, householdSize: 4, numChildren: 3, familyStatus: 'single', apartmentSize: 80 });
    assert.equal(big.zumutbarPercent, 0);
    assert.equal(big.amount, 700);
});

test('Salzburg Wohnbeihilfe: 25-%-Grenze (§ 23 Abs. 2 S.WFV; Auslegung: nach den Abschlägen)', () => {
    // 1 Person, 2.400 €: „bis 2.412,30“ = 26,25 % → auf 25 % begrenzt → 600,00; Miete 650 (55 m²) → 50,00 (ohne Grenze 20,00)
    const r = sbg({ monthlyNetIncome: 2400, monthlyRent: 650, apartmentSize: 55 });
    assert.equal(r.tablePercent, 26.25);
    assert.equal(r.zumutbarPercent, 25);
    assert.equal(r.reasonableHousingCost, 600);
    assert.equal(r.amount, 50);
    // Auslegung Reihenfolge: Alleinerziehend + 1 Kind (2 P.) bei 3.000 €: „bis 3.009,00“ = 32,75 % − 7 = 25,75 → Grenze 25 % → 750,00
    // (würde die Grenze VOR den Abschlägen greifen: 25 − 7 = 18 % → 540,00)
    const sp = sbg({ householdSize: 2, numChildren: 1, familyStatus: 'single', monthlyNetIncome: 3000, monthlyRent: 1000, apartmentSize: 80 });
    assert.equal(sp.tablePercent, 32.75);
    assert.equal(sp.zumutbarPercent, 25);
    assert.equal(sp.reasonableHousingCost, 750);
    assert.equal(sp.amount, 250);
    // Über der Tabelle (Fußnote 2): je angefangene 45,90 € über 5.258,10 € +0,5 Prozentpunkte
    const c = data.wohnbeihilfe.salzburg;
    assert.equal(B.salzburgPercent(c, 1, 5258.1), 64.75);
    assert.equal(B.salzburgPercent(c, 1, 5258.11), 65.25);
    assert.equal(B.salzburgPercent(c, 1, 5304), 65.25);
    assert.equal(B.salzburgPercent(c, 1, 5304.01), 65.75);
});

test('Salzburg Wohnbeihilfe: förderbare Fläche, anteilige Kürzung und Mietobergrenze 12,57 €/m²', () => {
    // § 11 Abs. 1: 55 / 65 / 80 / 90 m², dann je Person +10; höchstens 150 m² (Abs. 4)
    const area = n => sbg({ householdSize: n, numChildren: n - 1, familyStatus: 'married' }).eligibleArea;
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => sbg({ householdSize: n, numChildren: 0, familyStatus: 'married' }).eligibleArea), [55, 65, 80, 90, 100, 110, 120]);
    assert.equal(area(10), 150);
    assert.equal(area(11), 150);
    // § 11 Abs. 2 Z 2: Alleinerziehende 80 m² + 10 m² je weitere Person, als Maximum mit Abs. 1
    assert.equal(sbg({ householdSize: 2, numChildren: 1, familyStatus: 'single' }).eligibleArea, 80); // AE + 1
    assert.equal(sbg({ householdSize: 3, numChildren: 2, familyStatus: 'single' }).eligibleArea, 90); // AE + 2
    assert.equal(sbg({ householdSize: 4, numChildren: 3, familyStatus: 'single' }).eligibleArea, 100); // AE + 3
    assert.equal(sbg({ householdSize: 5, numChildren: 4, familyStatus: 'single' }).eligibleArea, 110);
    // Review F1: AE + 2 / + 3, 120 m², Aufwand 1.200 €, Einkommen 1.650 € → zumutbar 0 (Abschläge ≥ Tabelle) → WBH = 1.200 × Fläche/120
    const ae2 = sbg({ householdSize: 3, numChildren: 2, familyStatus: 'single', monthlyNetIncome: 1650, monthlyRent: 1200, apartmentSize: 120 });
    assert.equal(ae2.eligibleArea, 90);
    assert.equal(ae2.zumutbarPercent, 0);
    assert.equal(ae2.assessableHousingCost, 900);
    assert.equal(ae2.amount, 900);
    const ae3 = sbg({ householdSize: 4, numChildren: 3, familyStatus: 'single', monthlyNetIncome: 1650, monthlyRent: 1200, apartmentSize: 120 });
    assert.equal(ae3.eligibleArea, 100);
    assert.equal(ae3.zumutbarPercent, 0);
    assert.equal(ae3.amount, 1000);
    // Landesbeispiel bleibt 557,50 (AE + 1, 80 m²)
    assert.equal(sbg({ householdSize: 2, numChildren: 1, familyStatus: 'single', monthlyNetIncome: 1650, monthlyRent: 640, apartmentSize: 80 }).amount, 557.5);
    // 1 Person, 80 m² (förderbar 55), Miete 800 ≤ 12,57 × 80 = 1.005,60: maßgeblich 800 × 55/80 = 550,00; 1.200 € → 81,00 → 469,00
    const big = sbg({ monthlyNetIncome: 1200, monthlyRent: 800, apartmentSize: 80 });
    assert.equal(big.assessableHousingCost, 550);
    assert.equal(big.amount, 469);
    // Kleine Wohnung (50 m² < 55): keine Kürzung; Miete 900 > 12,57 × 50 = 628,50 → Obergrenze 628,50; 628,50 − 81,00 = 547,50
    const small = sbg({ monthlyNetIncome: 1200, monthlyRent: 900, apartmentSize: 50 });
    assert.equal(small.assessableHousingCost, 628.5);
    assert.equal(small.amount, 547.5);
    // Große Wohnung mit hoher Miete: 100 m², 1.500 €: Obergrenze 1.257 → × 55/100 = 691,35 → 691,35 − 81,00 = 610,35
    const huge = sbg({ monthlyNetIncome: 1200, monthlyRent: 1500, apartmentSize: 100 });
    assert.equal(huge.assessableHousingCost, 691.35);
    assert.equal(huge.amount, 610.35);
});

test('Salzburg Wohnbeihilfe: Warnung bei Bruttomiete über 12,57 €/m² (H5)', () => {
    const high = sbg({ monthlyNetIncome: 1200, monthlyRent: 900, apartmentSize: 50 }); // 18 €/m²
    assert.ok(high.amount > 0);
    assert.match(high.warning, /12,57 €\/m²/);
    assert.match(high.warning, /Hauptmietzins/);
    const ok = sbg({ monthlyNetIncome: 1200, monthlyRent: 600, apartmentSize: 50 }); // 12 €/m²
    assert.equal(ok.warning, undefined);
    // Genau auf der Grenze: keine Warnung
    const at = sbg({ monthlyNetIncome: 1200, monthlyRent: 12.57 * 50, apartmentSize: 50 });
    assert.equal(at.warning, undefined);
});

test('Salzburg Wohnbeihilfe: Mindestbetrag 5 € (§ 25 Abs. 2 S.WFV) und Eigentum', () => {
    // 1 Person, 1.200 € → zumutbar 81,00; Miete 86 → 5,00 (wird gezahlt), 85,99 → 4,99 (nicht), 84 → 3,00 (nicht)
    const o = { monthlyNetIncome: 1200, apartmentSize: 50 };
    assert.equal(sbg({ ...o, monthlyRent: 86 }).amount, 5);
    assert.equal(sbg({ ...o, monthlyRent: 85.99 }).amount, 0);
    assert.match(sbg({ ...o, monthlyRent: 85.99 }).reason, /unter 5 €/);
    assert.equal(sbg({ ...o, monthlyRent: 84 }).amount, 0);
    assert.equal(sbg({ ...o, monthlyRent: 50 }).eligible, false);
    for (const t of ['owned', 'loan']) {
        const r = sbg({ ...o, monthlyRent: 600, housingType: t });
        assert.equal(r.amount, 0);
        assert.match(r.reason, /Eigentum/);
    }
});

test('Salzburg Wohnbeihilfe: Haushaltssumme statt Einzelgrenze, Rechner-Wiring (Jahresnetto/12 beider Partner)', () => {
    // Keine Einzelpersonen-Schwelle im Salzburger Recht (§ 14 S.WFG: Summe der Einkommen); die Funktion nutzt nur die Haushaltssumme
    const a = sbg({ householdSize: 2, familyStatus: 'married', monthlyNetIncome: 1984, monthlyRent: 700, apartmentSize: 65, annualNetMonthly: 1984, annualNetOwnMonthly: 1984, annualNetPartnerMonthly: 0 });
    const b = sbg({ householdSize: 2, familyStatus: 'married', monthlyNetIncome: 1984, monthlyRent: 700, apartmentSize: 65, annualNetMonthly: 1984, annualNetOwnMonthly: 992, annualNetPartnerMonthly: 992 });
    assert.equal(a.amount, b.amount);
    // Rechner: Paar 1.200 + 800 € brutto → Jahresnetto/12: 1.190,32 + 793,55 = 1.983,87 → 2 P. „bis 1.999,20“ = 17,25 % → 342,22; 700 − 342,22 = 357,78
    const sc = runScenario({ monthlyGross: 1200, partnerIncome: 800, familyStatus: 'married', monthlyRent: 700, apartmentSize: 65, housingType: 'rent', federalState: 'salzburg' });
    assert.equal(round2((sc.tax.annualNet + sc.partner.annualNet) / 12), 1983.87);
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 17.25);
    assert.equal(sc.benefits.wohnbeihilfe.reasonableHousingCost, 342.22);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 357.78);
    // Alleinerziehend im Rechner: familyStatus 'single' + Kind → 3 Punkte Abschlag
    const sp = runScenario({ monthlyGross: 1200, familyStatus: 'single', children: [{ age: 5 }], childrenAges: [5], monthlyRent: 640, apartmentSize: 80, housingType: 'rent', federalState: 'salzburg' });
    // Einkommen 1.190,32 → 2 P. „bis 1.218,90“ = 4,50 % − 4 − 3 → 0 % → WBH = 640
    assert.equal(sp.benefits.wohnbeihilfe.zumutbarPercent, 0);
    assert.equal(sp.benefits.wohnbeihilfe.amount, 640);
});

test('Salzburg: höchstzulässiges Einkommen (§ 4 S.WFV) bleibt ohne Wirkung (Auslegung: nicht geprüft)', () => {
    // § 4 Abs. 1 Z 1 Miete: 40.000 / 60.000 / 72.000 / 84.000 / 96.000 / 108.000 € Jahreseinkommen (÷ 12) für 1–6 Personen.
    // Dort ist der zumutbare Aufwand (25 %) höher als jeder mögliche maßgebliche Aufwand (12,57 × förderbare Fläche) → 0 €.
    const limits = [40000, 60000, 72000, 84000, 96000, 108000];
    limits.forEach((yearly, i) => {
        const n = i + 1;
        const r = sbg({ householdSize: n, numChildren: 0, familyStatus: 'married', monthlyNetIncome: yearly / 12, monthlyRent: 5000, apartmentSize: 200 });
        assert.equal(r.amount, 0, `${n} Personen bei ${yearly}`);
        assert.ok(r.reasonableHousingCost > r.assessableHousingCost, `${n} Personen: zumutbar > maßgeblich`);
    });
    // Alleinerziehend mit 1 Kind: § 4 Abs. 2 Z 2 → Haushaltsgröße 3 → 72.000 €/12 = 6.000 €
    const sp = sbg({ householdSize: 2, numChildren: 1, familyStatus: 'single', monthlyNetIncome: 6000, monthlyRent: 5000, apartmentSize: 200 });
    assert.equal(sp.amount, 0);
});

test('Salzburg: Wohnbeihilfe zählt als Einkommen der Sozialhilfe (Sbg. SUG) – Zusammenspiel im Rechner', () => {
    // 900 € brutto, 640 € Miete, 55 m²: Einkommen 892,74 → „bis 897,60“ = 1,5 % → 13,39 → WBH 640 − 13,39 = 626,61
    const sc = runScenario({ monthlyGross: 900, familyStatus: 'single', monthlyRent: 640, apartmentSize: 55, housingType: 'rent', federalState: 'salzburg' });
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 1.5);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 626.61);
    // Sozialhilfe um genau die Wohnbeihilfe niedriger als ohne (Wohnbeihilfe = Einkommen), kein gegenseitiger Ausschluss
    const ohne = B.calculateSozialhilfeLand({ numChildren: 0, familyStatus: 'single', housingType: 'rent', monthlyGross: 900, monthlyNetIncome: sc.tax.netLaufend, monthlyRent: 640, wohnbeihilfe: 0 }, 'salzburg');
    assert.ok(ohne.amount > 626.61);
    assert.equal(sc.benefits.sozialhilfe.amount, round2(ohne.amount - 626.61));
    assert.ok(sc.benefits.wohnbeihilfe.eligible);
    assert.equal(data.sozialhilfeLaender.salzburg.wohnbeihilfe, 'income');
});

test('berechnungen.html: Salzburg-Wohnbeihilfe ohne Näherungs-Label, mit Quellen, Stand und Auslegungen', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Salzburg -->');
    const block = sec.slice(i, sec.indexOf('<!-- Tirol -->'));
    assert.ok(i > 0 && block.length > 500, 'Salzburg-Abschnitt fehlt');
    const text = textOf(block);
    assert.ok(!/Näherung, ungeprüft/.test(text), 'Salzburg-Abschnitt trägt noch das Näherungs-Label');
    for (const u of data.laenderStatus.salzburg.wohnbeihilfe.sources.filter(u => !/wbf_miete/.test(u))) assert.ok(block.includes(u.replace(/&/g, '&amp;')), `Quelle ${u}`);
    assert.ok(block.includes('wbf_miete.pdf'), 'Broschüre');
    assert.ok(text.includes('Stand 07.12.2026'));
    assert.match(text, /Auslegungen/);
    assert.match(text, /Obergrenze bezogen auf die Miete/);
    assert.match(text, /zu niedrig/);
    assert.ok(text.includes('+ 10 m² je weitere Person') || text.includes('+10 m² je weitere Person'));
    assert.ok(!/wörtlich/.test(text), '„wörtlich“ darf in der Flächenregel nicht mehr stehen');
    assert.match(text, /§ 13 Abs\. 2 Z 5/);
    assert.match(text, /offen/);
    assert.match(text, /wirkt es sich nicht aus/);
    assert.ok(!/kein Höchsteinkommen/.test(text));
    const r = B.calculateWohnbeihilfeSalzburg({ householdSize: 2, numChildren: 1, familyStatus: 'single', monthlyNetIncome: 1650, monthlyRent: 640, apartmentSize: 80, housingType: 'rent' });
    const ex = textOf(sectionById(html, 'beispiel-wohnbeihilfe-salzburg'));
    assert.ok(ex.includes(euro(r.amount)) && ex.includes(euro(r.reasonableHousingCost)), 'Beispiel = Code');
    // Salzburg steht nicht mehr in der Näherungstabelle
    const generic = sec.slice(sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(!/<td><strong>Salzburg<\/strong><\/td>/.test(generic), 'Salzburg noch in der Näherungstabelle');
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(data.laenderStatus.salzburg.wohnbeihilfe.label));
});

// ---- Tirol: Mietzinsbeihilfe nach der Richtlinie „Mietzins- und Annuitätenbeihilfe“ (Ausgabe 1.1.2025) mit Zumutbarkeitstabelle ----
// Alle Erwartungswerte von Hand gerechnet (Satz 4 €/m², Höchstsatz der Richtlinie); die mit „Land:“ markierten Werte wurden am 7.12.2026
// zusätzlich mit dem Beihilfenrechner des Landes (portal.tirol.gv.at/FitWeb/beihilfenrechner.show, Mietzinsbeihilfe) abgeglichen.
// AUSLEGUNGEN (siehe wohnbeihilfe.tyrol._note) sind unten jeweils mit „Auslegung“ markiert.
const ti = (o) => B.calculateWohnbeihilfeTirol({ householdSize: 1, numChildren: 0, familyStatus: 'single', monthlyRent: 2000, apartmentSize: 50, housingType: 'rent', annualNetMonthly: 1500, ...o });
const tiPct = (n, income) => B.tirolPercent(data.wohnbeihilfe.tyrol, n, income);

test('Tirol Wohnbeihilfe: Status teilweise, Quellen, Stand und Werte aus der Richtlinie', () => {
    const st = data.laenderStatus.tyrol.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.notEqual(st.label, 'Näherung, ungeprüft');
    assert.match(st.label, /ungeprüft/);
    assert.match(st.label, /Gemeinde/);
    assert.equal(st.stand, '2026-12-07');
    assert.ok(st.sources.length >= 4 && st.sources.every(u => OFFICIAL.test(u)), 'amtliche Quellen');
    assert.ok(st.sources.some(u => /rl-muab_01-01-2025\.pdf$/.test(u)), 'Richtlinie Mietzins- und Annuitätenbeihilfe');
    assert.ok(st.sources.some(u => /wbf-richtlinie_01-01-2026\.pdf$/.test(u)), 'Wohnbauförderungsrichtlinie 2026 (Wohnbeihilfe, nicht nachgebaut)');
    assert.ok(st.sources.some(u => /beihilfenrechner/.test(u)), 'Beihilfenrechner des Landes');
    const c = data.wohnbeihilfe.tyrol;
    assert.equal(c._status, 'teilweise verifiziert 2026');
    assert.equal(c._stand, '2026-12-07');
    for (const k of ['_source', '_sourceRichtlinie', '_sourceWbfRichtlinie', '_sourceInfo', '_sourceCalculator']) assert.match(c[k], OFFICIAL, k);
    assert.ok(!/Näherung/.test(c._uiLabel) || /ungeprüft/.test(c._uiLabel));
    assert.equal(c.ratePerSqm, 4);
    assert.equal(c.ratePerSqmGemeindeMax, 6);
    assert.deepEqual(c.appropriateSize, { first: 50, perAdditional: 20, max: 110, largeFlat: { from5Persons: 130, from6Persons: 150 } });
    assert.equal(c.minBenefit, 7);
    assert.equal(c.reduction.pct, 6);
    assert.equal(c.reduction.fromIncome, 2800);
    assert.match(c._note, /Gemeinde/);
    assert.match(c._note, /Auslegung/);
    assert.match(c._note, /geförderte/);
});

test('Tirol Wohnbeihilfe: Normalfall (Land: Paar mit 1 Kind, 2.200 €, 600 €, 70 m² → 182 €)', () => {
    // 3 Personen, Familie. anrechenbar: 90 m² (50 + 20 + 20) × 4 = 360 (Miete 600 höher; Wohnfläche 70 m² ist ohne Belang)
    // Tabelle 3 Personen: ab 1.500 €; (2.200 − 1.500) / 5 = 140 → 141. Stufe → 14,1 %; Familie −6 → 8,1 %; 2.200 × 8,1 % = 178,20
    // 360 − 178,20 = 181,80 → 182
    const r = ti({ householdSize: 3, numChildren: 1, familyStatus: 'married', annualNetMonthly: 2200, monthlyRent: 600, apartmentSize: 70 });
    assert.equal(r.eligible, true);
    assert.equal(r.eligibleArea, 90);
    assert.equal(r.assessableHousingCost, 360);
    assert.equal(r.tablePercent, 14.1);
    assert.equal(r.reductionPercent, 6);
    assert.equal(r.zumutbarPercent, 8.1);
    assert.equal(r.reasonableHousingCost, 178.2);
    assert.equal(r.amount, 182);
    // Land (Beihilfenrechner, Mietzinsbeihilfe): 3 Personen, 2.200 €, 70 m², 600 € → 182; ohne Familienminderung 50 (360 − 14,1 % × 2.200 = 49,80)
    assert.equal(ti({ householdSize: 3, numChildren: 0, familyStatus: 'single', annualNetMonthly: 2200, monthlyRent: 600, apartmentSize: 70 }).amount, 50);
    // Beispiel des Landes (Wohnbeihilfe-Seite, Familie mit Kind, 2.750 €): Tabelle 3 Personen = 21 % (Höchstsatz), Familie −6 → 15 %
    const ex = ti({ householdSize: 3, numChildren: 1, familyStatus: 'married', annualNetMonthly: 2750 });
    assert.equal(ex.tablePercent, 21);
    assert.equal(ex.zumutbarPercent, 15);
    assert.equal(round2(2750 * ex.zumutbarPercent / 100), 412.5);
});

test('Tirol Wohnbeihilfe: Zumutbarkeitstabelle – Beginn je Haushaltsgröße (jede Person zählt, „≥ … <“), Stufen zu 5 €', () => {
    // Beginn: (1.200 + 100 × Personen) €; darunter 0 %, ab Beginn 0,1 %, je weitere 5 € um 0,1 Prozentpunkte
    const starts = [1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200];
    starts.forEach((s, i) => {
        const n = i + 1;
        assert.equal(tiPct(n, s - 0.01), 0, `${n} P. knapp unter ${s}`);
        assert.equal(tiPct(n, s), 0.1, `${n} P. ab ${s}`);
        assert.equal(tiPct(n, s + 4.99), 0.1, `${n} P. ${s} + 4,99`);
        assert.equal(tiPct(n, s + 5), 0.2, `${n} P. ${s} + 5`);
        assert.equal(tiPct(n, s + 45), 1, `${n} P. ${s} + 45 (Ende der ersten 50-€-Spanne: „0,1–1“)`);
        assert.equal(tiPct(n, s + 50), 1.1, `${n} P. ${s} + 50 (nächste Spanne: „1,1–2“)`);
    });
    // Zellen der Tabelle bei 2.000 € (Spalte „≥ 2.000 < 2.050“): 12,1 / 10,1 / 8,1 / 6,1 / 4,1 / 2,1 / 0,1 / 0 / 0 (2 bis 10 Personen) und 14,1 (1 Person)
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => tiPct(n, 2000)), [14.1, 12.1, 10.1, 8.1, 6.1, 4.1, 2.1, 0.1, 0, 0]);
    // Spalte „≥ 1.800 < 1.850“ bei 1.800 €: 1 P. 10,1; 2 P. 8,1; 3 P. 6,1; 4 P. 4,1; 5 P. 2,1; 6 P. 0,1; 7 P. 0
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => tiPct(n, 1800)), [10.1, 8.1, 6.1, 4.1, 2.1, 0.1, 0]);
    // Spalte „≥ 2.200 < 2.250“ endet bei 19 / 17 / 15 / 13 / 11 / 9 / 7 / 5 / 3 / 1 % (Einkommen 2.249,99 €)
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => tiPct(n, 2249.99)), [19, 17, 15, 13, 11, 9, 7, 5, 3, 1]);
    // ab 2.250 € („jeweils weitere 5 € um 0,1 % mehr, höchstens …“): 1 P. 19,1; höchstens 23 / 22 / … / 14 % (23 − (Personen − 1))
    assert.equal(tiPct(1, 2250), 19.1);
    assert.equal(tiPct(1, 2445), 23); // (2.445 − 1.300) / 5 = 229 → 230. Stufe = 23,0
    assert.equal(tiPct(1, 2449.99), 23);
    assert.equal(tiPct(1, 2450), 23);
    assert.equal(tiPct(1, 5000), 23);
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => tiPct(n, 6000)), [23, 22, 21, 20, 19, 18, 17, 16, 15, 14]);
    assert.equal(tiPct(2, 2490), 21.9); // (2.490 − 1.400) / 5 = 218 → 219. Stufe
    assert.equal(tiPct(2, 2495), 22);
    assert.equal(tiPct(10, 2890), 13.9); // (2.890 − 2.200) / 5 = 138 → 139. Stufe
    assert.equal(tiPct(10, 2895), 14);
    // Auslegung: ab 11 Personen wird die Tabellenregel fortgesetzt (Beginn 2.300 €, höchstens 13 %), wie im Beihilfenrechner des Landes
    assert.equal(tiPct(11, 2299.99), 0);
    assert.equal(tiPct(11, 2300), 0.1);
    assert.equal(tiPct(11, 9000), 13);
});

test('Tirol Wohnbeihilfe: Haushaltsgröße zählt alle Personen (Kinder inklusive); Einkommen als Haushaltssumme, keine Einzelgrenze', () => {
    // Paar + 2 Kinder = 4 Personen: Spalte 4 bei 2.000 € = 8,1 %; Alleinerziehende + 2 Kinder = 3 Personen = 10,1 %
    const fam4 = ti({ householdSize: 4, numChildren: 2, familyStatus: 'married', annualNetMonthly: 2000 });
    assert.equal(fam4.tablePercent, 8.1);
    const ae3 = ti({ householdSize: 3, numChildren: 2, familyStatus: 'single', annualNetMonthly: 2000 });
    assert.equal(ae3.tablePercent, 10.1);
    // Familieneinkommen = Summe des Haushalts: die Verteilung auf die Partner ändert nichts
    const a = ti({ householdSize: 2, familyStatus: 'married', annualNetMonthly: 1984, annualNetOwnMonthly: 1984, annualNetPartnerMonthly: 0, monthlyRent: 700, apartmentSize: 65 });
    const b = ti({ householdSize: 2, familyStatus: 'married', annualNetMonthly: 1984, annualNetOwnMonthly: 992, annualNetPartnerMonthly: 992, monthlyRent: 700, apartmentSize: 65 });
    assert.equal(a.amount, b.amount);
    // Rechner: Paar 1.200 + 800 € brutto → Jahresnetto/12 = 1.983,87 € (2 Personen, Beginn 1.400 €: (1.983,87 − 1.400) / 5 = 116,77 → 117. Stufe = 11,7 %)
    // Familie −6 → 5,7 % → 113,08 €; anrechenbar 70 m² × 4 = 280 (Miete 700 höher) → 280 − 113,08 = 166,92 → 167
    const sc = runScenario({ monthlyGross: 1200, partnerIncome: 800, familyStatus: 'married', monthlyRent: 700, apartmentSize: 65, housingType: 'rent', federalState: 'tyrol' });
    assert.equal(round2((sc.tax.annualNet + sc.partner.annualNet) / 12), 1983.87);
    assert.equal(sc.benefits.wohnbeihilfe.tablePercent, 11.7);
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 5.7);
    assert.equal(sc.benefits.wohnbeihilfe.reasonableHousingCost, 113.08);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 167);
    // Alleinerziehend im Rechner (single + Kind): 2 Personen, Familie; Einkommen 1.190,32 € < 1.400 € → 0 % → Beihilfe = anrechenbar 280 (70 m² × 4)
    const sp = runScenario({ monthlyGross: 1200, familyStatus: 'single', children: [{ age: 5 }], childrenAges: [5], monthlyRent: 640, apartmentSize: 80, housingType: 'rent', federalState: 'tyrol' });
    assert.equal(sp.benefits.wohnbeihilfe.zumutbarPercent, 0);
    assert.equal(sp.benefits.wohnbeihilfe.amount, 280);
});

test('Tirol Wohnbeihilfe: förderbare Nutzfläche (1 Person 50 m² unabhängig von der Wohnfläche, +20 m², höchstens 110; 5 Personen bis 130, ab 6 bis 150)', () => {
    // Miete 2.000 € (immer höher als der Höchstbetrag); Einkommen 1.000 € → 0 % → Beihilfe = anrechenbarer Aufwand
    const o = { annualNetMonthly: 1000, familyStatus: 'single' };
    const ass = (n, area) => ti({ ...o, householdSize: n, numChildren: n - 1, apartmentSize: area }).assessableHousingCost;
    // 1 Person: 50 m² × 4 = 200, auch bei 30 m² oder 80 m² Wohnfläche („unabhängig von der tatsächlichen Nutzfläche“)
    assert.equal(ass(1, 30), 200);
    assert.equal(ass(1, 50), 200);
    assert.equal(ass(1, 80), 200);
    assert.equal(ass(1, 125), 200);
    // Alleinerziehende (kein eigener Flächenwert im Tiroler Recht): Elternteil + 1 / 2 / 3 Kinder = 2 / 3 / 4 Personen → 70 / 90 / 110 m²
    assert.equal(ass(2, 40), 280);
    assert.equal(ass(2, 70), 280);
    assert.equal(ass(3, 60), 360);
    assert.equal(ass(4, 100), 440);
    assert.equal(ass(4, 110), 440);
    // bis 4 Personen bleibt es auch bei einer Wohnung über 110 m² bei 50/70/90/110 m² (Land: 3 Personen, 125 m², 900 € → 359 = 360 − 0,1 % × 1.500)
    assert.equal(ass(2, 125), 280);
    assert.equal(ass(3, 125), 360);
    assert.equal(ass(4, 125), 440);
    assert.equal(ass(4, 200), 440);
    // 5 Personen: 110 m² (50 + 4 × 20 = 130, aber höchstens 110); Wohnung über 110 m²: tatsächliche Fläche, höchstens 130
    assert.equal(ass(5, 100), 440);
    assert.equal(ass(5, 110), 440);
    assert.equal(ass(5, 110.5), 442);
    assert.equal(ass(5, 120), 480);
    assert.equal(ass(5, 130), 520);
    assert.equal(ass(5, 140), 520);
    // ab 6 Personen: höchstens 150 m²
    assert.equal(ass(6, 100), 440);
    assert.equal(ass(6, 120), 480);
    assert.equal(ass(6, 140), 560);
    assert.equal(ass(6, 150), 600);
    assert.equal(ass(6, 160), 600);
    assert.equal(ass(7, 200), 600);
    assert.equal(ass(9, 200), 600);
    // Beihilfe = anrechenbar (0 % zumutbar): Land: 5 Personen, 120 m², Familie, 2.000 € → 480 − 0,1 % × 2.000 = 478; 6 Personen, 160 m² → 600
    assert.equal(ti({ householdSize: 5, numChildren: 3, familyStatus: 'married', annualNetMonthly: 2000, apartmentSize: 120, monthlyRent: 3000 }).amount, 478);
    assert.equal(ti({ householdSize: 6, numChildren: 4, familyStatus: 'married', annualNetMonthly: 2000, apartmentSize: 160, monthlyRent: 3000 }).amount, 600);
    // Aufwand unter dem Höchstbetrag bei Wohnung = förderbare Fläche (50 m²): der tatsächliche Aufwand, nicht hochgerechnet
    assert.equal(ti({ ...o, monthlyRent: 150 }).assessableHousingCost, 150);
    assert.equal(ti({ ...o, monthlyRent: 150 }).amount, 150);
    assert.equal(ti({ ...o, monthlyRent: 199.99 }).assessableHousingCost, 199.99);
    assert.equal(ti({ ...o, monthlyRent: 200.01 }).assessableHousingCost, 200);
});


test('Tirol Wohnbeihilfe: Aufwand für die förderbare Fläche (bei größeren Wohnungen anteilig, Land-Fälle)', () => {
    // anrechenbar = min(Aufwand × förderbare/tatsächliche Fläche, Satz × förderbare Fläche); kleinere Wohnungen nicht hochgerechnet
    // Einkommen 1.000 € liegt unter dem Tabellenbeginn → zumutbar 0 %, Beihilfe = anrechenbarer Aufwand (kaufmännisch auf volle €)
    // Land: 1 Person / 1.000 € / 80 m² / 150 € → 150 × 50/80 = 93,75 → 94
    const a = ti({ householdSize: 1, annualNetMonthly: 1000, apartmentSize: 80, monthlyRent: 150 });
    assert.equal(a.eligibleArea, 50);
    assert.equal(a.assessableHousingCost, 93.75);
    assert.equal(a.amount, 94);
    // Land: 1 Person, gleich, 125 m² → 150 × 50/125 = 60
    const b = ti({ householdSize: 1, annualNetMonthly: 1000, apartmentSize: 125, monthlyRent: 150 });
    assert.equal(b.eligibleArea, 50);
    assert.equal(b.assessableHousingCost, 60);
    assert.equal(b.amount, 60);
    // Land: 2 Personen / 1.000 € / 140 m² / 200 € → 200 × 70/140 = 100 (förderbar bleibt 70 m², auch über 110 m²)
    const c = ti({ householdSize: 2, annualNetMonthly: 1000, apartmentSize: 140, monthlyRent: 200 });
    assert.equal(c.eligibleArea, 70);
    assert.equal(c.assessableHousingCost, 100);
    assert.equal(c.amount, 100);
    // Land: 4 Personen / 1.000 € / 130 m² / 300 € → 300 × 110/130 = 253,85 → 254
    const d = ti({ householdSize: 4, annualNetMonthly: 1000, apartmentSize: 130, monthlyRent: 300 });
    assert.equal(d.eligibleArea, 110);
    assert.equal(d.assessableHousingCost, 253.85);
    assert.equal(d.amount, 254);
    // Keine Hochrechnung: 3 Personen, 60 m² (< 90 m² förderbar), 300 €, Einkommen 1.000 € → anrechenbar 300
    const e = ti({ householdSize: 3, annualNetMonthly: 1000, apartmentSize: 60, monthlyRent: 300 });
    assert.equal(e.eligibleArea, 90);
    assert.equal(e.assessableHousingCost, 300);
    assert.equal(e.amount, 300);
    // Land: 3 Personen / 1.155,27 € / 143 m² / 259,69 € → 259,69 × 90/143 = 163,44 → 163 (unter Tabellenbeginn 1.500 €)
    const f = ti({ householdSize: 3, annualNetMonthly: 1155.27, apartmentSize: 143, monthlyRent: 259.69 });
    assert.equal(f.eligibleArea, 90);
    assert.equal(f.assessableHousingCost, 163.44);
    assert.equal(f.amount, 163);
    // Land: 7 Personen / 317,09 € / 165,8 m² / 428,97 € → 428,97 × 150/165,8 = 388,09 → 388
    const g = ti({ householdSize: 7, annualNetMonthly: 317.09, apartmentSize: 165.8, monthlyRent: 428.97 });
    assert.equal(g.eligibleArea, 150);
    assert.equal(g.assessableHousingCost, 388.09);
    assert.equal(g.amount, 388);
    // Land: 9 Personen, 2.758,94 €, 169,7 m², 437,48 € → 437,48 × 150/169,7 = 386,69; Tabelle 13,2 % (ohne Familienminderung) → 364,18; 22,52 → 23
    // (Review-Tabelle „9 (Fam.)“, Abfrage ohne Vergünstigung; Formel des Reviews: 386,70 − 13,2 % × 2.758,94; kaufmännisch 386,69)
    const h = ti({ householdSize: 9, numChildren: 0, familyStatus: 'single', annualNetMonthly: 2758.94, apartmentSize: 169.7, monthlyRent: 437.48 });
    assert.equal(h.eligibleArea, 150);
    assert.equal(h.tablePercent, 13.2);
    assert.equal(h.reductionPercent, 0);
    assert.equal(h.assessableHousingCost, 386.69);
    assert.equal(h.amount, 23);
    // Normalfall bleibt 182 (70 m² < 90 m² förderbar, keine anteilige Kürzung)
    assert.equal(ti({ householdSize: 3, numChildren: 1, familyStatus: 'married', annualNetMonthly: 2200, monthlyRent: 600, apartmentSize: 70 }).amount, 182);
});

test('Tirol Wohnbeihilfe: Minderung 6 Prozentpunkte für Familien bis 2.799,99 €, danach 0,1 je angefangene 10 € (Land: 2.800 € = 1. Stufe)', () => {
    const fam = (income) => ti({ householdSize: 4, numChildren: 2, familyStatus: 'married', annualNetMonthly: income, monthlyRent: 2000, apartmentSize: 110 });
    assert.equal(fam(1700).reductionPercent, 6);
    assert.equal(fam(2799.99).reductionPercent, 6);
    assert.equal(fam(2800).reductionPercent, 5.9);
    assert.equal(fam(2809.99).reductionPercent, 5.9);
    assert.equal(fam(2810).reductionPercent, 5.8);
    assert.equal(fam(2850).reductionPercent, 5.4);
    assert.equal(fam(3389.99).reductionPercent, 0.1); // (3.389,99 − 2.800) / 10 = 58,9 → 59. Stufe: 6 − 5,9
    assert.equal(fam(3390).reductionPercent, 0);
    assert.equal(fam(3400).reductionPercent, 0);
    assert.equal(fam(6000).reductionPercent, 0);
    // 4 Personen: anrechenbar 110 m² × 4 = 440; Tabelle ab 1.600 € → bei 2.800 € höchstens 20 %
    // 2.799,99: 20 − 6 = 14,0 % → 391,9986 → 440 − 391,9986 = 48,0014 → 48 (Land: 48)
    assert.equal(fam(2799.99).zumutbarPercent, 14);
    assert.equal(fam(2799.99).amount, 48);
    // 2.800: 20 − 5,9 = 14,1 % → 394,80 → 45,20 → 45 (Land: 45)
    assert.equal(fam(2800).zumutbarPercent, 14.1);
    assert.equal(fam(2800).amount, 45);
    // 2.810: 14,2 % → 399,02 → 40,98 → 41 (Land: 41); 2.850: 14,6 % → 416,10 → 23,90 → 24 (Land: 24)
    assert.equal(fam(2810).amount, 41);
    assert.equal(fam(2850).amount, 24);
    // Wer ist „Familie“: Alleinstehende ohne Kind nicht; Alleinerziehende (Kind mit Familienbeihilfe) ja; verheiratet ja (Auslegung: „Paar“ = verheiratet)
    assert.equal(ti({ householdSize: 1, numChildren: 0, familyStatus: 'single', annualNetMonthly: 2000 }).reductionPercent, 0);
    assert.equal(ti({ householdSize: 2, numChildren: 1, familyStatus: 'single', annualNetMonthly: 2000 }).reductionPercent, 6);
    assert.equal(ti({ householdSize: 2, numChildren: 0, familyStatus: 'married', annualNetMonthly: 2000 }).reductionPercent, 6);
    // Alleinstehende: Tabelle 1 Person bei 2.000 € = 14,1 % ohne Minderung → 282 (anrechenbar 200 → 0)
    const single = ti({ householdSize: 1, annualNetMonthly: 2000 });
    assert.equal(single.zumutbarPercent, 14.1);
    assert.equal(single.amount, 0);
    // Mindestens 0 %: Familie bei niedrigem Einkommen (Tabelle 0,1 % − 6 → 0)
    assert.equal(ti({ householdSize: 2, numChildren: 1, familyStatus: 'single', annualNetMonthly: 1410 }).zumutbarPercent, 0);
});

test('Tirol Wohnbeihilfe: Rundung auf volle Euro, unter 7 € keine Beihilfe (Punkt 6), Eigentum', () => {
    // 1 Person, 1.500 €: Beginn 1.300 → (1.500 − 1.300) / 5 = 40 → 41. Stufe = 4,1 % → 61,50 €
    // Aufwand 68 → 6,50 → kaufmännisch 7 (Land: 7); 67,99 → 6,49 → 6 → unter 7 → keine Beihilfe (Land: 0)
    const o = { annualNetMonthly: 1500 };
    assert.equal(ti({ ...o, monthlyRent: 68 }).amount, 7);
    assert.equal(ti({ ...o, monthlyRent: 68.49 }).amount, 7); // 6,99 → 7
    assert.equal(ti({ ...o, monthlyRent: 68.5 }).amount, 7); // 7,00
    assert.equal(ti({ ...o, monthlyRent: 69 }).amount, 8); // 7,50 → 8 (Land: 8)
    assert.equal(ti({ ...o, monthlyRent: 70 }).amount, 9); // 8,50 → 9 (Land: 9)
    assert.equal(ti({ ...o, monthlyRent: 75 }).amount, 14); // 13,50 → 14 (Land: 14)
    const low = ti({ ...o, monthlyRent: 67.99 });
    assert.equal(low.amount, 0);
    assert.equal(low.eligible, false);
    assert.match(low.reason, /unter 7 €/);
    assert.equal(ti({ ...o, monthlyRent: 67 }).amount, 0); // 5,50 → 6 → unter 7
    // zumutbar nicht niedriger als anrechenbar
    const none = ti({ ...o, monthlyRent: 61.5 });
    assert.equal(none.amount, 0);
    assert.match(none.reason, /nicht niedriger/);
    // Eigentum/Kredit: nur Annuitätenbeihilfe (nicht erfasst)
    for (const t of ['owned', 'loan']) {
        const r = ti({ ...o, monthlyRent: 600, housingType: t });
        assert.equal(r.amount, 0);
        assert.match(r.reason, /Eigentum/);
    }
});

test('Tirol Wohnbeihilfe: Satz je Gemeinde (Auslegung: Höchstsatz der Richtlinie 4 €/m²; Parameter tirolRatePerSqm für 2–6 €/m²)', () => {
    // 2 Personen, 1.500 €: 70 m²; Beginn 1.400 → (1.500 − 1.400) / 5 = 20 → 21. Stufe = 2,1 % → 31,50 €
    const o = { householdSize: 2, numChildren: 0, familyStatus: 'single', annualNetMonthly: 1500, apartmentSize: 70, monthlyRent: 2000 };
    assert.equal(ti(o).ratePerSqm, 4);
    assert.equal(ti(o).amount, 249); // 280 − 31,50 = 248,50 → 249 (Land, 4-€-Gemeinde: 249)
    assert.equal(ti({ ...o, tirolRatePerSqm: 6 }).amount, 389); // 420 − 31,50 = 388,50 → 389 (Land: Innsbruck 389)
    assert.equal(ti({ ...o, tirolRatePerSqm: 5 }).amount, 319); // 350 − 31,50 = 318,50 → 319 (Land: Schwaz 319)
    // Warnung weist auf die Gemeinde-Förderung hin
    assert.match(ti(o).warning, /Gemeinde/);
    assert.match(ti(o).warning, /80 %/);
});

test('Tirol Wohnbeihilfe: Einkommen = Jahresnetto/12 inkl. Familienbonus Plus und AVAB/AEAB (Auslegung: mindern die Lohnsteuer)', () => {
    // 1 Person, 2.000 € → 14,1 % (282,00 €); mit 100 € Steuerabsetzbeträgen/Monat: 2.100 € → (2.100 − 1.300) / 5 = 160 → 161. Stufe = 16,1 % → 338,10 €
    assert.equal(ti({ annualNetMonthly: 2000 }).income, 2000);
    const w = ti({ annualNetMonthly: 2000, taxCreditsMonthly: 100 });
    assert.equal(w.income, 2100);
    assert.equal(w.zumutbarPercent, 16.1);
    assert.equal(w.reasonableHousingCost, 338.1);
    // Rechner: Alleinerziehende, 2.800 € brutto, 1 Kind: Jahresnetto/12 = 2.426,26 € + Familienbonus Plus 2.000 €/12 (166,67) = 2.592,93 €
    // 2 Personen (Beginn 1.400 €): Stufe 239 → 23,9 % → höchstens 22 %; Familie −6 → 16 % → 414,87 € > anrechenbar 280 → keine Beihilfe
    const sc = runScenario({ monthlyGross: 2800, familyStatus: 'single', children: [{ age: 5 }], childrenAges: [5], monthlyRent: 800, apartmentSize: 60, housingType: 'rent', federalState: 'tyrol' });
    assert.equal(sc.benefits.familienbonus.usedBonus, 2000);
    assert.equal(round2(sc.tax.annualNet / 12), 2426.26);
    assert.equal(round2(sc.benefits.wohnbeihilfe.income), 2592.93);
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 16);
    assert.equal(sc.benefits.wohnbeihilfe.reasonableHousingCost, 414.87);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 0);
});

test('Tirol: Mietzinsbeihilfe mindert die Wohnleistung der Sozialhilfe (TMSG, Modus „housing“) – Zusammenspiel im Rechner', () => {
    // 900 € brutto, Miete 600 €, 1 Person: Jahresnetto/12 = 892,74 € < 1.300 € → 0 % → Beihilfe = 50 m² × 4 = 200 €
    const sc = runScenario({ monthlyGross: 900, familyStatus: 'single', monthlyRent: 600, apartmentSize: 50, housingType: 'rent', federalState: 'tyrol' });
    assert.equal(round2(sc.tax.annualNet / 12), 892.74);
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 0);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 200);
    assert.equal(data.sozialhilfeLaender.tyrol.wohnbeihilfe, 'housing');
    // Sozialhilfe um genau die Beihilfe niedriger als ohne (mindert den Wohnanteil), kein gegenseitiger Ausschluss
    const ohne = B.calculateSozialhilfeLand({ numChildren: 0, familyStatus: 'single', housingType: 'rent', monthlyGross: 900, monthlyNetIncome: sc.tax.netLaufend, monthlyRent: 600, wohnbeihilfe: 0 }, 'tyrol');
    assert.equal(sc.benefits.sozialhilfe.amount, round2(ohne.amount - 200));
    assert.ok(sc.benefits.wohnbeihilfe.eligible && sc.benefits.sozialhilfe.eligible);
});

test('berechnungen.html: Tirol-Wohnbeihilfe ohne Näherungs-Label, mit Quellen, Stand, Gemeinde-Einordnung und Auslegungen', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Tirol -->');
    const block = sec.slice(i, sec.indexOf('<!-- Vorarlberg -->'));
    assert.ok(i > 0 && block.length > 500, 'Tirol-Abschnitt fehlt');
    const text = textOf(block);
    assert.ok(!/Näherung, ungeprüft/.test(text), 'Tirol-Abschnitt trägt noch das Näherungs-Label');
    const c = data.wohnbeihilfe.tyrol;
    for (const k of ['_source', '_sourceRichtlinie', '_sourceWbfRichtlinie', '_sourceInfo', '_sourceCalculator']) assert.ok(block.includes(c[k]), `Quelle ${k}`);
    assert.ok(text.includes('Stand 07.12.2026'));
    assert.match(text, /Gemeinde-Förderung/);
    assert.match(text, /80 % das Land und zu 20 % die Gemeinde/);
    assert.match(text, /geförderte/);
    assert.match(text, /Auslegungen/);
    assert.match(text, /2,00 bis 6,00 € je m²/);
    assert.match(text, /Höchstsatz der Richtlinie/);
    assert.match(text, /in 207 von 277 Gemeinden; in 52 Gemeinden niedriger, in 18 höher/);
    assert.match(text, /277 Gemeinde-Einträge/);
    assert.match(text, /Euribor \+ 5,25 Prozentpunkte/);
    assert.match(text, /Familienabschlag von 6 %/);
    assert.match(text, /Aufwand für die förderbare Fläche \(bei größeren Wohnungen anteilig\)/);
    assert.match(text, /Beihilfenrechner des Landes/);
    assert.match(text, /angefangene/);
    assert.match(text, /Drittstaatsangehörige erst nach 5 Jahren/);
    assert.match(text, /§ 5 Abs\. 2 TMSG/);
    assert.match(text, /unrealistischem Einkommen/);
    assert.match(text, /zieht dann 6 Prozentpunkte ab, die Beihilfe ist zu hoch/);
    assert.match(text, /Veranlagung/);
    // Tabellenzellen = Code; Familien-Prozentsatz mindestens 0 (kein negativer Wert wie zuvor „Familie: -1,9 %“)
    const cTyrol = data.wohnbeihilfe.tyrol;
    const nf1 = (x) => new Intl.NumberFormat('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);
    for (const n of [1, 2, 3, 4, 5, 6]) {
        const table = B.tirolPercent(cTyrol, n, 2000);
        const fam = Math.max(0, table - cTyrol.reduction.pct);
        const cell = `${nf1(table)} % (Familie: ${nf1(fam)} %)`;
        assert.ok(text.includes(cell), `Tabellenzelle ${n} Personen: ${cell}`);
        assert.ok(fam >= 0);
    }
    assert.ok(!/Familie:\s*-/.test(text), 'negativer Familien-Prozentsatz in der Seitentabelle');
    const r = B.calculateWohnbeihilfeTirol({ householdSize: 3, numChildren: 1, familyStatus: 'married', monthlyNetIncome: 2200, monthlyRent: 600, apartmentSize: 70, housingType: 'rent' });
    assert.equal(r.amount, 182);
    const ex = textOf(sectionById(html, 'beispiel-wohnbeihilfe-tirol'));
    assert.ok(ex.includes(euro(r.amount)) && ex.includes(euro(r.reasonableHousingCost)) && ex.includes(euro(r.assessableHousingCost)), 'Beispiel = Code');
    // Tirol steht nicht mehr in der Näherungstabelle und nicht mehr in deren Quellenliste
    const generic = sec.slice(sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(!/<td><strong>Tirol<\/strong><\/td>/.test(generic), 'Tirol noch in der Näherungstabelle');
    assert.ok(!/>Tirol<\/a>/.test(generic), 'Tirol noch in der Quellenliste der Näherung');
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(data.laenderStatus.tyrol.wohnbeihilfe.label));
});

// ---------------------------------------------------------------------------------------------------------------------
// Vorarlberg: Wohnbeihilfe nach der Wohnbeihilferichtlinie 2026 (Beschluss 25.11.2025, gültig 1.1.–31.12.2026), §§ 15–18 Vbg. WFG.
// Handgerechnet nach Richtlinie §§ 6–9 und Anhang (Einkommenstabelle), Beispiele 1 und 2 der Landesbroschüre 2026 und mit dem
// Wohnbeihilfe-Rechner 2026 des Landes (Excel, mit LibreOffice an 434 Fällen neu berechnet) abgeglichen.
// AUSLEGUNGEN (siehe wohnbeihilfe.vorarlberg._note): Bruttomiete inkl. Betriebskosten = „Miete ohne Betriebskosten + Pauschale 2,80 €/m²“.
// ---------------------------------------------------------------------------------------------------------------------
const vb = (o) => B.calculateWohnbeihilfeVorarlberg({ householdSize: 1, numAdults: 1, numChildren: 0, familyStatus: 'single', monthlyRent: 800, apartmentSize: 50, housingType: 'rent', annualNetMonthly: 1500, ...o });
const vbPct = (n, income) => B.vorarlbergPercent(data.wohnbeihilfe.vorarlberg, n, income);

test('Vorarlberg Wohnbeihilfe: Status teilweise, Quellen, Stand und Werte aus der Richtlinie 2026', () => {
    const st = data.laenderStatus.vorarlberg.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.notEqual(st.label, 'Näherung, ungeprüft');
    assert.match(st.label, /ungeprüft/);
    assert.equal(st.stand, '2026-12-07');
    for (const u of st.sources) assert.match(u, OFFICIAL, u);
    const c = data.wohnbeihilfe.vorarlberg;
    assert.equal(c._status, 'teilweise verifiziert 2026');
    assert.equal(c._stand, '2026-12-07');
    assert.notEqual(c._uiLabel, 'Näherung, ungeprüft');
    for (const k of ['_source', '_sourceRichtlinie', '_sourceRechner', '_sourceBroschuere', '_sourceGesetz']) { assert.match(c[k], OFFICIAL, k); assert.ok(st.sources.includes(c[k]), k); }
    assert.match(c._sourceRichtlinie, /Wohnbeihilferichtlinie\+2026\.pdf/);
    assert.match(c._sourceGesetz, /Abfrage=LrVbg&Gesetzesnummer=20000363/);
    assert.equal(c.maxRatePerSqm, 11.5);                 // § 7 Abs. 3
    assert.equal(c.betriebskostenPauschale, 2.8);        // § 7 Abs. 3
    assert.equal(c.minArea, 25);                         // § 4 Abs. 1 lit. a
    assert.deepEqual(c.appropriateSize, { byPersons: { 1: 50, 2: 70, 3: 80 }, perAdditional: 10 }); // § 8
    assert.deepEqual(c.zumutbar, { baseIncome: 1243, stepEuro: 22, perPerson: 260, minPct: 1, tableMaxPct: 40, tableMaxPersons: 10 });
    assert.deepEqual(c.reduction, { threeChildren: 10, singleParent: 5, disability: 10, cap: 15 }); // § 9 Abs. 2
    assert.equal(c.minBenefit, 7);                       // § 12 Abs. 2
    assert.equal(c.geringfuegigkeitsgrenze, 551.1);      // § 4 Abs. 2 lit. g, Wert wie OÖ / § 5 Abs. 2 ASVG
    assert.equal(c.incomeLimits, undefined);             // alte Näherungswerte entfernt
    assert.equal(c.maxBenefit, undefined);
    assert.match(c._note, /Betriebskosten/);
    assert.match(c._note, /2,80/);
    assert.match(c._note, /35 %/);
    assert.match(c._note, /Behinderung/);
    assert.match(c._note, /Vermögen/);
    assert.match(c._note, /ab 3 Personen/);
    assert.match(c._note, /1 % des Einkommens/);
    assert.match(c._note, /18,73/);
    assert.match(c._note, /Kindesunterhalt/);
    assert.match(c._note, /Geringfügigkeitsgrenze/);
    assert.match(c._note, /§ 5 Abs\. 2/);
    assert.equal(data.sozialhilfeLaender.vorarlberg.wohnbeihilfe, 'income');
});

test('Vorarlberg Wohnbeihilfe: Einkommenstabelle (Anhang zu § 9) – Zeile p gilt bis 1.243 + 22 p + 260 (n − 1), „bis“ inklusive', () => {
    // Eckwerte der Tabelle der Richtlinie (Zeile %, Spalte Personen): 1/1 = 1.265, 1/10 = 3.605, 30/1 = 1.903, 20/5 = 2.723, 36/2 = 2.295, 40/1 = 2.123, 40/10 = 4.463
    const grenze = (p, n) => 1243 + 22 * p + 260 * (n - 1);
    assert.deepEqual([grenze(1, 1), grenze(1, 10), grenze(30, 1), grenze(20, 5), grenze(36, 2), grenze(40, 1), grenze(40, 10)], [1265, 3605, 1903, 2723, 2295, 2123, 4463]);
    for (const [p, n, inc] of [[1, 1, 1265], [30, 1, 1903], [20, 5, 2723], [36, 2, 2295], [40, 1, 2123], [40, 10, 4463], [1, 10, 3605]]) {
        assert.equal(vbPct(n, inc), p, `${p} % bei ${n} P, ${inc} €`);
        assert.equal(vbPct(n, inc + 0.01), p + 1, `${p + 1} % bei ${n} P, ${inc + 0.01} €`);
    }
    // bis zur ersten Zeile immer 1 %
    assert.equal(vbPct(1, 0), 1);
    assert.equal(vbPct(1, 1243), 1);
    assert.equal(vbPct(2, 1525), 1);
    assert.equal(vbPct(2, 1525.01), 2);
    // Beispiel 3 der Broschüre: 5 Personen, 3.000 € → Tabelle 33 % (Tabelle: 32 % bis 2.987, 33 % bis 3.009)
    assert.equal(vbPct(5, 2987), 32);
    assert.equal(vbPct(5, 3000), 33);
    assert.equal(vbPct(5, 3009), 33);
    // Fortsetzung der Tabellenregel über 10 Personen (wie der Rechner des Landes bis 12 Personen)
    assert.equal(vbPct(11, 3865), 1);
    assert.equal(vbPct(11, 3865.01), 2);
});

test('Vorarlberg Wohnbeihilfe: Beispiel 1 der Landesbroschüre 2026 (1 Person, 60 m², 300 € ohne Betriebskosten, 1.500 € → 210 €)', () => {
    // Im Rechner: Bruttomiete = 300 + 2,80 × 60 = 468 € → 7,80 €/m²; anrechenbar 50 m² × 7,80 = 390; Tabelle bei 1.500 €: 12 % (bis 1.507) = 180
    const r = vb({ monthlyRent: 468, apartmentSize: 60, annualNetMonthly: 1500 });
    assert.equal(r.eligible, true);
    assert.equal(r.ratePerSqm, 7.8);
    assert.equal(r.eligibleArea, 50);
    assert.equal(r.assessableHousingCost, 390);
    assert.equal(r.tablePercent, 12);
    assert.equal(r.reductionPercent, 0);
    assert.equal(r.zumutbarPercent, 12);
    assert.equal(r.reasonableHousingCost, 180);
    assert.equal(r.amount, 210);
});

test('Vorarlberg Wohnbeihilfe: Beispiel 2 der Landesbroschüre 2026 (Alleinerziehende, 2 Kinder, 75 m², 600 € ohne Betriebskosten, 2.000 € → 690 €)', () => {
    // Bruttomiete 600 + 2,80 × 75 = 810 → 10,80 €/m²; 75 m² (80 m² erlaubt) × 10,80 = 810; Tabelle 3 Personen bei 2.000 €: 11 % (bis 2.005); Alleinerziehende −5 → 6 % = 120
    const r = vb({ householdSize: 3, numChildren: 2, monthlyRent: 810, apartmentSize: 75, annualNetMonthly: 2000 });
    assert.equal(r.ratePerSqm, 10.8);
    assert.equal(r.eligibleArea, 75);
    assert.equal(r.assessableHousingCost, 810);
    assert.equal(r.tablePercent, 11);
    assert.equal(r.reductionPercent, 5);
    assert.equal(r.zumutbarPercent, 6);
    assert.equal(r.reasonableHousingCost, 120);
    assert.equal(r.amount, 690);
    assert.equal(r.eligible, true);
});

test('Vorarlberg Wohnbeihilfe: anrechenbare Nutzfläche 50/70/80 m², +10 je weitere Person, nie mehr als die tatsächliche (§ 8)', () => {
    // große Wohnung (200 m², Miete 1.000 € → 5 €/m²): anrechenbare Fläche je Haushaltsgröße
    const areas = [1, 2, 3, 4, 5, 6, 7, 10].map(n => vb({ householdSize: n, numAdults: n, familyStatus: 'married', monthlyRent: 1000, apartmentSize: 200 }).eligibleArea);
    assert.deepEqual(areas, [50, 70, 80, 90, 100, 110, 120, 150]);
    // kleinere Wohnung: tatsächliche Fläche, nicht hochgerechnet
    const r = vb({ householdSize: 3, numAdults: 2, familyStatus: 'married', numChildren: 1, monthlyRent: 300, apartmentSize: 60, annualNetMonthly: 1763 });
    assert.equal(r.eligibleArea, 60);
    assert.equal(r.ratePerSqm, 5);
    assert.equal(r.assessableHousingCost, 300);
});

test('Vorarlberg Wohnbeihilfe: größere Wohnung wird anteilig gekürzt (m²-Preis × anrechenbare Fläche, nicht die ganze Miete)', () => {
    // 1 Person, 100 m², Bruttomiete 800 € = 8,00 €/m²; anrechenbar 50 m² × 8 = 400 (nicht 800); 1.500 € → 12 % = 180 → 220
    const r = vb({ monthlyRent: 800, apartmentSize: 100 });
    assert.equal(r.eligibleArea, 50);
    assert.equal(r.ratePerSqm, 8);
    assert.equal(r.assessableHousingCost, 400);
    assert.equal(r.amount, 220);
    // gleiche Miete in einer 50-m²-Wohnung: 16 €/m² → Deckel 11,50 € → 575 → 395
    const k = vb({ monthlyRent: 800, apartmentSize: 50 });
    assert.equal(k.ratePerSqm, 11.5);
    assert.equal(k.assessableHousingCost, 575);
    assert.equal(k.amount, 395);
    // 4 Personen (Paar + 2 Kinder), 130 m², 1.300 € → 10 €/m², anrechenbar 90 m² = 900; 3.000 € bei 4 Personen: Tabelle 2.023 + 22 p ≥ 3.000 → p = 45 (zu hoch) → kein Anspruch;
    // bei 2.400 €: p = ⌈(2.400 − 2.023) / 22⌉ = 18 (2.419) → 18 % = 432 → 468
    const f = vb({ householdSize: 4, numAdults: 2, numChildren: 2, familyStatus: 'married', monthlyRent: 1300, apartmentSize: 130, annualNetMonthly: 2400 });
    assert.equal(f.assessableHousingCost, 900);
    assert.equal(f.tablePercent, 18);
    assert.equal(f.amount, 468);
});

test('Vorarlberg Wohnbeihilfe: m²-Preis auf Cent gerundet, Höchstpreis 11,50 €/m² (§ 7 Abs. 3), Betrag auf Cent', () => {
    // 500 € / 60 m² = 8,3333 → 8,33 €/m²; 50 m² × 8,33 = 416,50; 1.500 € → 12 % = 180 → 236,50
    const r = vb({ monthlyRent: 500, apartmentSize: 60 });
    assert.equal(r.ratePerSqm, 8.33);
    assert.equal(r.assessableHousingCost, 416.5);
    assert.equal(r.amount, 236.5);
    // genau 11,50 €/m² und darüber: gleicher Deckel
    assert.equal(vb({ monthlyRent: 575, apartmentSize: 50 }).ratePerSqm, 11.5);
    assert.equal(vb({ monthlyRent: 2000, apartmentSize: 50 }).assessableHousingCost, 575);
});

test('Vorarlberg Wohnbeihilfe: Wohnung unter 25 m² keine Wohnbeihilfe (§ 4 Abs. 1 lit. a), ab 25 m² schon', () => {
    const klein = vb({ monthlyRent: 200, apartmentSize: 24.99, annualNetMonthly: 1243 });
    assert.equal(klein.eligible, false);
    assert.equal(klein.amount, 0);
    assert.match(klein.reason, /25 m²/);
    // 25 m², 200 € → 8 €/m² → 200; 1.243 € → 1 % = 12,43 → 187,57
    const r = vb({ monthlyRent: 200, apartmentSize: 25, annualNetMonthly: 1243 });
    assert.equal(r.eligible, true);
    assert.equal(r.eligibleArea, 25);
    assert.equal(r.reasonableHousingCost, 12.43);
    assert.equal(r.amount, 187.57);
});

test('Vorarlberg Wohnbeihilfe: Beträge unter 7 € monatlich werden nicht ausgezahlt (§ 12 Abs. 2), genau 7,00 € schon', () => {
    // 1 Person, 50 m², 1.500 € → 12 % = 180; 187 € / 50 m² = 3,74 → 187,00 → 7,00 €
    const sieben = vb({ monthlyRent: 187, apartmentSize: 50 });
    assert.equal(sieben.amount, 7);
    assert.equal(sieben.eligible, true);
    // 186,50 € → 3,73 → 186,50 → 6,50 €
    const unter = vb({ monthlyRent: 186.5, apartmentSize: 50 });
    assert.equal(unter.eligible, false);
    assert.equal(unter.amount, 0);
    assert.match(unter.reason, /7 €/);
    assert.equal(unter.assessableHousingCost, 186.5);
});

test('Vorarlberg Wohnbeihilfe: kein negativer Betrag, Prozentsatz nie unter 1 % (Begünstigung), kein Anspruch bei hohem Einkommen', () => {
    // 1 Person, 3.000 €: p = ⌈(3.000 − 1.243) / 22⌉ = 80 → 80 % = 2.400 > 575 → 0
    const hoch = vb({ annualNetMonthly: 3000 });
    assert.equal(hoch.tablePercent, 80);
    assert.equal(hoch.eligible, false);
    assert.equal(hoch.amount, 0);
    assert.match(hoch.reason, /nicht niedriger/);
    // Alleinerziehende mit 1 Kind bei 1.300 € (2 Personen, Tabelle 1 %): 1 % − 5 → mindestens 1 % (Rechner des Landes)
    const ae = vb({ householdSize: 2, numChildren: 1, monthlyRent: 700, apartmentSize: 70, annualNetMonthly: 1300 });
    assert.equal(ae.tablePercent, 1);
    assert.equal(ae.reductionPercent, 5);
    assert.equal(ae.zumutbarPercent, 1);
    assert.equal(ae.reasonableHousingCost, 13);
    // Prozentsatz und Betrag nie negativ (Tabellenschleife über Einkommen und Haushalte)
    for (const n of [1, 2, 3, 4, 5, 8]) for (const inc of [0, 500, 1300, 2000, 3000, 6000]) {
        const r = vb({ householdSize: n, numAdults: 1, numChildren: n - 1, monthlyRent: 900, apartmentSize: 90, annualNetMonthly: inc });
        assert.ok(r.zumutbarPercent >= 1 && r.amount >= 0 && r.reductionPercent >= 0, `${n} P, ${inc} €`);
    }
});

test('Vorarlberg Wohnbeihilfe: Begünstigungsklauseln (§ 9 Abs. 2): 3+ Kinder −10, Alleinerziehende −5, zusammen höchstens −15; ohne Kinder keine', () => {
    // Paar mit 3 Kindern (5 Personen), 3.000 €: Tabelle 33 % (Beispiel 3 der Broschüre) − 10 = 23 % = 690
    const k3 = vb({ householdSize: 5, numAdults: 2, numChildren: 3, familyStatus: 'married', monthlyRent: 1300, apartmentSize: 110, annualNetMonthly: 3000 });
    assert.equal(k3.tablePercent, 33);
    assert.equal(k3.reductionPercent, 10);
    assert.equal(k3.zumutbarPercent, 23);
    assert.equal(k3.reasonableHousingCost, 690);
    // 2 Kinder (4 Personen, Paar): keine Minderung
    assert.equal(vb({ householdSize: 4, numAdults: 2, numChildren: 2, familyStatus: 'married', annualNetMonthly: 2400 }).reductionPercent, 0);
    // Alleinerziehende mit 3 Kindern (4 Personen): 10 + 5 = 15 (Obergrenze 15)
    const ae3 = vb({ householdSize: 4, numAdults: 1, numChildren: 3, monthlyRent: 800, apartmentSize: 90, annualNetMonthly: 2400 });
    assert.equal(ae3.tablePercent, 18);
    assert.equal(ae3.reductionPercent, 15);
    assert.equal(ae3.zumutbarPercent, 3);
    // Alleinstehend ohne Kind und Paar ohne Kind: keine Minderung
    assert.equal(vb({}).reductionPercent, 0);
    assert.equal(vb({ householdSize: 2, numAdults: 2, familyStatus: 'married' }).reductionPercent, 0);
    // Alleinerziehende mit 2 Kindern: nur −5 (keine 3 Kinder)
    assert.equal(vb({ householdSize: 3, numAdults: 1, numChildren: 2 }).reductionPercent, 5);
});

test('Vorarlberg Wohnbeihilfe: Haushaltseinkommen = Jahresnetto/12 inkl. Familienbonus Plus und AVAB/AEAB (Jahresausgleich), Eigentum nicht erfasst', () => {
    const a = vb({ annualNetMonthly: 1400, taxCreditsMonthly: 100 });
    assert.equal(a.income, 1500);
    assert.equal(a.zumutbarPercent, 12);
    // ohne annualNetMonthly: laufendes Netto
    assert.equal(vb({ annualNetMonthly: undefined, monthlyNetIncome: 1507 }).zumutbarPercent, 12);
    assert.equal(vb({ annualNetMonthly: undefined, monthlyNetIncome: 1507.01 }).zumutbarPercent, 13);
    const own = vb({ housingType: 'owner' });
    assert.equal(own.eligible, false);
    assert.match(own.reason, /Eigentum/);
});

test('Vorarlberg Wohnbeihilfe: Fälle des Wohnbeihilfe-Rechners 2026 des Landes (Excel, 7.12.2026; Rechner: Miete ohne Betriebskosten)', () => {
    // [Personen, Kinder, alleinerziehend, m², Einkommen, Miete ohne BK, Ergebnis des Rechners]
    const faelle = [
        [1, 0, false, 50, 1243, 300, 427.57], [2, 0, false, 70, 1503, 500, 680.77], [3, 0, false, 80, 1763, 600, 806.37],
        [5, 0, false, 100, 2283, 800, 1057.17], [10, 0, false, 150, 3583, 1300, 1684.67], [5, 3, false, 25, 2540, 150, 169.2],
        [2, 1, true, 60, 1400, 650, 676], [4, 3, true, 80, 1400, 650, 860.4], [10, 3, false, 140, 3349.44, 755.87, 1114.51],
        [9, 8, true, 85, 3191.19, 997.2, 945.59], [6, 4, false, 30, 1153.14, 470.34, 333.47], [11, 5, false, 170, 4200, 1500, 1546], [12, 5, false, 170, 4200, 1500, 1913]
    ];
    for (const [n, kids, ae, area, inc, rent, expected] of faelle) {
        const adults = n - kids;
        const r = vb({ householdSize: n, numAdults: adults, numChildren: kids, familyStatus: adults >= 2 ? 'married' : 'single', monthlyRent: rent + 2.8 * area, apartmentSize: area, annualNetMonthly: inc });
        assert.equal(r.amount, expected, `${n} P, ${kids} Kinder, ${area} m², ${inc} €, ${rent} €`);
        assert.equal(r.reductionPercent > 0, ae || kids >= 3);
    }
});

test('Vorarlberg Wohnbeihilfe: 35-%-Grenze des Landesrechners gilt nicht (Auslegung: Richtlinie, Tabelle bis 40 %)', () => {
    // 6 Personen (Ehepaar-Haushalt), 110 m², 900 € ohne Betriebskosten (m²-Preis 10,98 €), 3.313,01 € → Tabelle 36 % (Zeile 36 % gilt bis 3.335 €);
    // Landesrechner: „Keine Wohnbeihilfe möglich“; Richtlinie: 110 × 10,98 = 1.207,80 − 36 % von 3.313,01 (1.192,68) = 15,12 €
    const r = vb({ householdSize: 6, numAdults: 6, familyStatus: 'married', monthlyRent: 900 + 2.8 * 110, apartmentSize: 110, annualNetMonthly: 3313.01 });
    assert.equal(r.tablePercent, 36);
    assert.equal(r.zumutbarPercent, 36);
    assert.equal(r.amount, 15.12);
    assert.match(r.warning, /Der Rechner des Landes weist hier keinen Anspruch aus/);
    assert.match(r.warning, /markierte Richtwerte 36–39 %/);
    // H1: die 35-%-Grenze des Landesrechners greift schon ab 3 Personen (nicht erst ab 6)
    // Reviewer: 3 Personen, 80 m², 2.533,01 €, Aufwand am Höchstsatz 11,50 €/m² → 8,12 € (Landesrechner: 0)
    const d3 = vb({ householdSize: 3, numAdults: 3, familyStatus: 'married', monthlyRent: 11.5 * 80, apartmentSize: 80, annualNetMonthly: 2533.01 });
    assert.equal(d3.zumutbarPercent, 36);
    assert.equal(d3.amount, 8.12);
    assert.match(d3.warning, /keinen Anspruch aus/);
    const under = vb({ householdSize: 3, numAdults: 3, familyStatus: 'married', monthlyRent: 11.5 * 80, apartmentSize: 80, annualNetMonthly: 2000 });
    assert.ok(under.zumutbarPercent <= 35);
    assert.doesNotMatch(under.warning || '', /keinen Anspruch aus/);
});


test('Vorarlberg Wohnbeihilfe: Beschäftigungserfordernis (§ 4 Abs. 2 lit. g, h) – ohne Erwerbseinkommen über der Geringfügigkeitsgrenze keine Beihilfe', () => {
    const ganz = { monthlyRent: 600, apartmentSize: 50, housingType: 'rent', federalState: 'vorarlberg' };
    // Single, 0 € brutto → 0 (lit. g)
    const zero = runScenario({ monthlyGross: 0, familyStatus: 'single', ...ganz });
    assert.equal(zero.benefits.wohnbeihilfe.eligible, false);
    assert.equal(zero.benefits.wohnbeihilfe.amount, 0);
    assert.match(zero.benefits.wohnbeihilfe.reason, /§ 4 Abs\. 2 lit\. g/);
    assert.match(zero.benefits.wohnbeihilfe.reason, /kein Einkommen aus vollberuflicher Tätigkeit oder Folgeeinkommen/);
    // Single, 500 € brutto ≤ 551,10 € → 0 (Teilzeit muss die Geringfügigkeitsgrenze überschreiten)
    const low = runScenario({ monthlyGross: 500, familyStatus: 'single', ...ganz });
    assert.ok(500 <= data.wohnbeihilfe.vorarlberg.geringfuegigkeitsgrenze);
    assert.equal(low.benefits.wohnbeihilfe.eligible, false);
    assert.equal(low.benefits.wohnbeihilfe.amount, 0);
    assert.match(low.benefits.wohnbeihilfe.reason, /§ 4 Abs\. 2 lit\. g/);
    // Alleinerziehend, Kind 4 Jahre, 0 € → Ausnahme lit. h, Beihilfe > 0
    const ae = runScenario({ monthlyGross: 0, familyStatus: 'single', childrenAges: [4], monthlyRent: 600, apartmentSize: 50, housingType: 'rent', federalState: 'vorarlberg' });
    assert.equal(ae.benefits.wohnbeihilfe.eligible, true);
    assert.ok(ae.benefits.wohnbeihilfe.amount > 0);
    // Paar 1.600 € + 0 €: eine Person liegt über der Grenze → Beihilfe > 0
    const paar = runScenario({ monthlyGross: 1600, partnerIncome: 0, familyStatus: 'married', monthlyRent: 900, apartmentSize: 70, housingType: 'rent', federalState: 'vorarlberg' });
    assert.ok(paar.benefits.wohnbeihilfe.amount > 0);
    assert.equal(paar.benefits.wohnbeihilfe.eligible, true);
    // Teilzeit über der Grenze: nicht ausgeschlossen, aber Warnung (nicht bei lit. h)
    const teil = vb({ annualNetMonthly: 900, weeklyHours: 20 });
    assert.equal(teil.eligible, true);
    assert.ok(teil.amount > 0);
    assert.match(teil.warning, /Bei Teilzeit gewährt das Land Wohnbeihilfe nur in Ausnahmefällen/);
    assert.match(teil.warning, /30 Wochenstunden/);
    const aeTeil = vb({ householdSize: 2, numChildren: 1, childrenAges: [4], annualNetMonthly: 900, weeklyHours: 20, monthlyRent: 700, apartmentSize: 60 });
    assert.doesNotMatch(aeTeil.warning || '', /Bei Teilzeit/);
    // 30 Wochenstunden: keine Teilzeit-Warnung
    assert.doesNotMatch(vb({ annualNetMonthly: 900, weeklyHours: 30 }).warning || '', /Bei Teilzeit/);
});

test('Vorarlberg: Zusammenspiel im Rechner (Basis Jahresnetto/12) – Wohnbeihilfe zählt als Einkommen der Sozialhilfe', () => {
    // 1.800 € brutto, 700 € Miete, 60 m²: Jahresnetto/12 = 1.736,74 → Tabelle 23 % (bis 1.749) = 399,45; m²-Preis 11,67 → 11,50 → 575 − 399,45 = 175,55
    const sc = runScenario({ monthlyGross: 1800, familyStatus: 'single', monthlyRent: 700, apartmentSize: 60, housingType: 'rent', federalState: 'vorarlberg' });
    assert.equal(round2(sc.tax.annualNet / 12), 1736.74);
    assert.equal(sc.benefits.wohnbeihilfe.federalState, 'vorarlberg');
    assert.equal(sc.benefits.wohnbeihilfe.zumutbarPercent, 23);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 175.55);
    assert.ok(sc.benefits.wohnbeihilfe.warning.includes('2,80'));
    // Sozialhilfe: Wohnbeihilfe ist Einkommen (Modus „income“) → um genau den Betrag niedriger als ohne
    // 900 € brutto: Jahresnetto/12 = 892,74 € liegt über der Geringfügigkeitsgrenze 551,10 € → Beihilfe bleibt (Stunden unbekannt, daher keine Teilzeit-Warnung)
    const lo = runScenario({ monthlyGross: 900, familyStatus: 'single', monthlyRent: 600, apartmentSize: 50, housingType: 'rent', federalState: 'vorarlberg' });
    assert.equal(round2(lo.tax.annualNet / 12), 892.74);
    assert.equal(lo.benefits.wohnbeihilfe.zumutbarPercent, 1);              // 1 % bis 1.265 €
    assert.equal(lo.benefits.wohnbeihilfe.amount, 566.07);                  // 575 − 8,93
    const ohne = B.calculateSozialhilfeLand({ numChildren: 0, familyStatus: 'single', housingType: 'rent', monthlyGross: 900, monthlyNetIncome: lo.tax.netLaufend, monthlyRent: 600, wohnbeihilfe: 0 }, 'vorarlberg');
    assert.equal(lo.benefits.sozialhilfe.amount, round2(ohne.amount - 566.07));
    assert.ok(lo.benefits.wohnbeihilfe.eligible);
});

test('berechnungen.html: Vorarlberg-Wohnbeihilfe ohne Näherungs-Label, mit Quellen, Stand, Betriebskosten-Pauschale und Auslegungen', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Vorarlberg -->');
    const block = sec.slice(i, sec.indexOf('<!-- Kärnten -->'));
    assert.ok(i > 0 && block.length > 500, 'Vorarlberg-Abschnitt fehlt');
    const text = textOf(block);
    assert.ok(!/Näherung, ungeprüft/.test(text), 'Vorarlberg-Abschnitt trägt noch das Näherungs-Label');
    const c = data.wohnbeihilfe.vorarlberg;
    for (const k of ['_source', '_sourceRichtlinie', '_sourceRechner', '_sourceBroschuere', '_sourceGesetz']) assert.ok(block.includes(c[k].replace(/&/g, '&amp;')), `Quelle ${k}`);
    assert.ok(text.includes('Stand 07.12.2026'));
    assert.match(text, /Wohnbeihilferichtlinie 2026/);
    assert.match(text, /Betriebskostenanteil von €2,80, höchstens €11,50/);
    assert.match(text, /größere Wohnungen werden damit anteilig gekürzt/);
    assert.match(text, /unter 25 m² gibt es keine Wohnbeihilfe/);
    assert.match(text, /Auslegungen/);
    assert.match(text, /Miete <em>ohne<\/em> Betriebskosten|Miete ohne Betriebskosten/);
    assert.match(text, /35 %/);
    assert.match(text, /ab 3 Personen/);
    assert.ok(!/ab 6 Personen mit hoher Miete/.test(text), '35-%-Hinweis nennt noch fälschlich erst ab 6 Personen');
    assert.match(text, /Beihilfe zu hoch, darunter zu niedrig/);
    assert.match(text, /Vermögen/);
    assert.match(text, /Behinderung/);
    assert.match(text, /unter €7,00 im Monat wird sie nicht ausgezahlt/);
    assert.match(text, /als Einkommen/);
    assert.match(text, /laut Richtlinie § 2/);
    assert.match(text, /Geringfügigkeitsgrenze/);
    assert.match(text, /Kind unter 6/);
    assert.match(text, /Kindesunterhalt|Unterhaltsvorschuss/);
    assert.match(text, /Drittstaatsangehörige erst nach mehr als 10 Jahren/);
    assert.match(text, /Hauptwohnsitz in der Wohnung/);
    assert.match(text, /keine weitere Wohnung/);
    assert.match(text, /bis 12 Personen/);
    // Tabellenzellen = Code; Prozentsätze nach Abzug mindestens 1 % (kein negativer Wert)
    const area = (n) => n <= 3 ? c.appropriateSize.byPersons[n] : c.appropriateSize.byPersons[3] + (n - 3) * c.appropriateSize.perAdditional;
    for (const n of [1, 2, 3, 4, 5, 6]) {
        const t = vbPct(n, 2000);
        const ae = Math.max(c.zumutbar.minPct, t - c.reduction.singleParent);
        const k3 = Math.max(c.zumutbar.minPct, t - c.reduction.threeChildren);
        const first = c.zumutbar.baseIncome + c.zumutbar.stepEuro + (n - 1) * c.zumutbar.perPerson;
        const cell = `${t} % (Alleinerziehende: ${n === 1 ? '–' : ae + ' %'}; 3 Kinder: ${n <= 3 ? '–' : k3 + ' %'})`;
        assert.ok(text.includes(cell), `Tabellenzelle ${n} Personen: ${cell}`);
        assert.ok(text.includes(`${area(n)} m² ${euro(area(n) * c.maxRatePerSqm)} bis ${euro(first)} ${cell}`), `Tabellenzeile ${n} Personen`);
        assert.ok(ae >= 1 && k3 >= 1);
    }
    assert.ok(!/(Alleinerziehende|3 Kinder):\s*-\d/.test(text), 'negativer Prozentsatz in der Seitentabelle');
    // Beispiel = Code (Beispiel 2 der Landesbroschüre: 690 €)
    const r = B.calculateWohnbeihilfeVorarlberg({ householdSize: 3, numAdults: 1, numChildren: 2, familyStatus: 'single', monthlyNetIncome: 2000, monthlyRent: 810, apartmentSize: 75, housingType: 'rent' });
    assert.equal(r.amount, 690);
    const ex = textOf(sectionById(html, 'beispiel-wohnbeihilfe-vorarlberg'));
    for (const v of [r.amount, r.reasonableHousingCost, r.assessableHousingCost, r.ratePerSqm, 810]) assert.ok(ex.includes(euro(v)), `Beispiel enthält ${euro(v)}`);
    assert.ok(ex.includes('6 %') && ex.includes('11 %'));
    // Vorarlberg steht nicht mehr in der Näherungstabelle und nicht mehr in deren Quellenliste
    const generic = sec.slice(sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(!/<td><strong>Vorarlberg<\/strong><\/td>/.test(generic), 'Vorarlberg noch in der Näherungstabelle');
    assert.ok(!/>Vorarlberg<\/a>/.test(generic), 'Vorarlberg noch in der Quellenliste der Näherung');
    assert.ok(!/NÖ und Vbg/.test(generic));
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(data.laenderStatus.vorarlberg.wohnbeihilfe.label));
    assert.ok(!/Niederösterreich, Vorarlberg,/.test(lt));
});

// ---------------------------------------------------------------------------------------------------------------
// Kärnten: Kärntner Wohnbeihilfegesetz (K-WBHG § 6, § 7) mit der Wohnbeihilfeverordnung 2026 (LGBl. Nr. 72/2025); alle Werte von Hand gerechnet
// (das Land bietet keinen Rechner).
// ---------------------------------------------------------------------------------------------------------------
const kc = () => data.wohnbeihilfe.carinthia;
const kt = (o) => B.calculateWohnbeihilfeKaernten({ householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [], familyStatus: 'single', monthlyRent: 600, apartmentSize: 50, housingType: 'rent', annualNetMonthly: 1500, ...o });

test('Kärnten Wohnbeihilfe: Status teilweise, Quellen, Stand und Werte aus K-WBHG und Wohnbeihilfeverordnung 2026', () => {
    const st = data.laenderStatus.carinthia.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.notEqual(st.label, 'Näherung, ungeprüft');
    assert.match(st.label, /ungeprüft/);
    assert.equal(st.stand, '2026-12-07');
    for (const u of st.sources) assert.match(u, OFFICIAL, u);
    const c = kc();
    assert.equal(c._status, 'teilweise verifiziert 2026');
    assert.equal(c._stand, '2026-12-07');
    for (const k of ['_source', '_sourceGesetz', '_sourceVerordnung', '_sourceVerordnung2027', '_sourceBroschuere', '_sourceFlyer']) { assert.match(c[k], OFFICIAL, k); assert.ok(st.sources.includes(c[k]), k); }
    assert.match(c._source, /ktn\.gv\.at\/Service\/Formulare-und-Leistungen\/BW-L58$/);        // aktuelle Landesseite (SG-A14-WBH ist leer)
    assert.match(c._sourceGesetz, /Abfrage=LrK&Gesetzesnummer=20000951/);
    assert.match(c._sourceVerordnung, /LGBLA_KA_20251127_72/);
    assert.match(c._sourceVerordnung2027, /LGBLA_KA_20261202_79/);
    assert.match(c._sourceBroschuere, /Forms\/Download\/BW18$/);
    assert.match(c._sourceFlyer, /Forms\/Download\/BW491$/);
    assert.equal(c.wohnkostenfaktor, 4);                  // § 6 Abs. 2 Z 1
    assert.equal(c.betriebskostenfaktor, 2.5);            // § 6 Abs. 2 Z 2
    assert.deepEqual(c.appropriateSize, { first: 50, perAdditional: 10 }); // § 6 Abs. 2, 3
    assert.equal(c.maxRentPerSqm, 11.66);                 // § 6 Abs. 4
    assert.equal(c.pauschalHauptmietzinsShare, 0.6154);   // § 6 Abs. 5
    assert.equal(c.maxBenefit, 500);                      // § 6 Abs. 8
    assert.equal(c.maxBetriebskostenunterstuetzung, 192.3); // § 7 Abs. 5 = 38,46 % × 500 (Landesseite: 192,30 €)
    assert.equal(c.bkuShare, 0.3846);                     // § 7 Abs. 4, 5
    assert.equal(c.minBenefit, 5);                        // § 9 Abs. 7
    assert.equal(c.zumutbar.childShift, 200);             // § 6 Abs. 7
    // Verordnung 2026 (LGBl. Nr. 72/2025): Grenzbeträge 1.027 / 1.233 / 1.438 / 1.643 / 1.849 mit 0 / 30 / 40 / 50 / 60 / 70 %
    assert.deepEqual(c.zumutbar.bands, [
        { upTo: 1027, pct: 0 }, { upTo: 1233, pct: 30 }, { upTo: 1438, pct: 40 }, { upTo: 1643, pct: 50 }, { upTo: 1849, pct: 60 }, { pct: 70 }
    ]);
    // Verordnung 2027 (LGBl. Nr. 79/2026, ab 1.1.2027) nur hinterlegt, nicht angewendet
    assert.deepEqual(c.zumutbar.bands2027.map(b => b.upTo), [1056, 1268, 1478, 1689, 1901, undefined]);
    assert.equal(c.incomeLimits, undefined);              // alte Näherungswerte entfernt
    for (const re of [/BW18/, /BW491/, /61,54 %/, /Familienbonus/, /Kinderabsetzbetrag/, /Heizkosten/, /förderrelevanten Betriebskostenanteil/, /Behinderung/, /Staatsbürgerschaft/, /Betriebskostenunterstützung/, /11,66/, /192,30/, /200 € je minderjährigem Kind/, /Jänner 2027/, /davon Betriebs-\/Heizkosten/]) assert.match(c._note, re);
    assert.equal(data.sozialhilfeLaender.carinthia.wohnbeihilfe, 'housing');
});

test('Kärnten Wohnbeihilfe: zumutbare Kosten je Einkommensteil (Verordnung 2026), Grenzen inklusive, marginal, nie negativ', () => {
    const c = kc();
    const z = (i, k = 0) => B.kaerntenZumutbar(c, i, k);
    assert.equal(z(0), 0);
    assert.equal(z(1027), 0);                      // bis 1.027 € 0 %
    assert.equal(z(1027.01), 0);                   // 0,01 € × 30 % = 0,003 → auf Cent 0,00
    assert.equal(z(1027.04), 0.01);                // 0,04 × 30 % = 0,012
    assert.equal(z(1233), 61.8);                   // 30 % × 206
    assert.equal(z(1438), 143.8);                  // + 40 % × 205
    assert.equal(z(1643), 246.3);                  // + 50 % × 205
    assert.equal(z(1849), 369.9);                  // + 60 % × 206
    assert.equal(z(2000), 475.6);                  // + 70 % × 151
    assert.equal(z(1500), 174.8);                  // 61,8 + 82 + 50 % × 62 … 143,8 + 31
    // je minderjährigem Kind verschieben sich alle Grenzbeträge um 200 €: 1 Kind → 1.500 € wie 1.300 € ohne Kind
    assert.equal(z(1500, 1), z(1300, 0));
    assert.equal(z(1500, 2), z(1100, 0));
    assert.equal(z(1227, 1), 0);
    assert.equal(z(1233 + 200, 1), 61.8);
    assert.equal(z(1000, 5), 0);
    // nie negativ, Anteil am Einkommen nie über 70 %
    for (const k of [0, 1, 3]) for (const i of [0, 500, 1027, 1300, 2500, 10000]) {
        const v = z(i, k);
        assert.ok(v >= 0 && v <= i * 0.7 + 0.005, `${i} € / ${k} Kinder: ${v}`);
    }
    // H2: kaufmännisch auf Cent (halbe auf), in ganzen Cent gerechnet (2.242,99 € / 3 Kinder: 246,295 → 246,30, nicht 246,29)
    assert.equal(z(2242.99, 3), 246.3);
    assert.equal(z(1935.21, 2), 192.41);          // Beispiel 4 der Broschüre: 50 % × 97,21 = 48,605 → 48,61
    assert.equal(z(1255.77, 0), 70.91);           // Beispiel 2: 40 % × 22,77 = 9,108 → 9,11 (Broschüre druckt 9,10)
    // gleiche Werte über die Rechnerfunktion (Haushalt, nicht je Person: 2 Erwachsene ändern die Grenzen nicht)
    assert.equal(kt({ annualNetMonthly: 1500 }).reasonableHousingCost, 174.8);
    assert.equal(kt({ householdSize: 2, numAdults: 2, familyStatus: 'married', annualNetMonthly: 1500 }).reasonableHousingCost, 174.8);
});

test('Kärnten Wohnbeihilfe: Rechenbeispiele von Hand (förderrelevant − zumutbar, höchstens tatsächliche Kosten und 500 €)', () => {
    // 1 Person, 50 m², 600 €, 1.500 €: 325 − 174,80 = 150,20
    const a = kt({});
    assert.equal(a.eligible, true);
    assert.equal(a.amount, 150.2);
    assert.equal(a.assessableHousingCost, 325);
    assert.equal(a.eligibleArea, 50);
    assert.equal(a.hauptmietzins, 369.24);                // 61,54 % × 600
    assert.equal(a.hauptmietzinsPerSqm, 7.38);
    // 2 Personen (Alleinerziehende, Kind 5), 60 m², 1.500 €: 390 − 88,60 (Grenzen +200) = 301,40
    const b = kt({ householdSize: 2, numChildren: 1, childrenAges: [5], apartmentSize: 60, monthlyRent: 700 });
    assert.equal(b.amount, 301.4);
    assert.equal(b.reasonableHousingCost, 88.6);
    assert.equal(b.eligibleArea, 60);
    // Einkommen bis 1.027 €: volle förderrelevante Kosten (325 €), aber höchstens die tatsächliche Miete
    assert.equal(kt({ annualNetMonthly: 1027, monthlyRent: 800 }).amount, 325);
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 300 }).amount, 300);
    // Höchstbetrag 500 €: 5 Personen, 90 m², 700 € Miete, kein Einkommen: min(585, 700, 500)
    assert.equal(kt({ householdSize: 5, numChildren: 3, numAdults: 2, familyStatus: 'married', childrenAges: [3, 5, 8], apartmentSize: 90, monthlyRent: 700, annualNetMonthly: 0 }).amount, 500);
    // hohes Einkommen: kein Anspruch, kein negativer Betrag
    const rich = kt({ annualNetMonthly: 2500 });
    assert.equal(rich.eligible, false);
    assert.equal(rich.amount, 0);
    assert.match(rich.reason, /nicht niedriger/);
});

test('Kärnten Wohnbeihilfe: förderrelevante Fläche 50 m² + 10 je weitere Person (Alleinerziehende ohne Sonderregel), mindestens fiktiv 50 m², größere Wohnung nicht anteilig gekürzt', () => {
    const area = (n, size) => kt({ householdSize: n, numChildren: n - 1, childrenAges: Array(n - 1).fill(20), apartmentSize: size, monthlyRent: 2000, annualNetMonthly: 0 }).eligibleArea;
    assert.deepEqual([1, 2, 3, 4, 5].map(n => area(n, 300)), [50, 60, 70, 80, 90]);
    assert.equal(area(1, 30), 50);        // kleiner als 50 m²: fiktiv 50 (§ 6 Abs. 3)
    assert.equal(area(2, 40), 50);
    assert.equal(area(2, 55), 55);        // tatsächliche Fläche zwischen 50 und der Obergrenze
    assert.equal(area(2, 60), 60);
    assert.equal(area(2, 61), 60);
    // Alleinerziehende (1 Erwachsener + 1 Kind) und Paar (2 Erwachsene) haben dieselbe Fläche
    const sp = kt({ householdSize: 2, numChildren: 1, childrenAges: [4], apartmentSize: 100, monthlyRent: 900, annualNetMonthly: 1100 });
    const paar = kt({ householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 100, monthlyRent: 900, annualNetMonthly: 1100 });
    assert.equal(sp.eligibleArea, 60);
    assert.equal(paar.eligibleArea, 60);
    // größere Wohnung: förderrelevant nur 60 m² × 6,50 = 390, die Miete wird nicht anteilig gekürzt:
    // Paar 1.100 €: zumutbar 0,3 × 73 = 21,90 → 368,10 (Miete 900 € > 390 €); mit 1 Kind verschieben sich die Grenzen → 390 − 0 = 390
    assert.equal(paar.amount, 368.1);
    assert.equal(sp.amount, 390);
    assert.equal(sp.assessableHousingCost, 390);
    // bei 100 m² gilt für die 11,66-€-Prüfung die tatsächliche Fläche: 900 × 61,54 % = 553,86 € → 5,54 €/m²
    assert.equal(paar.hauptmietzinsPerSqm, 5.54);
});

test('Kärnten Wohnbeihilfe: Hauptmietzins über 11,66 €/m² (61,54 % der Pauschalmiete) schließt aus – Grenze 947/948 € bei 50 m²', () => {
    const r947 = kt({ annualNetMonthly: 0, monthlyRent: 947 });
    const r948 = kt({ annualNetMonthly: 0, monthlyRent: 948 });
    assert.equal(r947.hauptmietzins, 582.78);              // 947 × 0,6154 = 582,7838
    assert.equal(r947.eligible, true);
    assert.equal(r947.amount, 325);
    assert.equal(r948.hauptmietzins, 583.4);               // 948 × 0,6154 = 583,3992
    assert.equal(r948.eligible, false);
    assert.equal(r948.amount, 0);
    assert.match(r948.reason, /11,66/);
    assert.match(r948.reason, /§ 6 Abs\. 4/);
    // gleiche Miete, größere Wohnung (100 m²): 5,83 €/m² → kein Ausschluss; Betrag durch 325 € (1 Person) begrenzt
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 948, apartmentSize: 100 }).amount, 325);
    // 100 m²: 1.894 € → 1.165,56/100 = 11,66 (nicht darüber) ok, 1.896 € → 11,67 ausgeschlossen
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 1894, apartmentSize: 100 }).eligible, true);
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 1896, apartmentSize: 100 }).eligible, false);
});

test('Kärnten Wohnbeihilfe: Beträge unter 5 € werden nicht geleistet (§ 9 Abs. 7), genau 5,00 € schon', () => {
    // 1 Person: 325 − zumutbar; im 60-%-Bereich: zumutbar = 246,30 + 0,6 × (I − 1.643)
    const at5 = kt({ annualNetMonthly: 1765.83, monthlyRent: 600 });
    assert.equal(at5.reasonableHousingCost, 320);
    assert.equal(at5.amount, 5);
    assert.equal(at5.eligible, true);
    const at499 = kt({ annualNetMonthly: 1765.85, monthlyRent: 600 });
    assert.equal(at499.reasonableHousingCost, 320.01);
    assert.equal(at499.eligible, false);
    assert.equal(at499.amount, 0);
    assert.match(at499.reason, /unter 5 €/);
});

test('Kärnten Wohnbeihilfe: „minderjährig“ = unter 18 (Grenzbeträge +200 €), alle Kinder zählen für die Fläche', () => {
    const base = { householdSize: 2, numChildren: 1, apartmentSize: 60, monthlyRent: 700, annualNetMonthly: 1500 };
    const k17 = kt({ ...base, childrenAges: [17] });
    const k18 = kt({ ...base, childrenAges: [18] });
    assert.equal(k17.minorChildren, 1);
    assert.equal(k18.minorChildren, 0);
    assert.equal(k17.reasonableHousingCost, 88.6);
    assert.equal(k18.reasonableHousingCost, 174.8);
    assert.equal(k17.eligibleArea, 60);
    assert.equal(k18.eligibleArea, 60);        // das 18-jährige Kind zählt für die Fläche (Person im Haushalt)
    assert.ok(k17.amount > k18.amount);
});

test('Kärnten Betriebskostenunterstützung (§ 7): Eigentum ohne Kredit; mit Kredit nicht erfasst', () => {
    // 1 Person, 50 m², Betriebskosten 150 €, 1.500 €: förderrelevant 125 − 38,46 % × 174,80 (= 67,23) = 57,77
    const own = kt({ housingType: 'owned', monthlyRent: 150 });
    assert.equal(own.kind, 'betriebskostenunterstuetzung');
    assert.equal(own.assessableHousingCost, 125);
    assert.equal(own.reasonableHousingCost, 67.23);
    assert.equal(own.amount, 57.77);
    assert.equal(own.eligible, true);
    // höchstens die tatsächlichen Betriebskosten
    assert.equal(kt({ housingType: 'owned', monthlyRent: 40, annualNetMonthly: 0 }).amount, 40);
    // Höchstbetrag 192,30 € (5 Personen, 225 € förderrelevant, kein Einkommen)
    const big = kt({ housingType: 'owned', householdSize: 5, numAdults: 2, numChildren: 3, familyStatus: 'married', childrenAges: [3, 5, 8], apartmentSize: 90, monthlyRent: 300, annualNetMonthly: 0 });
    assert.equal(big.assessableHousingCost, 225);
    assert.equal(big.amount, 192.3);
    // Eigentum: keine Prüfung des Hauptmietzinses (11,66 €/m² gilt nur für die Wohnbeihilfe)
    assert.equal(kt({ housingType: 'owned', monthlyRent: 900, annualNetMonthly: 0 }).amount, 125);
    // nichts: Einkommen 1.800 € → zumutbar 340,50 (246,30 + 60 % × 157) × 0,3846 = 130,96 > 125 → 0
    const none = kt({ housingType: 'owned', monthlyRent: 150, annualNetMonthly: 1800 });
    assert.equal(none.eligible, false);
    assert.equal(none.amount, 0);
    // Eigentum mit Kredit: Kreditrate und Betriebskosten stehen in einem Feld
    const loan = kt({ housingType: 'loan', monthlyRent: 900 });
    assert.equal(loan.eligible, false);
    assert.equal(loan.amount, 0);
    assert.match(loan.reason, /Kreditrate/);
});

test('Kärnten Wohnbeihilfe: Einkommen = Jahresnetto/12 inkl. Sonderzahlungen, Familienbonus Plus nicht eingerechnet, AVAB/AEAB schon (Auslegung § 5 Abs. 3 Z 1 lit. e)', () => {
    const sc = runScenario({ monthlyGross: 2200, familyStatus: 'single', childrenAges: [5], monthlyRent: 700, apartmentSize: 60, housingType: 'rent', federalState: 'carinthia' });
    const w = sc.benefits.wohnbeihilfe;
    assert.equal(w.federalState, 'carinthia');
    assert.ok(sc.benefits.familienbonus.usedBonus > 0, 'Familienbonus Plus wird genutzt');
    const expected = sc.tax.annualNet / 12 + sc.benefits.avab.annualCredit / 12;
    assert.equal(round2(w.income), round2(expected));
    assert.ok(w.income < sc.tax.annualNet / 12 + sc.benefits.totalTaxCredits / 12, 'Familienbonus ist nicht im Einkommen');
    // Familienbeihilfe zählt nicht zum Einkommen (Abs. 4 Z 1)
    assert.ok(w.income < 2200);
    assert.match(w.warning, /Familienbonus Plus zählt nicht zum Einkommen/);
    assert.match(w.warning, /Kinderabsetzbetrag/);
    assert.match(w.warning, /wörtlich denkbar, Beihilfe dann höher/);
    // ohne Kinder keine Familienbonus-Warnung
    const s0 = runScenario({ monthlyGross: 1500, familyStatus: 'single', monthlyRent: 600, apartmentSize: 50, housingType: 'rent', federalState: 'carinthia' });
    assert.doesNotMatch(s0.benefits.wohnbeihilfe.warning, /Familienbonus/);
    assert.match(s0.benefits.wohnbeihilfe.warning, /61,54 %/);
    assert.match(s0.benefits.wohnbeihilfe.warning, /fehlende Heizkosten senken den förderrelevanten Betriebskostenanteil/);
});

test('Kärnten: kein Beschäftigungserfordernis, kein Vermögenstest – auch ohne Erwerbseinkommen Wohnbeihilfe; K-WBHG ersetzt den Wohnanteil der Sozialhilfe (Modus „housing“)', () => {
    const sc = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 500, apartmentSize: 50, housingType: 'rent', federalState: 'carinthia' });
    assert.equal(sc.benefits.wohnbeihilfe.eligible, true);
    assert.equal(sc.benefits.wohnbeihilfe.amount, 325);
    // Sozialhilfe: Satz 1.229,89 €, der Wohnanteil (25 % = 307,47 €) wird durch die Wohnbeihilfe gedeckt (Differenz wird nicht noch einmal ausgezahlt)
    const sh = sc.benefits.sozialhilfe;
    assert.equal(round2(sh.amount), round2(1229.89 - 0.25 * 1229.89));
    // ohne Wohnbeihilfe (hoher Hauptmietzins): voller Satz
    const high = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 1000, apartmentSize: 50, housingType: 'rent', federalState: 'carinthia' });
    assert.equal(high.benefits.wohnbeihilfe.amount, 0);
    assert.equal(round2(high.benefits.sozialhilfe.amount), 1229.89);
});

test('berechnungen.html: Kärnten-Wohnbeihilfe ohne Näherungs-Label, mit Quellen, Stand, Tabellen aus dem Code und Auslegungen', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Kärnten -->');
    const block = sec.slice(i, sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(i > 0 && block.length > 500, 'Kärnten-Abschnitt fehlt');
    const text = textOf(block);
    assert.ok(!/Näherung, ungeprüft/.test(text), 'Kärnten-Abschnitt trägt noch das Näherungs-Label');
    const c = kc();
    for (const k of ['_source', '_sourceGesetz', '_sourceVerordnung', '_sourceVerordnung2027', '_sourceBroschuere', '_sourceFlyer']) assert.ok(block.includes(c[k].replace(/&/g, '&amp;')), `Quelle ${k}`);
    assert.ok(text.includes('Stand 07.12.2026'));
    for (const re of [/Kärntner Wohnbeihilfegesetz/, /Wohnbeihilfeverordnung 2026/, /Wohnbeihilfeverordnung 2027/, /Informationsbroschüre BW18/, /Flyer BW491/, /Haushaltsgrenzen, nicht je Person/,
        /für Alleinerziehende gibt es keine Sonderregel/, /Größere Wohnungen werden nicht anteilig gekürzt/, /keine negativen Sätze/, /Beträge unter €5 im Monat werden nicht geleistet/,
        /Hauptmietzins über €11,66 je m²/, /61,54 %/, /ab einer Bruttomiete von €948/, /Sprung auf null/, /Familienbonus Plus/, /Kinderabsetzbetrag/, /fehlende Heizkosten senken den förderrelevanten Betriebskostenanteil/, /Betriebskostenunterstützung/, /€192,30/,
        /kein Beschäftigungserfordernis und keinen Vermögenstest/, /Behinderung/, /Staatsbürgerschaft/, /Arbeitslosengeld, Notstandshilfe, Pension oder Sozialhilfe/, /Vorjahreseinkommen/,
        /je Bestandteil/, /Umstellung auf die Wohnbeihilfeverordnung 2027/, /Jänner 2027/, /davon Betriebs-\/Heizkosten/]) assert.match(text, re);
    assert.ok(!/eine Gegenprobe mit dem Landesverfahren gibt es nicht/.test(text), 'alte Aussage „keine Gegenprobe“ steht noch auf der Seite');
    // Tabellenzellen = Code (Einkommensteile mit 0/1/2 Kindern, Prozentsätze, Flächen)
    const eu = (x) => euro(x);
    const bands = c.zumutbar.bands;
    bands.forEach((b, idx) => {
        const lo = idx === 0 ? null : bands[idx - 1].upTo;
        const cell = (k) => { const s = c.zumutbar.childShift * k; return idx === 0 ? `bis ${eu(b.upTo + s)}` : b.upTo == null ? `über ${eu(lo + s)}` : `${eu(lo + s + 0.01)} bis ${eu(b.upTo + s)}`; };
        assert.ok(text.includes(`${cell(0)} ${cell(1)} ${cell(2)} ${b.pct} %`), `Tabellenzeile ${idx}: ${cell(0)}`);
    });
    for (const n of [1, 2, 3, 4, 5]) {
        const area = 50 + (n - 1) * 10;
        assert.ok(text.includes(`${n} ${n === 1 ? 'Person' : 'Personen'} ${area} m² ${eu(area * 6.5)} ${eu(area * 2.5)}`), `Flächenzeile ${n}`);
    }
    assert.ok(!/-\d+ %/.test(text.replace(/\d{4}-\d{2}-\d{2}/g, '')), 'negativer Prozentsatz auf der Seite');
    // 947/948-Grenze auf der Seite = Code
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 947 }).eligible, true);
    assert.equal(kt({ annualNetMonthly: 0, monthlyRent: 948 }).eligible, false);
    // Beispiel = Code
    const r = kt({});
    const ex = textOf(sectionById(html, 'beispiel-wohnbeihilfe-kaernten'));
    for (const v of [r.amount, r.reasonableHousingCost, r.assessableHousingCost, r.hauptmietzins, r.betriebskosten, r.hauptmietzinsPerSqm, 600, 1500, 500, 11.66]) assert.ok(ex.includes(euro(v)), `Beispiel enthält ${euro(v)}`);
    // Kärnten steht nicht mehr in der Näherungstabelle, nicht in deren Quellenliste und nicht mehr mit dem alten Link
    const generic = sec.slice(sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(!/<td><strong>Kärnten<\/strong><\/td>/.test(generic), 'Kärnten noch in der Näherungstabelle');
    assert.ok(!/>Kärnten<\/a>/.test(generic), 'Kärnten noch in der Quellenliste der Näherung');
    assert.ok(!html.includes('SG-A14-WBH'), 'toter Link SG-A14-WBH noch auf der Seite');
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(data.laenderStatus.carinthia.wohnbeihilfe.label));
    assert.ok(!/Niederösterreich, Kärnten und im Burgenland/.test(lt));
    assert.match(textOf(sec.slice(0, sec.indexOf('<h3'))), /Kärnten und das Burgenland bildet der Rechner/);
});


test('Kärnten Wohnbeihilfe: fünf amtliche Rechenbeispiele der Informationsbroschüre BW18 / Flyer BW491 (Stand Juli 2026)', () => {
    // Mit getrennter Angabe von Hauptmietzins und Betriebs-/Heizkosten, so wie das Land rechnet.
    const e1 = kt({ householdSize: 3, numAdults: 1, numChildren: 2, childrenAges: [5, 8], apartmentSize: 79.02, annualNetMonthly: 1840.58, hauptmietzins: 409.22, betriebskosten: 159.74, monthlyRent: 568.96 });
    assert.equal(e1.eligibleArea, 70);                 // 79,02 m², höchstens 70 m², keine anteilige Kürzung
    assert.equal(e1.assessableHousingCost, 439.74);    // min(409,22, 280) + min(159,74, 175)
    assert.equal(e1.reasonableHousingCost, 145.09);
    assert.equal(e1.amount, 294.65);                   // Land 294,65

    const e2 = kt({ apartmentSize: 49.22, annualNetMonthly: 1255.77, hauptmietzins: 361.52, betriebskosten: 149.13, monthlyRent: 510.65 });
    assert.equal(e2.eligibleArea, 50);                 // fiktiv 50 m² (§ 6 Abs. 3)
    assert.equal(e2.assessableHousingCost, 325);
    assert.equal(e2.reasonableHousingCost, 70.91);     // 40 % × 22,77 = 9,108 → kaufmännisch 9,11
    assert.equal(e2.amount, 254.09);
    // Die Broschüre druckt 254,10 €, weil sie 9,108 als 9,10 ansetzt; in den Beispielen 4 und 5 rundet das Land kaufmännisch (48,605 → 48,61; 8,538 → 8,54).

    const e3 = kt({ householdSize: 5, numAdults: 2, numChildren: 3, familyStatus: 'married', childrenAges: [3, 7, 11], apartmentSize: 91.40, annualNetMonthly: 1864.26, hauptmietzins: 409.27, betriebskosten: 194.98, monthlyRent: 604.25 });
    assert.equal(e3.eligibleArea, 90);                 // 91,40 m², höchstens 90 m²
    assert.equal(e3.assessableHousingCost, 554.98);    // min(409,27, 360) + min(194,98, 225)
    assert.equal(e3.reasonableHousingCost, 74.3);
    assert.equal(e3.amount, 480.68);                   // Land 480,68

    const e4 = kt({ housingType: 'owned', householdSize: 4, numAdults: 2, numChildren: 2, familyStatus: 'married', childrenAges: [5, 10], apartmentSize: 125, annualNetMonthly: 1935.21, monthlyRent: 225.74 });
    assert.equal(e4.kind, 'betriebskostenunterstuetzung');
    assert.equal(e4.eligibleArea, 80);
    assert.equal(e4.assessableHousingCost, 200);       // min(225,74, 200)
    assert.equal(e4.reasonableHousingCost, 74);
    assert.equal(e4.amount, 126);                      // Land 126,00

    const e5 = kt({ housingType: 'owned', householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 81.82, annualNetMonthly: 1657.23, monthlyRent: 305.18 });
    assert.equal(e5.assessableHousingCost, 150);       // min(305,18, 150)
    assert.equal(e5.reasonableHousingCost, 98.01);
    assert.equal(e5.amount, 51.99);                    // Land 51,99

    // Pauschal-Näherung (so fragt das Formular: nur Bruttomiete): Beispiele 1 und 3 weichen ab, weil BK unter dem Höchstbetrag liegt; Beispiel 2 bleibt gleich (beide Teile über dem Höchstbetrag).
    const p1 = kt({ householdSize: 3, numAdults: 1, numChildren: 2, childrenAges: [5, 8], apartmentSize: 79.02, annualNetMonthly: 1840.58, monthlyRent: 409.22 + 159.74 });
    const p2 = kt({ apartmentSize: 49.22, annualNetMonthly: 1255.77, monthlyRent: 361.52 + 149.13 });
    const p3 = kt({ householdSize: 5, numAdults: 2, numChildren: 3, familyStatus: 'married', childrenAges: [3, 7, 11], apartmentSize: 91.40, annualNetMonthly: 1864.26, monthlyRent: 409.27 + 194.98 });
    assert.equal(p1.amount, 309.91);
    assert.ok(p1.pauschalmiete && p1.amount !== e1.amount);
    assert.equal(p2.amount, e2.amount);
    assert.equal(p3.amount, 500);
    assert.ok(p3.amount !== e3.amount);
});

test('Kärnten Wohnbeihilfe: förderrelevant je Bestandteil – Belegfälle zu niedrigen Mieten und Betriebskosten (F1)', () => {
    // 1 Person, 50 m², Bruttomiete 150 €, 1.500 €: förderrelevant = ganze Miete 150 < zumutbar 174,80 → 0 (alter Weg zahlte 150)
    const cheap = kt({ apartmentSize: 50, monthlyRent: 150, annualNetMonthly: 1500 });
    assert.equal(cheap.assessableHousingCost, 150);
    assert.equal(cheap.reasonableHousingCost, 174.8);
    assert.equal(cheap.eligible, false);
    assert.equal(cheap.amount, 0);
    // 2 Personen, 60 m², 360 €, 1.400 €: 360 − 128,60 = 231,40 (alter Weg 261,40)
    const mid = kt({ householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 60, monthlyRent: 360, annualNetMonthly: 1400 });
    assert.equal(mid.assessableHousingCost, 360);
    assert.equal(mid.reasonableHousingCost, 128.6);
    assert.equal(mid.amount, 231.4);
    // 1 Person, 45 m² (fiktiv 50), 280 €, 1.300 €: 280 − 88,60 = 191,40
    const small = kt({ apartmentSize: 45, monthlyRent: 280, annualNetMonthly: 1300 });
    assert.equal(small.eligibleArea, 50);
    assert.equal(small.assessableHousingCost, 280);
    assert.equal(small.reasonableHousingCost, 88.6);
    assert.equal(small.amount, 191.4);
    // BKU: 1 Person, 50 m², Betriebskosten 100 €, 1.300 €: min(100, 125) − 38,46 % × 88,60 = 65,92
    const bku = kt({ housingType: 'owned', apartmentSize: 50, monthlyRent: 100, annualNetMonthly: 1300 });
    assert.equal(bku.assessableHousingCost, 100);
    assert.equal(bku.reasonableHousingCost, 34.08);
    assert.equal(bku.amount, 65.92);
});

test('Vorarlberg H8: Teilzeit-Satz erscheint immer, wenn die Wochenstunden unbekannt sind (Gehaltsmodus); nur bekannte Stunden ab 30 oder lit.-h-Ausnahme lassen ihn weg', () => {
    const unknown = vb({ annualNetMonthly: 900, weeklyHours: undefined });
    assert.match(unknown.warning, /Bei Teilzeit gewährt das Land Wohnbeihilfe nur in Ausnahmefällen/);
    assert.match(vb({ annualNetMonthly: 900, weeklyHours: null }).warning, /Bei Teilzeit/);
    assert.match(vb({ annualNetMonthly: 900 }).warning, /Bei Teilzeit/);
    assert.match(vb({ annualNetMonthly: 900, weeklyHours: 20 }).warning, /Bei Teilzeit/);
    assert.doesNotMatch(vb({ annualNetMonthly: 900, weeklyHours: 30 }).warning, /Bei Teilzeit/);
    assert.doesNotMatch(vb({ annualNetMonthly: 900, weeklyHours: 40 }).warning, /Bei Teilzeit/);
    // Alleinerziehende mit Kind unter 6 (lit. h): nie
    assert.doesNotMatch(vb({ householdSize: 2, numChildren: 1, childrenAges: [4], annualNetMonthly: 900, weeklyHours: undefined, monthlyRent: 700, apartmentSize: 60 }).warning || '', /Bei Teilzeit/);
    // durchgereicht aus dem Rechner: ohne weeklyHours im Szenario (Gehaltsmodus) erscheint der Satz
    const sc = runScenario({ monthlyGross: 1500, familyStatus: 'single', monthlyRent: 700, apartmentSize: 60, housingType: 'rent', federalState: 'vorarlberg' });
    assert.match(sc.benefits.wohnbeihilfe.warning, /Bei Teilzeit/);
    const full = runScenario({ monthlyGross: 1500, weeklyHours: 40, familyStatus: 'single', monthlyRent: 700, apartmentSize: 60, housingType: 'rent', federalState: 'vorarlberg' });
    assert.doesNotMatch(full.benefits.wohnbeihilfe.warning, /Bei Teilzeit/);
});

test('form.js getFormData (H8): weeklyHours nur im Stundenmodus, im Gehaltsmodus undefined (das versteckte Stundenfeld ist nur ein Standardwert)', async () => {
    const { createRequire } = await import('node:module');
    const FormManager = createRequire(import.meta.url)('../js/form.js');
    const mk = (mode) => {
        const els = {
            grossIncome: { value: '2000' }, partnerIncome: { value: '0' }, hourlyWage: { value: '15' }, monthlyHours: { value: '87' },
            familyStatus: { value: 'single' }, housingType: { value: 'rent' }, housingCost: { value: '700' }, apartmentSize: { value: '60' },
            federalState: { value: 'vorarlberg' }, wiedereinsteiger: { checked: false }
        };
        globalThis.document = {
            querySelector: (sel) => sel.includes('incomeMode') ? { value: mode } : sel.includes('incomePeriod') ? { value: 'monthly' } : null,
            getElementById: (id) => els[id] || null
        };
        globalThis.ChildrenManager = { getChildrenAges: () => [], getChildren: () => [] };
        return FormManager.getFormData();
    };
    try {
        const salary = mk('salary');
        assert.equal(salary.weeklyHours, undefined);
        assert.equal(salary.monthlyGross, 2000);
        const hours = mk('hours');
        assert.equal(round2(hours.weeklyHours), round2(87 * 12 / 52));    // ≈ 20,08 Wochenstunden
        assert.equal(hours.monthlyHours, 87);
    } finally {
        delete globalThis.document;
        delete globalThis.ChildrenManager;
    }
});

// Burgenland: Bgld. WFG 2018 § 18 und Richtlinie für die Gewährung von Wohnbeihilfen (ab 1.1.2026); alle Werte von Hand aus dem Richtlinientext gerechnet
// (das Land veröffentlicht keinen Rechner und keine Rechenbeispiele)
const bgc = () => data.wohnbeihilfe.burgenland;
const bg = (o = {}) => B.calculateWohnbeihilfeBurgenland({
    householdSize: 1, numAdults: 1, numChildren: 0, childrenAges: [], familyStatus: 'single', housingType: 'rent',
    apartmentSize: 50, annualNetMonthly: 1500, monthlyRent: 600, hauptmietzins: 300, betriebskosten: 100, ...o
});

test('Burgenland Wohnbeihilfe: Status teilweise, Quellen, Stand und Werte aus Richtlinie 2026, Gesetz, Richtwert und Statistik Austria', () => {
    const st = data.laenderStatus.burgenland.wohnbeihilfe;
    assert.equal(st.status, 'teilweise');
    assert.match(st.label, /ungeprüft/);
    assert.match(st.label, /Wohnbeihilferichtlinie 2026/);
    assert.match(st.label, /keine Rechenbeispiele des Landes/);
    assert.equal(st.stand, '2026-12-07');
    const c = bgc();
    for (const k of ['_source', '_sourceRichtlinie', '_sourceGesetz', '_sourceRichtwert', '_sourceBetriebskosten']) {
        assert.match(c[k], OFFICIAL, `${k} amtlich`);
        assert.ok(st.sources.includes(c[k]), `${k} in laenderStatus`);
    }
    assert.match(c._sourceRichtlinie, /burgenland\.at\/fileadmin\/.*Richtlinie_fuer_die_Gewaehrung_von_Wohnbeihilfen\.pdf$/);
    assert.match(c._sourceGesetz, /Gesetzesnummer=20001187$/);
    assert.equal(c._stand, '2026-12-07');
    assert.equal(c._status, 'teilweise verifiziert 2026');
    assert.ok(c._uiLabel === st.label, 'UI-Label = laenderStatus-Label');
    assert.equal(c.richtwertPerSqm, 6.15);            // Statistik Austria, ab 1.4.2026 (vorher 6,09)
    assert.equal(c.betriebskostenPerSqm, 1.908);      // Mikrozensus 2025, Burgenland
    assert.equal(c.maxBenefitPerSqm, 5);
    assert.equal(c.maxBenefit, 250);
    assert.equal(c.minBenefit, 10);
    assert.deepEqual(c.area, { oneAdult: 50, moreAdults: 70, perChild: 10, max: 100 });
    assert.equal(c.zumutbar.starPct, 20);
    assert.equal(c.zumutbar.reductionPct, 30);
    assert.equal(c.zumutbar.extraPersonReduction, 73);
    for (const alt of ['incomeLimits', 'maxRatePerSqm', 'minHousingCostPercent']) assert.ok(!(alt in c), `alter Näherungsparameter ${alt} entfernt`);
    assert.match(c._note, /Richtlinie/);
    assert.match(c._note, /AUSLEGUNGEN/);
    assert.equal(data.sozialhilfeLaender.burgenland.wohnbeihilfe, 'excluded');
});

test('Burgenland Wohnbeihilfe: Anlage 1 – Stichproben aus der Richtlinie (Stufen ab, nicht dazwischen), Spaltenkopf und „–“ / „*“', () => {
    const z = bgc().zumutbar;
    assert.equal(z.rows.length, 29);
    assert.equal(z.rows[0][0], 1230);
    assert.equal(z.rows[28][0], 2238);
    z.rows.forEach((r, i) => { assert.equal(r.length, 7); if (i) assert.equal(r[0] - z.rows[i - 1][0], 36, `Stufe ${i}`); });
    const cell = (ab, persons) => z.rows.find(r => r[0] === ab)[persons];
    assert.equal(cell(1230, 1), 3);
    assert.equal(cell(1302, 2), 3);
    assert.equal(cell(1374, 3), 2);
    assert.equal(cell(1446, 4), 2);
    assert.equal(cell(1518, 5), 1);
    assert.equal(cell(1626, 6), 1);
    assert.equal(cell(1662, 1), 126);
    assert.equal(cell(1770, 1), 218);
    assert.equal(cell(1806, 1), '*');
    assert.equal(cell(1806, 2), 198);
    assert.equal(cell(1914, 3), 250);
    assert.equal(cell(1914, 4), 189);
    assert.equal(cell(2130, 6), 296);
    assert.equal(cell(2166, 6), '*');
    assert.equal(cell(2238, 6), '*');
    // Zumutbar je Stufe: erst ab der Schwelle, davor die Stufe darunter
    const zum = (income, persons = 1, adults = 1) => bg({ householdSize: persons, numAdults: adults, numChildren: persons - adults, childrenAges: Array(persons - adults).fill(5), annualNetMonthly: income }).reasonableHousingCost;
    assert.equal(zum(1229.99), 0);
    assert.equal(zum(1230), 3);
    assert.equal(zum(1265.99), 3);
    assert.equal(zum(1266), 4);
    assert.equal(zum(1769.99), 183);
    assert.equal(zum(1770), 218);
    assert.equal(zum(1805.99), 218);
    assert.equal(zum(1806), 361.2);      // 20 % von 1.806
    assert.equal(zum(2000), 400);        // 20 % von 2.000
    assert.equal(zum(1662, 2, 2), 90);   // 2 Personen
    assert.equal(zum(1626, 3, 2), 45);   // 3 Personen
    assert.equal(zum(1590, 4, 2), 16);   // 4 Personen
    assert.equal(zum(1700, 5, 3), 25);   // 5 Personen (3 Erwachsene, 2 Kinder), Stufe 1698
    assert.equal(zum(1700, 6, 3), 6.3);  // 6 Personen (3 Erwachsene, 3 Kinder ⇒ −30 %: 9 × 0,7 = 6,30)
});

test('Burgenland Wohnbeihilfe: Rechenbeispiele von Hand (anrechenbar − zumutbar, Deckel je m² und 250 €, Richtwert)', () => {
    // A: 1 Erwachsener, 50 m², Hauptmietzins 300, Einkommen 1.500 (Stufe 1482: 38): 300 − 38 = 262 → Deckel 250
    const a = bg();
    assert.equal(a.assessableHousingCost, 300);
    assert.equal(a.reasonableHousingCost, 38);
    assert.equal(a.benefitCap, 250);
    assert.equal(a.amount, 250);
    assert.equal(a.eligible, true);
    // B: Einkommen 1.800 (Stufe 1770: 218): 300 − 218 = 82
    assert.equal(bg({ annualNetMonthly: 1800 }).amount, 82);
    // C: Einkommen 1.806: 20 % = 361,20 > Hauptmietzins 300 → nichts
    const c = bg({ annualNetMonthly: 1806 });
    assert.equal(c.amount, 0);
    assert.equal(c.eligible, false);
    // D: 2 Erwachsene, 70 m², HMZ 400 (Richtwertgrenze 430,50), Einkommen 1.850 (Stufe 1842, 2 Pers.: 234): 400 − 234 = 166
    const d = bg({ householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 70, hauptmietzins: 400, annualNetMonthly: 1850 });
    assert.equal(d.eligibleArea, 70);
    assert.equal(d.richtwertCap, 430.5);
    assert.equal(d.amount, 166);
    // E: 2 Erwachsene, Einkommen 1.900 (Stufe 1878, 2 Pers.: *): 20 % = 380; 400 − 380 = 20
    assert.equal(bg({ householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 70, hauptmietzins: 400, annualNetMonthly: 1900 }).amount, 20);
    // F: 60 m², HMZ 500, Fläche 50 (1 Erwachsener): min(500/60, 6,15) × 50 = 307,50; Einkommen 1.700 (Stufe 1698: 153): 307,50 − 153 = 154,50
    const f = bg({ apartmentSize: 60, hauptmietzins: 500, annualNetMonthly: 1700 });
    assert.equal(f.richtwertCap, 307.5);
    assert.equal(f.assessableHousingCost, 307.5);
    assert.equal(f.eligibleArea, 50);
    assert.equal(f.amount, 154.5);
    // G: kleine Wohnung 40 m²: Fläche 40, Richtwertgrenze 246,00, Deckel 5 × 40 = 200; HMZ 250, Einkommen 1.400 (Stufe 1374: 14): 246 − 14 = 232 → 200
    const g = bg({ apartmentSize: 40, hauptmietzins: 250, annualNetMonthly: 1400 });
    assert.equal(g.eligibleArea, 40);
    assert.equal(g.richtwertCap, 246);
    assert.equal(g.benefitCap, 200);
    assert.equal(g.amount, 200);
    // H: große Wohnung 90 m², 1 Erwachsener: min(700/90, 6,15) × 50 = 307,50 − 153 = 154,50
    const h = bg({ apartmentSize: 90, hauptmietzins: 700, annualNetMonthly: 1700 });
    assert.equal(h.eligibleArea, 50);
    assert.equal(h.assessableHousingCost, 307.5);
    assert.equal(h.amount, 154.5);
});

test('Burgenland Wohnbeihilfe: große Wohnungen auf die anrechenbare Fläche begrenzt (F1, Reviewer-Belege)', () => {
    // 1 Erw., 78 m² (Ø Bgld), Bruttomiete 597 (Ø 7,654 €/m²), 1.700 € → 108,18
    const a = bg({ apartmentSize: 78, hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: 597, annualNetMonthly: 1700 });
    assert.equal(a.eligibleArea, 50);
    assert.equal(a.amount, 108.18);
    // 2 Erw., 90 m², HMZ 540, 1.900 € → 40,00
    const b = bg({ householdSize: 2, numAdults: 2, familyStatus: 'married', apartmentSize: 90, hauptmietzins: 540, annualNetMonthly: 1900 });
    assert.equal(b.eligibleArea, 70);
    assert.equal(b.assessableHousingCost, 420);
    assert.equal(b.reasonableHousingCost, 380);
    assert.equal(b.amount, 40);
    // 60 m² / HMZ 500 / 1.700 → 154,50 (gleich Test F)
    assert.equal(bg({ apartmentSize: 60, hauptmietzins: 500, annualNetMonthly: 1700 }).amount, 154.5);
    // weitere Belege des Reviewers
    const c = bg({ apartmentSize: 80, hauptmietzins: 480, annualNetMonthly: 1770 });
    assert.equal(c.assessableHousingCost, 300);
    assert.equal(c.reasonableHousingCost, 218);
    assert.equal(c.amount, 82);
    const d = bg({ householdSize: 2, numAdults: 1, numChildren: 1, childrenAges: [6], apartmentSize: 75, hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: 650, annualNetMonthly: 1750 });
    assert.equal(d.eligibleArea, 60);
    assert.equal(d.amount, 231.66);
    const e = bg({ apartmentSize: 100, hauptmietzins: 650, annualNetMonthly: 1806 });
    assert.equal(e.amount, 0);
    assert.equal(e.eligible, false);
    // Wohnung nicht größer als die anrechenbare Fläche: keine Kürzung (50 m², HMZ 300 bleibt 300)
    assert.equal(bg({ apartmentSize: 50, hauptmietzins: 300, annualNetMonthly: 1500 }).assessableHousingCost, 300);
    // ohne Wohnungsgröße: min(HMZ, Richtwert × anrechenbare Fläche)
    const none = bg({ apartmentSize: 0, hauptmietzins: 500, annualNetMonthly: 1700 });
    assert.equal(none.eligibleArea, 50);
    assert.equal(none.assessableHousingCost, 307.5);
    assert.equal(none.amount, 154.5);
});

test('Burgenland Wohnbeihilfe: Fläche 50 / 70 m² + 10 je Kind, höchstens tatsächlich und 100 m²; Alleinerziehende ohne Sonderfläche; volljährige Kinder zählen als Erwachsene', () => {
    const area = (o) => bg({ apartmentSize: 150, hauptmietzins: 100, annualNetMonthly: 1500, ...o }).eligibleArea;
    assert.equal(area({}), 50);
    assert.equal(area({ householdSize: 2, numChildren: 1, childrenAges: [4] }), 60);          // Alleinerziehende: 50 + 10
    assert.equal(area({ householdSize: 3, numChildren: 2, childrenAges: [4, 9] }), 70);
    assert.equal(area({ householdSize: 2, numAdults: 2, familyStatus: 'married' }), 70);
    assert.equal(area({ householdSize: 5, numAdults: 2, numChildren: 3, childrenAges: [1, 2, 3], familyStatus: 'married' }), 100);
    assert.equal(area({ householdSize: 8, numAdults: 2, numChildren: 6, childrenAges: [1, 2, 3, 4, 5, 6], familyStatus: 'married' }), 100); // Obergrenze
    assert.equal(area({ apartmentSize: 45 }), 45);                                              // höchstens tatsächliche Größe
    assert.equal(area({ householdSize: 2, numChildren: 1, childrenAges: [17] }), 60);          // 17 = Kind
    assert.equal(area({ householdSize: 2, numChildren: 1, childrenAges: [18] }), 70);          // 18 = zweiter Erwachsener
    assert.equal(area({ apartmentSize: 0 }), 50);                                               // ohne Größe: anrechenbare Fläche
    // Deckel 5 € je anrechenbarem m²: 30 m²-Wohnung, 1 Erwachsener: 150 €
    assert.equal(bg({ apartmentSize: 30, hauptmietzins: 300, annualNetMonthly: 1230 }).benefitCap, 150);
    assert.equal(bg({ apartmentSize: 30, hauptmietzins: 300, annualNetMonthly: 1230 }).amount, 150);
});

test('Burgenland Wohnbeihilfe: zumutbarer Aufwand sinkt um 30 % bei mindestens 3 Kindern, ab 7 Personen Bemessungsgrundlage −73 € je weiterer Person', () => {
    const fam = (kids, income, o = {}) => bg({ householdSize: 2 + kids, numAdults: 2, numChildren: kids, childrenAges: Array(kids).fill(7), familyStatus: 'married', apartmentSize: 100, hauptmietzins: 500, annualNetMonthly: income, ...o });
    // 3 Kinder, 5 Personen, Einkommen 2.000 (Stufe 1986, 5 Pers.: 200): 200 × 0,7 = 140; 500 − 140 = 360 → Deckel 250
    const a = fam(3, 2000);
    assert.equal(a.reducedBy30Percent, true);
    assert.equal(a.reasonableHousingCost, 140);
    assert.equal(a.amount, 250);
    // 3 Kinder, Einkommen 2.200 (Stufe 2166, 5 Pers.: *): 20 % = 440 × 0,7 = 308; 500 − 308 = 192
    const b = fam(3, 2200);
    assert.equal(b.reasonableHousingCost, 308);
    assert.equal(b.amount, 192);
    // 2 Kinder: keine Kürzung (4 Pers., Stufe 1986: 265)
    const c = fam(2, 2000);
    assert.equal(c.reducedBy30Percent, false);
    assert.equal(c.reasonableHousingCost, 265);
    // Kürzung auf Cent: 3 Kinder, 5 Personen, Stufe 1518: 1 → 0,70
    assert.equal(fam(3, 1520).reasonableHousingCost, 0.7);
    // 7 Personen (2 Erwachsene, 5 Kinder): Spalte 6 bei Bemessungsgrundlage − 73; 1.700 − 73 = 1.627 → Stufe 1626: 1; mit 30 % = 0,70
    const d = fam(5, 1700);
    assert.equal(d.persons, 7);
    assert.equal(d.reasonableHousingCost, 0.7);
    // 8 Personen: 1.700 − 146 = 1.554 → Stufe 1554, Spalte 6: 0 → nichts zumutbar
    assert.equal(fam(6, 1700).reasonableHousingCost, 0);
    // 7 Personen, hohe Bemessungsgrundlage: 2.300 − 73 = 2.227 → Stufe 2202 → „*“ = 20 % von 2.227 = 445,40, × 0,7 = 311,78
    assert.equal(fam(5, 2300).reasonableHousingCost, 311.78);
});

test('Burgenland Wohnbeihilfe: Beträge bis 10 € werden nicht gewährt, 10,01 € schon (§ 10 Abs. 3)', () => {
    // 1 Person, Stufe 1770: zumutbar 218 → Hauptmietzins 228 = genau 10 €
    const ten = bg({ annualNetMonthly: 1770, hauptmietzins: 228 });
    assert.equal(ten.amount, 0);
    assert.equal(ten.eligible, false);
    assert.match(ten.reason, /bis 10 €/);
    const over = bg({ annualNetMonthly: 1770, hauptmietzins: 228.01 });
    assert.equal(over.amount, 10.01);
    assert.equal(over.eligible, true);
    assert.equal(bg({ annualNetMonthly: 1770, hauptmietzins: 200 }).amount, 0);   // negativ → 0
    assert.equal(bg({ annualNetMonthly: 1770, hauptmietzins: 200 }).eligible, false);
    assert.ok(bg({ annualNetMonthly: 1770, hauptmietzins: 0 }).amount === 0);
});

test('Burgenland Wohnbeihilfe: Hauptmietzins aus der Bruttomiete (Betriebskosten 1,908 €/m², 10 % USt) – nur Mietwohnungen', () => {
    // 1 Erwachsener, 50 m², Bruttomiete 600: BK 95,40; 504,60 / 1,1 = 458,727… → 458,73; Richtwertgrenze 307,50; Einkommen 1.800 (218): 89,50
    const a = bg({ hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: 600, annualNetMonthly: 1800 });
    assert.equal(a.pauschalmiete, true);
    assert.equal(a.betriebskosten, 95.4);
    assert.equal(a.hauptmietzins, 458.73);
    assert.equal(a.assessableHousingCost, 307.5);
    assert.equal(a.amount, 89.5);
    // Bruttomiete 400: 304,60 / 1,1 = 276,909 → 276,91; unter der Richtwertgrenze: 276,91 − 218 = 58,91
    const b = bg({ hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: 400, annualNetMonthly: 1800 });
    assert.equal(b.hauptmietzins, 276.91);
    assert.equal(b.assessableHousingCost, 276.91);
    assert.equal(b.amount, 58.91);
    // Betriebskosten nie größer als die Miete
    const c = bg({ hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: 50, annualNetMonthly: 1800 });
    assert.equal(c.betriebskosten, 50);
    assert.equal(c.hauptmietzins, 0);
    assert.equal(c.amount, 0);
    // Grenze der Richtwertwirkung: ab Bruttomiete 434 € (50 m²) steigt die Beihilfe nicht mehr
    const at = (m) => bg({ hauptmietzins: undefined, betriebskosten: undefined, monthlyRent: m, annualNetMonthly: 1800 }).amount;
    assert.equal(at(433), 88.91);   // (433 − 95,40) / 1,1 = 306,909 → 306,91 − 218
    assert.equal(at(434), 89.5);    // 307,82 → Richtwertgrenze 307,50
    assert.equal(at(1000), 89.5);
    // Eigentum und Kredit: keine Wohnbeihilfe
    for (const ht of ['owned', 'loan']) {
        const o = bg({ housingType: ht });
        assert.equal(o.amount, 0);
        assert.equal(o.eligible, false);
        assert.match(o.reason, /Mieterinnen und Mieter/);
    }
});

test('Burgenland Wohnbeihilfe: Einkommen = Jahresnetto/12 nach Absetzbeträgen (Familienbonus und AVAB senken die geschuldete Steuer), ohne Einkünfte nichts', () => {
    const sc = runScenario({ monthlyGross: 2200, familyStatus: 'single', childrenAges: [5], monthlyRent: 600, apartmentSize: 60, housingType: 'rent', federalState: 'burgenland' });
    const w = sc.benefits.wohnbeihilfe;
    assert.equal(w.federalState, 'burgenland');
    assert.equal(w.persons, 2);
    assert.equal(w.eligibleArea, 60);
    assert.ok(w.income > 1500 && w.income < 2200, `Einkommen ${w.income}`);
    assert.ok(w.amount >= 0 && w.amount <= 250);
    assert.ok(w.reasonableHousingCost > 0);
    // ohne Einkünfte: keine Wohnbeihilfe (Richtlinie § 5 Abs. 3), nie negativ
    const none = bg({ annualNetMonthly: 0, monthlyNetIncome: 0 });
    assert.equal(none.amount, 0);
    assert.equal(none.eligible, false);
    assert.match(none.reason, /Einkünfte/);
    // Wohnbeihilfe nur neben fehlender Sozialunterstützung (Modus „excluded“): Ausschluss bleibt wirksam
    const low = runScenario({ monthlyGross: 0, familyStatus: 'single', monthlyRent: 600, housingType: 'rent', federalState: 'burgenland' });
    assert.equal(low.benefits.wohnbeihilfe.amount, 0);
});

test('berechnungen.html: Burgenland-Wohnbeihilfe mit Quellen, Stand, Tabelle aus dem Code, Auslegungen und ohne Näherungs-Label', () => {
    const html = readPage('berechnungen.html');
    const sec = sectionById(html, 'wohnbeihilfe');
    const i = sec.indexOf('<!-- Burgenland -->');
    const block = sec.slice(i, sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(i > 0 && block.length > 500, 'Burgenland-Abschnitt fehlt');
    const text = textOf(block);
    assert.ok(!/Näherung, ungeprüft/.test(text), 'Burgenland-Abschnitt trägt noch das Näherungs-Label');
    const c = bgc();
    for (const k of ['_source', '_sourceRichtlinie', '_sourceGesetz', '_sourceRichtwert', '_sourceBetriebskosten']) assert.ok(block.includes(c[k].replace(/&/g, '&amp;')), `Quelle ${k}`);
    assert.ok(text.includes('Stand 07.12.2026'));
    for (const re of [/Wohnbauförderungsgesetz 2018/, /Wohnbeihilferichtlinie 2026/, /rückwirkend ab 1\.1\.2026/, /löst die bisherige Richtlinie ab/, /ohne Betriebskosten/, /Richtwert von €6,15 je m²/,
        /Haushaltsgrenzen, nicht je Person/, /Alleinerziehende haben keine Sonderfläche/, /min\(Hauptmietzins je m², Richtwert\) × anrechenbare Fläche/, /gesetzmäßigen Nutzfläche/, /Förderbetrachtungsbestandteile/,
        /Beträge bis €10 im Monat werden nicht gewährt/, /€10,01 schon/,
        /weder einen Wohnbeihilfe-Rechner noch amtliche Rechenbeispiele/, /€1,908 je m²/, /10 % Umsatzsteuer/, /Kleinunternehmer/, /ab einer Bruttomiete von €434/, /ausfinanzierten Wohnungen/, /Genossenschaftswohnungen/, /Transparenzdatenbank/,
        /Staatsbürgerschaft/, /Behinderung/, /Mietvertragsdauer/, /Sozialunterstützung/, /73 je weiterer Person/, /Sozialhilfe/, /überholt/,
        /€1\.805,99/, /€361,20/, /Familienbeihilfe bezogen wird/, /31\.3\.2026 noch €6,09/, /Höchstens anrechenbarer Aufwand/]) assert.match(text, re);
    assert.ok(!/nicht anteilig gekürzt/.test(text), 'alte Aussage „nicht anteilig gekürzt“ steht noch im Burgenland-Abschnitt');
    // Tabelle Anlage 1 = Code: jede Zeile
    const cellTxt = (v) => v === '*' ? '20 %' : v === 0 ? '–' : euro(v).replace(/,00$/, '').replace('€', '€');
    const eu0 = (v) => '€' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    bgc().zumutbar.rows.forEach((r, idx) => {
        const first = (idx === 0 || idx === 28 ? 'ab ' : '') + eu0(r[0]);
        const cells = r.slice(1).map(v => v === '*' ? '20 %' : v === 0 ? '–' : eu0(v)).join(' ');
        assert.ok(text.includes(`${first} ${cells}`), `Tabellenzeile ${idx}: ${first} ${cells}`);
    });
    // Beispiel = Code
    const ex = bg({ annualNetMonthly: 1700, monthlyRent: 450, hauptmietzins: undefined, betriebskosten: undefined });
    const exText = textOf(sectionById(html, 'beispiel-wohnbeihilfe-burgenland'));
    for (const v of [ex.amount, ex.reasonableHousingCost, ex.assessableHousingCost, ex.hauptmietzins, ex.betriebskosten, ex.richtwertCap, ex.benefitCap, 450, 1700]) assert.ok(exText.includes(euro(v)), `Beispiel enthält ${euro(v)}`);
    assert.equal(ex.amount, 154.5);
    assert.equal(ex.reasonableHousingCost, 153);
    assert.equal(ex.assessableHousingCost, 307.5);
    assert.equal(ex.hauptmietzins, 322.36);
    // Burgenland steht nicht mehr in der Näherungstabelle, nicht in deren Quellenliste
    const generic = sec.slice(sec.indexOf('<!-- Andere Bundesländer -->'));
    assert.ok(!/<td><strong>Burgenland<\/strong><\/td>/.test(generic), 'Burgenland noch in der Näherungstabelle');
    assert.ok(!/>Burgenland<\/a>/.test(generic), 'Burgenland noch in der Quellenliste der Näherung');
    const lt = textOf(sectionById(html, 'laender'));
    assert.ok(lt.includes(data.laenderStatus.burgenland.wohnbeihilfe.label));
    assert.ok(!/Niederösterreich und im Burgenland/.test(lt));
    assert.match(textOf(sec.slice(0, sec.indexOf('<h3'))), /Kärnten und das Burgenland bildet der Rechner/);
    // #laender: Burgenland-Zeile mit aktuellem Stand
    const row = html.match(/<tr id="land-burgenland"[^>]*>[\s\S]*?<\/tr>/)[0];
    assert.ok(textOf(row).includes('07.12.2026'));
});

test('berechnungen.html: Kärnten Auslegung (1) nennt den ungerundeten Wert (H7: „= €9,108, kaufmännisch €9,11“)', () => {
    const t = textOf(readPage('berechnungen.html'));
    assert.match(t, /= €9,108, kaufmännisch €9,11 ergibt/);
    assert.ok(!/= €9,11 kaufmännisch €9,11/.test(t));
});
