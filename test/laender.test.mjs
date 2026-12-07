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
    assert.match(noe.text, /Wohnbeihilfe Näherung, ungeprüft/);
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
    const ooeBlock = sec.slice(i, sec.indexOf('<!-- Andere Bundesländer -->'));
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
