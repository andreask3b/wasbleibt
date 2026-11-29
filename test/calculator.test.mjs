// Lohnsteuer / Sozialversicherung 2026 — official values (sources in js/calculator.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TaxCalculator as T, round2 } from './helpers.mjs';

test('Tarifstufen 2026 (BMF / § 33 Abs. 1 EStG)', () => {
    assert.deepEqual(T.TAX_BRACKETS.map(b => [b.min, b.rate]), [
        [0, 0], [13539, 0.20], [21992, 0.30], [36458, 0.40], [70365, 0.48], [104859, 0.50], [1000000, 0.55]
    ]);
});

test('Tarifsteuer an den Stufengrenzen', () => {
    const cases = [
        [13539, 0],
        [13540, 0.20],
        [21992, 1690.60],
        [36458, 1690.60 + 4339.80],
        [70365, 6030.40 + 13562.80],
        [104859, 19593.20 + 16557.12],
        [1000000, 36150.32 + 447570.50],
        [1100000, 483720.82 + 55000]
    ];
    for (const [income, tax] of cases) {
        assert.equal(round2(T.calculateIncomeTax(income)), round2(tax), `Tarif bei ${income}`);
    }
});

test('Absetzbeträge und § 67 EStG 2026', () => {
    assert.equal(T.TAX_CREDITS.verkehrsabsetzbetrag, 496);
    assert.equal(T.TAX_CREDITS.werbungskostenpauschale, 132);
    assert.equal(T.TAX_CREDITS.sonderzahlungenFreibetrag, 620);
    assert.equal(T.TAX_CREDITS.sonderzahlungenFreigrenze, 2615);
});

test('SV-Sätze 2026 und Höchstbeitragsgrundlage 6.930 €', () => {
    const ss = T.SOCIAL_SECURITY;
    assert.equal(ss.maxMonthlyBase, 6930);
    assert.equal(round2((ss.health + ss.pension + ss.unemployment + T.getUmlagenRate('vienna')) * 100), 18.32);
    assert.equal(round2((ss.health + ss.pension + ss.unemployment + T.getUmlagenRate('lowerAustria')) * 100), 18.07);
    // capped above the HBG
    const atCap = T.calculateSocialSecurity(6930).total;
    assert.equal(round2(atCap), round2(6930 * 0.1832));
    assert.equal(T.calculateSocialSecurity(10000).total, atCap);
    assert.equal(T.calculateSocialSecurity(20000).total, atCap);
});

test('ALV-Staffel 2026: 2.225 / 2.427 / 2.630 € (ÖGK, § 2a AMPFG)', () => {
    const cases = [[2000, 0], [2225, 0], [2225.01, 0.01], [2427, 0.01], [2427.01, 0.02], [2630, 0.02], [2630.01, 0.0295], [5000, 0.0295]];
    for (const [gross, rate] of cases) assert.equal(T.getALVRate(gross), rate, `ALV bei ${gross}`);
    // the rate depends on the actual gross, not on the capped base
    assert.equal(T.calculateSocialSecurity(9000).unemployment, 6930 * 0.0295);
});

test('Geringfügigkeitsgrenze 551,10 € (einschließlich)', () => {
    assert.equal(T.MARGINAL_INCOME_THRESHOLD, 551.10);
    assert.equal(T.calculateSocialSecurity(551.10).total, 0);
    assert.ok(T.calculateSocialSecurity(551.11).total > 0);
    const r = T.calculateMonthlyNet(551.10);
    assert.equal(r.netLaufend, 551.10);
    assert.equal(r.annualTax, 0);
});

test('Sonderzahlungen: Freigrenze 2.615 € (Jahressechstel = 2 Monatsbezüge)', () => {
    assert.equal(T.calculateMonthlyNet(1307.50).sonderzahlungenTax, 0);
    assert.ok(T.calculateMonthlyNet(1307.51).sonderzahlungenTax > 0);
    // 1.500 €: (2 × (1.500 − 211,80) − 620) × 6 % = 117,38 (AK)
    assert.equal(round2(T.calculateMonthlyNet(1500).sonderzahlungenTax), 117.38);
});

test('Verkehrsabsetzbetrag wirkt nur auf die laufende Steuer', () => {
    const r = T.calculateMonthlyNet(1500);
    assert.equal(r.monthlyTaxLaufend, 0);
    assert.equal(round2(r.annualTax), 117.38); // nur die SZ-Steuer bleibt
});

test('Zusätzliche Absetzbeträge (z. B. Familienbonus) mindern nur die laufende Steuer', () => {
    const base = T.calculateMonthlyNet(3000);
    const withCredit = T.calculateMonthlyNet(3000, { taxCredits: 1200 });
    assert.equal(round2(base.annualTaxLaufend - withCredit.annualTaxLaufend), 1200);
    assert.equal(withCredit.sonderzahlungenTax, base.sonderzahlungenTax);
});

test('Jahreswerte sind konsistent', () => {
    for (const g of [0, 800, 1500, 2700, 4000, 7500]) {
        const r = T.calculateMonthlyNet(g);
        assert.equal(round2(r.annualNet), round2(r.annualGross - r.annualSocialSecurity - r.annualTax));
        assert.ok(r.netLaufend <= g);
    }
});
