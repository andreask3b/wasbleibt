// Vergleich mit dem AK-Brutto-Netto-Rechner (Stand Jänner 2026), abgefragt am 2026-11-29.
// Toleranz (dokumentiert in docs/AK-Vergleich-2026.md):
//   laufender Bezug: ±0,02 € je Position (SV, Lohnsteuer, Netto) — Rundung der AK je Zeile
//   Jahreswerte:     ±0,10 € (Rundungsdifferenzen über 14 Bezüge)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TaxCalculator as T, ROOT } from './helpers.mjs';

const fixture = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/ak-brutto-netto-2026.json'), 'utf8'));
const TOL_MONTH = 0.02;
const TOL_YEAR = 0.10;

const near = (actual, expected, tol, msg) =>
    assert.ok(Math.abs(actual - expected) <= tol, `${msg}: App ${actual.toFixed(2)} vs AK ${expected.toFixed(2)}`);

test('Fixture stammt aus dem AK-Rechner 2026', () => {
    assert.match(fixture._stand, /2026/);
    assert.ok(fixture.cases.length >= 10);
});

for (const c of fixture.cases) {
    const label = `${c.brutto} € ${c.federalState}${c.alleinerzieher ? ' AEAB+FB+' : ''}`;
    test(`AK 2026: ${label}`, () => {
        let credits = 0;
        if (c.alleinerzieher) {
            const kids = c.kinderUnter18;
            credits += kids >= 2 ? 828 + (kids - 2) * 273 : 612;
            if (c.familienbonusVoll) credits += kids * 2000;
        }
        const r = T.calculateMonthlyNet(c.brutto, { federalState: c.federalState, taxCredits: credits });
        near(r.socialSecurity.total, c.sv.laufend, TOL_MONTH, 'SV laufend');
        near(r.monthlyTaxLaufend, c.lohnsteuer.laufend, TOL_MONTH, 'LSt laufend');
        near(r.netLaufend, c.netto.laufend, TOL_MONTH, 'Netto laufend');
        near(r.annualSocialSecurity, c.sv.jahr, TOL_YEAR, 'SV Jahr');
        near(r.annualTax, c.lohnsteuer.jahr, TOL_YEAR, 'LSt Jahr');
        near(r.annualNet, c.netto.jahr, TOL_YEAR, 'Netto Jahr');
    });
}
