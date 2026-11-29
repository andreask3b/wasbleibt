// Familienleistungen, Absetzbeträge und Mindestsicherung 2026 (Quellen in benefits-data.json)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BenefitsCalculator as B, round2, runScenario } from './helpers.mjs';

test('Familienbeihilfe 2026 je Altersstufe (BKA, für 2025–2027 eingefroren)', () => {
    assert.equal(B.getFamilienbeihilfeByAge(0), 138.40);
    assert.equal(B.getFamilienbeihilfeByAge(2), 138.40);
    assert.equal(B.getFamilienbeihilfeByAge(3), 148.00);
    assert.equal(B.getFamilienbeihilfeByAge(9), 148.00);
    assert.equal(B.getFamilienbeihilfeByAge(10), 171.80);
    assert.equal(B.getFamilienbeihilfeByAge(18), 171.80);
    assert.equal(B.getFamilienbeihilfeByAge(19), 200.40);
});

test('Kinderabsetzbetrag 70,90 € und Geschwisterstaffel', () => {
    assert.equal(B.KINDERABSETZBETRAG, 70.90);
    const expected = { 2: 8.60, 3: 21.10, 4: 32.10, 5: 38.90, 6: 43.40, 7: 63.10 };
    for (const [n, perChild] of Object.entries(expected)) {
        const r = B.calculateFamilienbeihilfe(Array(Number(n)).fill(5));
        assert.equal(round2(r.siblingBonus), round2(perChild * n), `${n} Kinder`);
        assert.equal(round2(r.kinderabsetzbetrag), round2(70.90 * n));
    }
    assert.equal(round2(B.calculateFamilienbeihilfe(Array(9).fill(5)).siblingBonus), round2(63.10 * 9));
    assert.equal(B.calculateFamilienbeihilfe([5]).siblingBonus, 0);
    assert.equal(round2(B.calculateFamilienbeihilfe([5, 8]).total), 455.00);
    assert.equal(round2(B.calculateFamilienbeihilfe([1, 5, 12]).total), 734.20);
});

test('Familienbonus Plus 2.000 / 700 €, begrenzt durch die Steuer', () => {
    assert.equal(B.calculateFamilienbonusPlus([4, 19], 10000).maxBonus, 2700);
    assert.equal(B.calculateFamilienbonusPlus([4, 19], 10000).usedBonus, 2700);
    assert.equal(B.calculateFamilienbonusPlus([4, 7], 1500).usedBonus, 1500);
    assert.equal(B.calculateFamilienbonusPlus([4], 0).usedBonus, 0);
});

test('Kindermehrbetrag § 33 Abs. 7 EStG: 700 € je Kind minus Tarifsteuer, nur mit AVAB/AEAB', () => {
    assert.equal(B.calculateFamilienbonusPlus([4, 7], 0, { tariffTax: 0, eligible: true }).kindermehrbetrag, 1400);
    assert.equal(B.calculateFamilienbonusPlus([4], 0, { tariffTax: 500, eligible: true }).kindermehrbetrag, 200);
    assert.equal(B.calculateFamilienbonusPlus([4], 0, { tariffTax: 900, eligible: true }).kindermehrbetrag, 0);
    assert.equal(B.calculateFamilienbonusPlus([4, 7], 0, { tariffTax: 0, eligible: false }).kindermehrbetrag, 0);
});

test('Kein Kindermehrbetrag ohne Erwerbseinkommen', () => {
    const { benefits } = runScenario({ monthlyGross: 0, familyStatus: 'singleParent', childrenAges: [4, 7], monthlyRent: 0, federalState: 'vienna' });
    assert.equal(benefits.familienbonus.kindermehrbetrag, 0);
});

test('AVAB/AEAB 2026: 612 / 828 / +273 €, Partnergrenze 7.411 €', () => {
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('singleParent', 1).annualCredit, 612);
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('singleParent', 2).annualCredit, 828);
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('singleParent', 4).annualCredit, 828 + 2 * 273);
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('married', 1, 7411).annualCredit, 612);
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('married', 1, 7412).annualCredit, 0);
    assert.equal(B.calculateAlleinverdienerAbsetzbetrag('single', 0).annualCredit, 0);
});

test('Mindestsicherung Wien 2026 (WMG-VO 2026): Mindeststandards', () => {
    const sh = B.SOZIALHILFE;
    assert.equal(sh.single, 1229.89);
    assert.equal(sh.couple, round2(2 * 860.92));
    assert.equal(sh.childSupplement, 332.07);
    // ohne Einkommen und ohne Miete = Summe der Mindeststandards
    assert.equal(B.calculateSozialhilfe({ householdSize: 1, numChildren: 0, monthlyNetIncome: 0, monthlyRent: 0 }).amount, 1229.89);
    assert.equal(B.calculateSozialhilfe({ householdSize: 4, numChildren: 2, monthlyNetIncome: 0, monthlyRent: 0 }).amount, round2(1721.84 + 2 * 332.07));
});

test('Mietbeihilfe § 9 Abs. 3 WMG: Obergrenze inkl. Grundbetrag', () => {
    // Single, hohe Miete: 667,78 − 307,47 = 360,31
    assert.equal(round2(B.calculateSozialhilfe({ householdSize: 1, numChildren: 0, monthlyNetIncome: 0, monthlyRent: 1000 }).mietbeihilfe), 360.31);
    // Miete unter dem Grundbetrag: keine Mietbeihilfe
    assert.equal(B.calculateSozialhilfe({ householdSize: 1, numChildren: 0, monthlyNetIncome: 0, monthlyRent: 250 }).mietbeihilfe, 0);
    // Paar + 1 Kind, hohe Miete: 986,01 − (2 × 215,23 + 83,02) = 472,53
    assert.equal(round2(B.calculateSozialhilfe({ householdSize: 3, numChildren: 1, monthlyNetIncome: 0, monthlyRent: 2000 }).mietbeihilfe), 472.53);
});

test('Familienbeihilfe/KAB werden in der Sozialhilfe NICHT angerechnet (§ 10 Abs. 6 WMG, § 7 Abs. 4 SH-GG)', () => {
    const params = { householdSize: 3, numChildren: 2, monthlyNetIncome: 800, monthlyRent: 800 };
    const without = B.calculateSozialhilfe(params).amount;
    const withFb = B.calculateSozialhilfe({ ...params, familyBenefits: 455 }).amount;
    assert.equal(withFb, without);
    // Full chain: Sozialhilfe = Bedarf − Erwerbsnetto, unabhängig von der Familienbeihilfe
    const { tax, benefits } = runScenario({ monthlyGross: 1000, familyStatus: 'singleParent', childrenAges: [4, 7], monthlyRent: 800, federalState: 'vienna' });
    const sh = benefits.sozialhilfe;
    assert.ok(benefits.familienbeihilfe.total > 0);
    assert.equal(sh.amount, round2(sh.withHousing - tax.netLaufend));
});

test('Wiedereinsteiger-Freibetrag 35 % (§ 7 Abs. 6 SH-GG)', () => {
    const base = { householdSize: 1, numChildren: 0, monthlyNetIncome: 1000, monthlyRent: 0 };
    const a = B.calculateSozialhilfe(base).amount;
    const b = B.calculateSozialhilfe({ ...base, wiedereinsteiger: true }).amount;
    assert.equal(round2(b - a), 350);
});

test('Wien: Wohnbeihilfe nur ab Mindesteinkommen und nicht zusätzlich zur Mindestsicherung', () => {
    const low = runScenario({ monthlyGross: 1000, familyStatus: 'single', monthlyRent: 700, apartmentSize: 50, federalState: 'vienna' });
    assert.equal(low.benefits.wohnbeihilfe.amount, 0);
    for (const g of [0, 500, 1000, 1500, 1800, 2000, 2500]) {
        const { benefits } = runScenario({ monthlyGross: g, familyStatus: 'singleParent', childrenAges: [4, 8], monthlyRent: 850, apartmentSize: 70, federalState: 'vienna' });
        assert.ok(!(benefits.wohnbeihilfe.amount > 0 && benefits.sozialhilfe.amount > 0), `beide > 0 bei ${g}`);
    }
});

test('Presets lassen sich durchrechnen (keine NaN)', async () => {
    const { ScenarioPresets } = await import('./helpers.mjs');
    for (const p of ScenarioPresets.definitions) {
        const v = p.values;
        const gross = v.hourlyWage * v.weeklyHours * 52 / 14;
        const { benefits } = runScenario({ ...v, monthlyGross: gross, childrenAges: v.children.map(c => c.age), children: v.children });
        for (const k of ['disposableIncome', 'totalHouseholdIncome', 'totalMonthlyBenefits']) {
            assert.ok(Number.isFinite(benefits[k]), `${p.id}.${k}`);
        }
    }
});
