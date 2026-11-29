// Pages: worked examples match the code, no stale "2025" labels, launch basics, internal links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TaxCalculator as T, BenefitsCalculator as B, euro, round2, readPage, textOf, sectionById, ROOT } from './helpers.mjs';
import { htmlPages, extractRefs, isExternal, checkInternal } from '../scripts/lib/html-refs.mjs';

const has = (text, needle, msg) => assert.ok(text.includes(needle), `${msg}: "${needle}" fehlt`);

test('berechnungen.html: Lohnsteuer-Beispiel (2.500 €, Wien) = Code', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-lohnsteuer'));
    const r = T.calculateMonthlyNet(2500, { federalState: 'vienna' });
    const sv = round2(r.socialSecurity.total);
    const tax = round2(r.monthlyTaxLaufend);
    has(block, euro(sv), 'SV');
    has(block, euro(r.taxableRegular), 'Bemessungsgrundlage');
    has(block, euro(r.tariffTax), 'Tarifsteuer');
    has(block, euro(r.annualTaxLaufend), 'LSt nach VAB');
    has(block, euro(tax), 'LSt/Monat');
    has(block, euro(round2(2500 - sv - tax)), 'Netto laufend');
    has(block, euro(r.sonderzahlungenTax), 'SZ-Steuer');
});

test('berechnungen.html: Familienbeihilfe-Beispiel = Code', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-familienbeihilfe'));
    has(block, euro(B.calculateFamilienbeihilfe([5, 8]).total), 'FB gesamt');
});

test('berechnungen.html: Sozialhilfe-Beispiel = Code (FB nicht angerechnet)', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-sozialhilfe'));
    const sh = B.calculateSozialhilfe({ householdSize: 3, numChildren: 2, monthlyNetIncome: 800, monthlyRent: 800 });
    has(block, euro(sh.maxEntitlement), 'Mindeststandards');
    has(block, euro(sh.housingBase), 'Grundbeträge');
    has(block, euro(sh.mietbeihilfe), 'Mietbeihilfe');
    has(block, euro(sh.mietbeihilfeObergrenze), 'Obergrenze');
    has(block, euro(sh.amount), 'Sozialhilfe');
    has(block, euro(B.calculateFamilienbeihilfe([5, 8]).total), 'FB zusätzlich');
    assert.ok(!/\+\s*€455/.test(block), 'Familienbeihilfe darf nicht zum Einkommen addiert werden');
});

test('berechnungen.html: Wohnbeihilfe-Beispiel OÖ = Code', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-wohnbeihilfe'));
    const r = B.calculateWohnbeihilfeGeneric({ householdSize: 1, numChildren: 0, monthlyNetIncome: 1000, monthlyRent: 500, apartmentSize: 45 }, 'upperAustria');
    assert.equal(r.amount, 0);
    has(block, 'Kein Anspruch', 'Ergebnis');
    has(block, euro(45 * B.getWohnbeihilfeConfig('upperAustria').maxRatePerSqm), 'förderbare Miete');
});

test('berechnungen.html: Tabellenwerte = Daten/Code', () => {
    const text = textOf(readPage('berechnungen.html'));
    for (const b of T.TAX_BRACKETS.slice(1, 6)) has(text, euro(b.min, 0), 'Tarifgrenze');
    has(text, '€6.930', 'HBG');
    has(text, '€551,10', 'Geringfügigkeit');
    for (const v of ['2.225', '2.427', '2.630']) has(text, `€${v}`, 'ALV-Staffel');
    has(text, euro(B.SOZIALHILFE.single), 'Mindeststandard');
    has(text, euro(B.SOZIALHILFE.childSupplement), 'Kinder-Mindeststandard');
    const cc = B.CHILDCARE_COSTS;
    has(text, euro(cc.vienna.meals), 'Wien Essen');
    assert.ok(!text.includes('6.450'), 'veraltete HBG 6.450');
});

test('armutsfalle.html: Beispiel und Rechtsgrundlage', () => {
    const text = textOf(readPage('armutsfalle.html'));
    const net = T.calculateMonthlyNet(1000).netLaufend;
    const sh = B.calculateSozialhilfe({ householdSize: 1, numChildren: 0, monthlyNetIncome: net, monthlyRent: 0 }).amount;
    has(text, euro(net), 'Netto bei 1.000 € brutto');
    has(text, euro(sh), 'Sozialhilfe');
    has(text, '§ 7 Abs. 6', 'Wiedereinsteiger-Freibetrag');
    assert.ok(!/Nettoeinkommen\s*-\s*Familienbeihilfe/.test(text), 'FB darf nicht abgezogen werden');
});

// "2025" darf in sichtbarem Text nur in bewusst historischem Kontext stehen
const ALLOWED_2025 = [
    /2025, 2026 und 2027/,                    // Familienbeihilfe eingefroren
    /Rechenstand 2025, für 2026 nicht verifiziert/,
    /Nr\. 72\/2025/                           // LGBl.-Zitat
];

test('Kein veraltetes "2025"-Label in nutzersichtbarem HTML', () => {
    for (const page of htmlPages()) {
        const text = textOf(readPage(page));
        for (const m of text.matchAll(/2025/g)) {
            const ctx = text.slice(Math.max(0, m.index - 60), m.index + 60);
            assert.ok(ALLOWED_2025.some(re => re.test(ctx)), `${page}: "…${ctx}…"`);
        }
    }
});

test('Grundausstattung jeder Seite', () => {
    for (const page of htmlPages()) {
        const html = readPage(page);
        assert.match(html, /<html lang="de">/, `${page}: lang`);
        assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1.0">/, `${page}: viewport`);
        assert.match(html, /<meta name="description"\s+content="[^"]{20,}">/, `${page}: description`);
        assert.match(html, /<title>[^<]+<\/title>/, `${page}: title`);
        assert.match(html, /favicon\.svg/, `${page}: favicon`);
        if (page !== '404.html') assert.match(html, /<link rel="canonical" href="https:\/\/was-bleibt\.at\//, `${page}: canonical`);
        assert.match(html, /impressum\.html/, `${page}: Link Impressum`);
        assert.match(html, /datenschutz\.html/, `${page}: Link Datenschutz`);
    }
});

test('Keine Drittanbieter-Skripte/Styles/Fonts', () => {
    for (const page of htmlPages()) {
        for (const ref of extractRefs(readPage(page))) {
            if (ref.tag === 'a' || ref.tag === 'meta') continue; // normale Links und OG-URLs
            if (ref.tag === 'link' && /canonical/.test(ref.value) === false && ref.value.startsWith('https://was-bleibt.at/')) continue;
            assert.ok(!isExternal(ref.value), `${page}: externe Ressource ${ref.tag} ${ref.value}`);
        }
    }
});

test('Impressum/Datenschutz: Platzhalter klar markiert, keine erfundenen Personendaten', () => {
    for (const page of ['impressum.html', 'datenschutz.html']) {
        const text = textOf(readPage(page));
        has(text, 'noch nicht vollständig', page);
        has(text, '[[BITTE ERGÄNZEN', page);
        assert.ok(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(text), `${page}: enthält eine E-Mail-Adresse`);
    }
    assert.ok(!/Andreas/.test(readPage('index.html')), 'index.html: Personenname im Footer');
});

test('og-image.png existiert und ist 1200×630', () => {
    const buf = readFileSync(join(ROOT, 'og-image.png'));
    assert.equal(buf.toString('ascii', 1, 4), 'PNG');
    assert.equal(buf.readUInt32BE(16), 1200);
    assert.equal(buf.readUInt32BE(20), 630);
});

test('sitemap.xml listet alle öffentlichen Seiten', () => {
    const xml = readPage('sitemap.xml');
    for (const p of ['', 'berechnungen.html', 'armutsfalle.html', 'impressum.html', 'datenschutz.html']) {
        has(xml, `<loc>https://was-bleibt.at/${p}</loc>`, 'sitemap');
    }
    has(readPage('robots.txt'), 'Sitemap: https://was-bleibt.at/sitemap.xml', 'robots');
});

test('Alle internen href/src zeigen auf existierende Dateien/Anker', () => {
    const { problems, checked } = checkInternal();
    assert.ok(checked.length > 50);
    assert.deepEqual(problems, []);
});
