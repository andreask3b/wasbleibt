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

test('berechnungen.html: Wohnbeihilfe-Näherungsbeispiel (NÖ) = Code', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-wohnbeihilfe'));
    const r = B.calculateWohnbeihilfeGeneric({ householdSize: 1, numChildren: 0, monthlyNetIncome: 1000, monthlyRent: 500, apartmentSize: 45 }, 'lowerAustria');
    assert.equal(r.amount, 0);
    has(block, 'Kein Anspruch', 'Ergebnis');
    has(block, euro(45 * B.getWohnbeihilfeConfig('lowerAustria').maxRatePerSqm), 'förderbare Miete');
});

test('berechnungen.html: Wohnbeihilfe-Beispiel OÖ = Code', () => {
    const block = textOf(sectionById(readPage('berechnungen.html'), 'beispiel-wohnbeihilfe-ooe'));
    const r = B.calculateWohnbeihilfeOOE({ householdSize: 4, monthlyNetIncome: 3355, monthlyRent: 705.10, apartmentSize: 89, housingType: 'rent' });
    assert.equal(r.amount, 229.5);
    has(block, euro(r.amount), 'Wohnbeihilfe');
    has(block, euro(r.weightedIncome), 'gewichtetes Einkommen');
    has(block, euro(r.reasonableHousingCost), 'zumutbarer Aufwand');
    has(block, euro(r.assessableHousingCost), 'anrechenbarer Aufwand');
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
    /Nr\. 72\/2025/,                          // LGBl.-Zitat
    /S\.WF[GV] 2025/,                         // Kurztitel Salzburger Wohnbauförderungsgesetz/-verordnung 2025
    /Ausgabe 1\.1\.2025/,                      // Tiroler Richtlinie Mietzins- und Annuitätenbeihilfe
    /Wohnbeihilfeverordnung 2026 \(LGBl\. Nr\. 72\/2025\)/, // Kärntner Wohnbeihilfeverordnung 2026, kundgemacht 2025
    /Mikrozensus 2025/                        // Statistik Austria, Mikrozensus Wohnen 2025 (Betriebskosten je m², Burgenland)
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

test('Impressum/Datenschutz: ausgefüllt, ohne Platzhalter, ohne Adresse oder Telefon', () => {
    for (const page of htmlPages()) {
        const html = readPage(page);
        assert.ok(!html.includes('[[BITTE ERGÄNZEN'), `${page}: Platzhalter`);
        assert.ok(!html.includes('noch nicht vollständig'), `${page}: Hinweis unvollständig`);
    }

    const impressum = textOf(readPage('impressum.html'));
    has(impressum, 'Andreas Keber', 'Impressum: Name');
    has(impressum, 'Graz', 'Impressum: Wohnort');
    has(impressum, 'andreask3b@gmail.com', 'Impressum: E-Mail');
    has(impressum, '§ 25 MedienG', 'Impressum: Offenlegung');

    const datenschutz = textOf(readPage('datenschutz.html'));
    has(datenschutz, 'Andreas Keber', 'Datenschutz: Name');
    has(datenschutz, 'Graz', 'Datenschutz: Ort');
    has(datenschutz, 'andreask3b@gmail.com', 'Datenschutz: E-Mail');
    has(datenschutz, 'Art. 6 Abs. 1 lit. f DSGVO', 'Datenschutz: Rechtsgrundlage');

    const streetRe = /\b(?:Straße|Strasse|Gasse|Allee|Ring|Platz \d|Weg \d|Nr\.|Hausnummer)\b/i;
    const phoneLabelRe = /\b(?:Tel\.|Telefon|Mobil|Handy|Fax)\b/i;
    const phoneNumRe = /(?:\+43|0043)\s?\d/;
    for (const page of ['impressum.html', 'datenschutz.html']) {
        const text = textOf(readPage(page));
        assert.ok(!streetRe.test(text), `${page}: Straßenmuster`);
        assert.ok(!phoneLabelRe.test(text), `${page}: Telefonbezeichnung`);
        assert.ok(!phoneNumRe.test(text), `${page}: Telefonnummer`);
    }

    for (const page of htmlPages()) {
        if (page === 'impressum.html' || page === 'datenschutz.html') continue;
        const html = readPage(page);
        assert.ok(!/Andreas(?:\s+Keber)?/.test(html), `${page}: Personenname`);
        assert.ok(!/andreask3b@gmail\.com/.test(html), `${page}: E-Mail`);
        assert.match(html, /impressum\.html/, `${page}: Footer-Link Impressum`);
        assert.match(html, /datenschutz\.html/, `${page}: Footer-Link Datenschutz`);
    }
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
