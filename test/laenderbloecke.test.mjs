// Wohnbeihilfe-Länderblöcke auf berechnungen.html: oben kurz (Badge, Kurzfassung, „Im Rechner“, Formel,
// Eckwerte), darunter die unveränderten Details in <details class="land-details">. Gleiche Struktur für alle 9
// Länder, kein Inhalt verloren (Fixture = Stand 67e66ff), Zahlen der Kurzfassung stehen so in den Details.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, data, readPage, sectionById } from './helpers.mjs';

const KEYS = ['vienna', 'steiermark', 'upperAustria', 'salzburg', 'tyrol', 'vorarlberg', 'carinthia', 'burgenland', 'lowerAustria'];
const BELEGT = ['vienna', 'steiermark', 'upperAustria'];
const BADGE_TEXT = { belegt: 'belegt', teilweise: 'teilweise belegt' };
// Abkürzungen von Gesetzen/Verordnungen gehören in die Details, nicht in die Kurzfassung
const LAW_ABBR = ['WrWbG', 'WMG', 'StWUG', 'DVO', 'WBH-VO', 'WFG', 'S.WFG', 'S.WFV', 'K-WBHG', 'WFRL', 'MRG', 'ASVG', 'TMSG', 'EStG', 'LGBl', 'RIS'];

const html = readPage('berechnungen.html');
const wb = sectionById(html, 'wohnbeihilfe');
const fixture = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/laenderbloecke-67e66ff.json'), 'utf8')).blocks;

/**
 * Normalisierter Klartext, wie im Fixture: Kommentare weg, Tags → Leerzeichen, Entities dekodieren,
 * geschütztes Leerzeichen → Leerzeichen, Whitespace zusammenfassen, trimmen.
 */
function plainText(fragment) {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', minus: '−', ndash: '–', mdash: '—', euro: '€', sect: '§' };
    return fragment
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
            if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
            return Object.hasOwn(named, e) ? named[e] : m;
        })
        .replace(/ /g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Zahlen-Token wie 1.308,39 / 12,57 / 105 / 2026 (nichts wird ignoriert) */
const numbers = text => new Set(plainText(text).replace(/[−€]/g, ' ').match(/\d+(?:[.,]\d+)*/g) || []);

/** Wohnbeihilfe-Block des Landes als äußeres HTML (div-Tiefe gezählt, wie in land-nav.test.mjs) */
function landBlock(key) {
    const open = new RegExp(`<div class="land-block" data-land="${key}">`, 'g');
    const m = open.exec(wb);
    assert.ok(m, `Block ${key} fehlt`);
    assert.equal(open.exec(wb), null, `Block ${key} doppelt`);
    const re = /<\/?div\b/g;
    re.lastIndex = m.index;
    let depth = 0, r;
    while ((r = re.exec(wb))) {
        depth += r[0][1] === '/' ? -1 : 1;
        if (depth === 0) return wb.slice(m.index, wb.indexOf('>', r.index) + 1);
    }
    throw new Error(`unbalanced div data-land="${key}"`);
}

/** Zerlegt einen Block in seine Teile, in fester Reihenfolge (null, wenn die Struktur abweicht) */
function parts(key) {
    const block = landBlock(key).replace(/<!--[\s\S]*?-->/g, '');
    const re = new RegExp('^<div class="land-block" data-land="' + key + '">\\s*' +
        '(<h3\\b[^>]*>[\\s\\S]*?</h3>)\\s*' +
        '(<p class="source-note land-official"[^>]*>[\\s\\S]*?</p>)\\s*' +
        '(<p class="land-status">[\\s\\S]*?</p>)\\s*' +
        '(<p class="land-short">[\\s\\S]*?</p>)\\s*' +
        '(<p class="land-input">[\\s\\S]*?</p>)\\s*' +
        '(<div class="formula-box land-formula">[\\s\\S]*?</div>)\\s*' +
        '(<div class="table-wrapper">\\s*<table class="calc-table land-facts">[\\s\\S]*?</table>\\s*</div>)\\s*' +
        '(<details class="land-details"[^>]*>[\\s\\S]*</details>)\\s*' +
        '</div>$');
    const m = block.match(re);
    if (!m) return null;
    const [, h3, official, status, short, input, formula, facts, details] = m;
    const top = landBlock(key).slice(landBlock(key).indexOf(official) + official.length, landBlock(key).indexOf('<details'));
    return { h3, official, status, short, input, formula, facts, details, top };
}

/** Inhalt der Details nach dem <summary> */
const detailsBody = details => details.slice(details.indexOf('</summary>') + '</summary>'.length, details.lastIndexOf('</details>'));

/**
 * Satzzählung (einfache Heuristik): [.!?] am Textende oder vor Leerzeichen + Großbuchstabe/Ziffer/Anführung zählt
 * als Satzende, außer nach einer Ziffer („1. Juli“) oder nach einer gängigen Abkürzung (z. B., bzw., inkl., ca., Nr., Abs.).
 */
function sentences(text) {
    const t = plainText(text);
    let n = 0;
    for (const m of t.matchAll(/[.!?](?=$|\s+[A-ZÄÖÜ0-9„"(])/g)) {
        const before = t.slice(0, m.index);
        if (/\d$/.test(before)) continue;
        if (/(?:^|\s)(?:z\. ?B|bzw|inkl|ca|Nr|Abs|u\. ?a|d\. ?h|vgl)$/.test(before)) continue;
        n++;
    }
    // ein Satzende direkt nach einer Zahl („… 551,10.“) zählt mit, wenn danach ein neuer Satz mit Großbuchstaben beginnt
    for (const m of t.matchAll(/\d[.!?](?=$|\s+[A-ZÄÖÜ„"(])/g)) {
        const rest = t.slice(m.index + m[0].length).trimStart();
        // Ordnungszahlen („1. Juli“, „2. Kind“) sind kein Satzende
        const ordinal = /^\d{1,2}$/.test(m[0].slice(0, -1)) && /^(?:Jänner|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Kind|Person|Erwachsene)/.test(rest);
        if (rest === '' || (!ordinal && /^(?:[A-ZÄÖÜ][a-zäöüß]{2,}|„)/.test(rest) && !/^(?:Abs|Z|Nr|Bzw)\b/.test(rest))) n++;
    }
    return n;
}

const words = text => plainText(text).split(' ').filter(Boolean).length;

test('Länderblöcke: gleiche Reihenfolge in allen 9 Ländern (h3, Landesseite, Status, Kurzfassung, Im Rechner, Formel, Eckwerte, Details)', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, `Struktur von ${key} weicht ab`);
        assert.match(p.input, /^<p class="land-input"><strong>Im Rechner:<\/strong> \S/, `${key}: „Im Rechner:“ am Anfang`);
        // Formel: genau ein <code>, eine Zeile
        assert.equal((p.formula.match(/<code>/g) || []).length, 1, `${key}: ein <code>`);
        assert.match(p.formula, /^<div class="formula-box land-formula">\s*<code>[^<]+<\/code>\s*<\/div>$/, `${key}: Formel ohne Markup`);
        // Eckwerte: Caption, Kopf Größe | Wert, 3–8 Zeilen mit je 2 Zellen
        assert.match(p.facts, /<caption>Eckwerte<\/caption>/, `${key}: Caption`);
        assert.match(p.facts, /<thead><tr><th>Größe<\/th><th>Wert<\/th><\/tr><\/thead>/, `${key}: Kopf`);
        const body = p.facts.match(/<tbody>([\s\S]*?)<\/tbody>/);
        assert.ok(body, `${key}: tbody`);
        const rows = [...body[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)];
        assert.ok(rows.length >= 3 && rows.length <= 8, `${key}: 3–8 Eckwerte (${rows.length})`);
        for (const [, row] of rows) assert.match(row, /^<td>[^<]+<\/td><td>[^<]+<\/td>$/, `${key}: Zeile ${row}`);
        // Details als letztes Kind, geschlossen, einheitliche Beschriftung
        assert.match(p.details, new RegExp(`^<details class="land-details" data-land-details="${key}">\\s*<summary>Details und Rechtsgrundlage</summary>`), `${key}: summary`);
        assert.doesNotMatch(p.details.slice(0, p.details.indexOf('>') + 1), /\sopen\b/, `${key}: Details geschlossen`);
        assert.equal((p.details.match(/<details\b/g) || []).length, 1, `${key}: keine verschachtelten Details`);
    }
});

test('Länderblöcke: Badge entspricht laenderStatus.<land>.wohnbeihilfe, Hinweis = bisherige Einschränkung', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        const m = p.status.match(/^<p class="land-status"><span class="badge badge-(belegt|teilweise)">([^<]+)<\/span>(?: <small class="land-status-note">([^<]+)<\/small>)?<\/p>$/);
        assert.ok(m, `${key}: Status-Absatz mit genau einem Badge`);
        const [, cls, text, note] = m;
        const status = data.laenderStatus[key].wohnbeihilfe.status;
        assert.equal(cls, status, `${key}: Badge-Klasse`);
        assert.equal(text, BADGE_TEXT[status], `${key}: Badge-Text`);
        if (BELEGT.includes(key)) {
            assert.equal(status, 'belegt', key);
            assert.equal(fixture[key].qualifier, 'belegt', key);
            assert.equal(note, undefined, `${key}: kein Hinweis bei „belegt“`);
        } else {
            assert.equal(status, 'teilweise', key);
            assert.equal(note, fixture[key].qualifier, `${key}: Hinweis wie im alten „Modell (…)“`);
        }
    }
});

test('Länderblöcke: Kurzfassung ist kurz (Sätze, Wörter, Zeichen) und ohne Paragraphen, Gesetzeskürzel, <br>, weitere Tabellen', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        const nShort = sentences(p.short), nInput = sentences(p.input);
        assert.ok(nShort >= 1 && nShort <= 2, `${key}: Kurzfassung 1–2 Sätze (${nShort})`);
        assert.equal(nInput, 1, `${key}: „Im Rechner“ genau 1 Satz`);
        assert.ok(nShort + nInput <= 3, `${key}: höchstens 3 Sätze über der Formel`);
        assert.ok(words(p.short) <= 60, `${key}: Kurzfassung ≤ 60 Wörter (${words(p.short)})`);
        for (const s of plainText(p.short).split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/)) assert.ok(words(s) <= 30, `${key}: Satz ≤ 30 Wörter: ${s}`);
        assert.ok(words(p.input) <= 40, `${key}: „Im Rechner“ ≤ 40 Wörter (${words(p.input)})`);

        assert.doesNotMatch(p.top, /§|&sect;/, `${key}: kein § oben`);
        assert.doesNotMatch(p.top, /<br\b/i, `${key}: kein <br> oben`);
        const topText = plainText(p.top);
        for (const abbr of LAW_ABBR) {
            assert.ok(!new RegExp(`(^|[^\\wäöüÄÖÜ.-])${abbr.replace(/[.-]/g, '\\$&')}(?![\\wäöüÄÖÜ-])`).test(topText), `${key}: Kürzel ${abbr} oben`);
        }
        assert.equal((p.top.match(/<table\b/g) || []).length, 1, `${key}: oben nur die Eckwerte-Tabelle`);
        assert.ok(topText.length < 1500, `${key}: Kurzteil < 1500 Zeichen (${topText.length})`);
    }
});

test('Länderblöcke: Details enthalten die Quellen (Link https:// und p.source-note)', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        assert.match(p.details, /<a href="https:\/\//, `${key}: Quelllink in den Details`);
        assert.match(p.details, /<p class="source-note">Quellen:/, `${key}: Quellenabsatz in den Details`);
    }
});

test('Länderblöcke: jede Zahl der Kurzfassung steht so auch in den Details desselben Landes', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        const inDetails = numbers(detailsBody(p.details));
        for (const [name, part] of [['land-short', p.short], ['land-input', p.input], ['land-formula', p.formula], ['land-facts', p.facts]]) {
            const missing = [...numbers(part)].filter(n => !inDetails.has(n));
            assert.deepEqual(missing, [], `${key} ${name}: Zahlen nicht in den Details`);
        }
    }
});

test('Länderblöcke: Inhalt der Details = bisheriger Blockinhalt (Text, Links, Anker; Fixture 67e66ff)', () => {
    assert.deepEqual(Object.keys(fixture).sort(), [...KEYS].sort());
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        const body = detailsBody(p.details);
        assert.equal(plainText(body), fixture[key].text, `${key}: Text unverändert`);

        const count = list => list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
        const hrefs = count([...body.matchAll(/\bhref="([^"]*)"/g)].map(m => m[1]));
        assert.deepEqual(hrefs, count(fixture[key].hrefs), `${key}: Links in den Details unverändert`);

        const block = landBlock(key);
        for (const id of fixture[key].ids) assert.ok(block.includes(`id="${id}"`), `${key}: id="${id}" im Block`);
    }
});

test('plainText reproduziert die Normalisierung des Fixtures', () => {
    assert.equal(plainText(' a<!-- x --><b>b</b>&nbsp;&amp; c &minus; &#8364;\n\t d '), 'a b & c − € d');
});

test('Länderblöcke: Anker eindeutig, 9 wohlgeformte <details> im Abschnitt', () => {
    const ids = ['wohnbeihilfe', 'optionale-angaben', 'wohnzuschuss-noe', 'beispiel-wohnunterstuetzung',
        ...KEYS.map(k => `land-${k}`), ...KEYS.flatMap(k => fixture[k].ids)];
    assert.ok(ids.some(id => id.startsWith('beispiel-wohnbeihilfe-')));
    for (const id of new Set(ids)) assert.equal(html.split(`id="${id}"`).length - 1, 1, `id="${id}" genau einmal`);

    assert.equal((wb.match(/<details\b/g) || []).length, 9, '9 <details> in #wohnbeihilfe');
    assert.equal((wb.match(/<details class="land-details" data-land-details="/g) || []).length, 9);
    // wohlgeformt: öffnende und schließende Tags im Wechsel, nie verschachtelt
    let depth = 0;
    for (const m of html.matchAll(/<(\/?)details\b/g)) {
        depth += m[1] ? -1 : 1;
        assert.ok(depth === 0 || depth === 1, 'details nicht verschachtelt/unausgeglichen');
    }
    assert.equal(depth, 0, 'details ausgeglichen');
    assert.equal((html.match(/<summary>/g) || []).length, (html.match(/<\/summary>/g) || []).length);
    // Platzhalter alle ersetzt
    assert.doesNotMatch(html, /LAND-SUMMARY/);
});

/**
 * Kontextprüfung der Zahlen (Review-Hinweis E): Eine Zahl im Kurzteil muss im selben Zusammenhang in den Details
 * stehen, nicht irgendwo. Je Eintrag: [Textstück des Kurzteils, Textstück der Details]. Beide müssen wörtlich
 * (normalisierter Klartext) vorkommen; jede Zahl des Kurzteils muss in mindestens einem Kurzteil-Textstück stehen.
 * Eine Zahl, die woanders in den Details vorkommt (z. B. Wien €8,67 für Jänner–März statt €8,76 ab April), fällt damit auf.
 */
const CONTEXT = {
    vienna: [
        ['Höchstsatz je m² €8,76 (ab April 2026)', 'Wohnungsaufwand: €8,76 / m² ab April 2026'],
        ['Angemessene Fläche 60 m² (1 Person) bis 105 m² (5 Personen)', '1 Person €922,42 60 m² €1.706,29'],
        ['105 m² (5 Personen)', '5 Personen €2.379,84 105 m²'],
        ['Höchsthaushaltseinkommen, 1 Person €1.706,29', 'Höchsthaushaltseinkommen 1 Person €922,42 60 m² €1.706,29'],
        ['Mindesteinkommen, 1 Person €1.229,89', 'Mindesteinkommen: €1.229,89'],
        ['Auszahlung ab €5', 'Unter €5 wird keine Wohnbeihilfe ausbezahlt']
    ],
    steiermark: [
        ['Anteil = 1 bis €1.308,39 gewichtetes Einkommen', 'Ist das gewichtete Einkommen unter €1.308,39, gibt es den vollen Höchstbetrag'],
        ['sinkt bis €1.680,00 linear auf 0', 'bis €1.680,00 sinkt er linear auf 0'],
        ['Höchstbetrag, 1 Person €196,91', 'Höchstbetrag Wohnunterstützung 1 Person €196,91'],
        ['Höchstbetrag, 8 und mehr Personen €324,89', '8 und mehr Personen €324,89'],
        ['Voller Höchstbetrag bis €1.308,39 gewichtetes Einkommen', 'Ist das gewichtete Einkommen unter €1.308,39, gibt es den vollen Höchstbetrag'],
        ['Keine Wohnunterstützung ab €1.680,00 gewichtetes Einkommen', 'bis €1.680,00 sinkt er linear auf 0'],
        ['Gewichtung 0,5 Haushalt + 0,5 je Erwachsenem + 0,3 je Kind', 'Gewichtung: 0,5 für den Haushalt + 0,5 je erwachsener Person + 0,3 je minderjährigem Kind'],
        ['Freibetrag je Kind €130,00 / €175,00 / €220,00', 'Freibetrag je minderjährigem Kind (€130,00 / €175,00 / €220,00'],
        ['Auszahlung erst über €10', 'Beträge bis €10 werden nicht ausbezahlt']
    ],
    upperAustria: [
        ['Anrechenbar sind die Wohnkosten höchstens mit €3,70 je m² der angemessenen Fläche', 'Anrechenbar sind die Wohnkosten, höchstens €3,70 je m² für die angemessene Nutzfläche'],
        ['höchstens €300,00 im Monat. Anrechenbar', 'Höchstens €300,00 im Monat'],
        ['eigenes Einkommen über €551,10', 'eigenem Einkommen über 551,10 €'],
        ['(höchstens €300,00)', 'Höchstens €300,00 im Monat'],
        ['Höchstens anrechenbar €3,70 je m² der angemessenen Fläche', 'höchstens €3,70 je m² für die angemessene Nutzfläche'],
        ['Angemessene Fläche 45 m² + 15 m² je weitere Person', '(45 m² für die erste, 15 m² für jede weitere Person'],
        ['Faktor nach Haushaltsgröße × €580,00 + €100,00', 'Summe der Gewichtungsfaktoren × €580,00 + €100,00'],
        ['Einkommensobergrenze, 1 Person €1.674,70', '1 Person 2,44 €1.515,20 45 m² €166,50 €1.674,70'],
        ['Höchstbetrag €300,00 im Monat', 'Höchstens €300,00 im Monat'],
        ['Auszahlung ab €7,00', 'unter €7,00 wird nichts ausbezahlt']
    ],
    salzburg: [
        ['höchstens 25 %', 'beträgt höchstens 25 %'],
        ['Förderbare Fläche 55/65/80/90 m² + 10 m² je weitere Person, höchstens 150 m²', '55/65/80/90 m² + 10 m² je weitere Person'],
        ['Zumutbarer Prozentsatz höchstens 25 %', 'beträgt höchstens 25 %'],
        ['Abschläge 4 Prozentpunkte je Kind, 3 für Alleinerziehende, 1 bei mindestens 3 Kindern', 'Der Prozentsatz sinkt um 4 Prozentpunkte je Kind, 3 für Alleinerziehende und 1 bei mindestens 3 Kindern'],
        ['Mietgrenze (nicht gefördert) €12,57 bzw. €11,17 je m²', 'höchstens €12,57 je m² (Stadt Salzburg, Umland und größere Orte'],
        ['€11,17 je m²', 'bzw. €11,17 je m² (übrige Gemeinden'],
        ['Auszahlung ab €5,00', 'Ausbezahlt wird ab €5,00']
    ],
    tyrol: [
        ['Satz je m² €4,00 ohne Gemeinde-Angabe (je Gemeinde 2,00 bis 6,00 €)', 'Ohne Angabe der Gemeinde nimmt der Rechner €4,00'],
        ['je Gemeinde 2,00 bis 6,00 €', '277 Gemeinde-Einträge 2,00 bis 6,00 € je m²'],
        ['Förderbare Fläche 50 m² + 20 m² je weitere Person', 'förderbare Fläche 50 m² + 20 m² je weitere Person'],
        ['Mietzinsbeihilfe höchstens 110 m²', 'je weitere Person, höchstens 110 m²'],
        ['ab 5 Personen bei größerer Wohnung bis 130 bzw. 150 m²', 'bei 5 Personen die tatsächliche Fläche bis 130 m², ab 6 Personen bis 150 m²'],
        ['Wohnbeihilfe für geförderte Wohnungen ohne diese Grenze', 'förderbare Fläche 50 m² + 20 m² je weitere Person'],
        ['Zumutbarer Prozentsatz ab €1.300,00 (1 Person) mit 0,1 %', 'Er beginnt bei €1.300,00 (1 Person) mit 0,1 %'],
        ['höchstens 23 %', 'beträgt höchstens 23 % (1 Person)'],
        ['Familien 6 Prozentpunkte weniger bis €2.799,99', 'sinkt er bis €2.799,99 um 6 Prozentpunkte'],
        ['Kosten 80 % Land, 20 % Gemeinde', 'Die Kosten tragen zu 80 % das Land und zu 20 % die Gemeinde'],
        ['Auszahlung ab €7,00', 'unter €7,00 wird sie nicht gewährt']
    ],
    vorarlberg: [
        ['sonst pauschal €2,80 je m²', 'Betriebskostenanteil von €2,80'],
        ['über €551,10 im Monat', 'Geringfügigkeitsgrenze (551,10 €/Monat)'],
        ['Kind unter 6 oder ab 3 Kindern', 'Kind unter 6 bzw. 3+ Kindern'],
        ['min(Miete je m², €11,50)', 'höchstens €11,50'],
        ['Anrechenbare Fläche 50 / 70 / 80 m² (1 / 2 / 3 Personen), +10 m² je weitere Person', '50 m² bei 1 Person, 70 m² bei 2, 80 m² bei 3 und +10 m² je weitere Person'],
        ['Höchster m²-Preis €11,50 inkl. €2,80 Betriebskosten', 'inklusive Betriebskostenanteil von €2,80, höchstens €11,50'],
        ['Zumutbarer Prozentsatz 1 % bis €1.265,00 (1 Person)', 'bis €1.265,00 (1 Person) immer 1 %'],
        ['1 Prozentpunkt mehr je €22,00', 'danach je €22,00 mehr Einkommen 1 Prozentpunkt mehr'],
        ['Abschläge 10 Prozentpunkte ab 3 Kindern, 5 für Alleinerziehende', 'sinkt der Prozentsatz um 10 Prozentpunkte, bei Alleinerziehenden um 5'],
        ['Mindestfläche 25 m²', 'unter 25 m² gibt es keine Wohnbeihilfe'],
        ['Auszahlung ab €7,00 im Monat', 'unter €7,00 im Monat wird sie nicht ausgezahlt'],
        ['Gültig bis 31.12.2026', 'gültig 1.1.–31.12.2026']
    ],
    carinthia: [
        ['höchstens €500 im Monat', 'höchstens €500 im Monat'],
        ['sonst zählt der Rechner 61,54 % der Miete als Hauptmietzins', 'Hauptmietzins von 61,54 % der Miete'],
        ['min(Hauptmietzins, €4,00 × förderbare Fläche) + min(Betriebs- und Heizkosten, €2,50 × förderbare Fläche)', 'höchstens €4,00 je förderbarem m², plus die tatsächlichen Betriebs- und Heizkosten, höchstens €2,50 je förderbarem m²'],
        ['Höchstens angerechnet €4,00 je m² Hauptmietzins + €2,50 je m² Betriebs- und Heizkosten', 'höchstens €4,00 je förderbarem m², plus die tatsächlichen Betriebs- und Heizkosten, höchstens €2,50 je förderbarem m²'],
        ['Förderbare Fläche tatsächliche Fläche, höchstens 50 m² + 10 m² je weitere Person (kleinere Wohnungen zählen mit 50 m²)', 'höchstens 50 m² für eine Person und 10 m² für jede weitere Person'],
        ['kleinere Wohnungen zählen mit 50 m²', 'kleinere Wohnungen zählen fiktiv mit 50 m²'],
        ['Zumutbar 0 % bis €1.027,00 (ohne Kind)', 'bis €1.027,00 bis €1.227,00 bis €1.427,00 0 %'],
        ['darüber 30 % bis 70 % je Einkommensteil', '30 %'],
        ['Keine Wohnbeihilfe Hauptmietzins über €11,66 je m²', 'wenn der Hauptmietzins über €11,66 je m² liegt'],
        ['Höchstbetrag €500 im Monat', 'höchstens €500 im Monat'],
        ['Auszahlung ab €5 im Monat', 'Beträge unter €5 im Monat werden nicht geleistet']
    ],
    burgenland: [
        ['sonst zieht der Rechner €1,908 je m² ab und teilt den Rest durch 1,10', 'Betriebskosten von €1,908 je m² Wohnfläche ab'],
        ['teilt den Rest durch 1,10', 'teilt den Rest durch 1,10 (10 % Umsatzsteuer)'],
        ['Richtwert €6,15 je m² (seit 1.4.2026)', 'Richtwert von €6,15 je m² (seit 1.4.2026'],
        ['Anrechenbare Fläche 50 m² (1 Erwachsener), 70 m² (mehr Erwachsene), + 10 m² je Kind, höchstens die tatsächliche Wohnungsgröße und 100 m²', 'beträgt 50 m² für einen Erwachsenen und 70 m² für mehr als einen Erwachsenen, dazu 10 m² je Kind, höchstens die tatsächliche Wohnungsgröße und 100 m²'],
        ['Zumutbarer Aufwand keiner unter €1.230 im Monat', 'unter €1.230 ist kein Aufwand zumutbar'],
        ['Höchstbetrag €5 je m², höchstens €250 im Monat', 'höchstens €5 je anrechenbarem m² und €250 im Monat'],
        ['Auszahlung ab €10,01', 'Beträge bis €10 im Monat werden nicht gewährt (§ 10 Abs. 3), €10,01 schon']
    ],
    lowerAustria: [
        ['Nutzungsverträge ab 1. Juli 2009', 'Nutzungsvertrag ab dem 1. Juli 2009'],
        ['Höchstens anerkennbar €4,00 je m² (€4,50 bei Benützbarkeit ab 2009)', 'höchstens bis €4,00 je m² Nutzfläche (€4,50 bei baubehördlicher Benützbarkeit ab 1.1.2009)'],
        ['Förderbare Fläche 50 m² (1 Person) bis 105 m² (5 Personen), ab 6 Personen 120 m² + 15 m² je weitere Person', 'beträgt 50 m² für 1 Person, 70 m² für 2, 80 m² für 3, 90 m² für 4, 105 m² für 5 Personen und ab 6 Personen 120 m² plus 15 m² je weitere Person'],
        ['Betriebskostenpauschale €1,00 je m² (Richtlinientext: €1,50, siehe Details)', 'Die Betriebskostenpauschale beträgt €1,00 je m²'],
        ['Richtlinientext: €1,50', 'der Richtlinientext nennt €1,50'],
        ['Zumutbar 0 % bis 25 % des Familieneinkommens ÷ 12', 'bis €14.600,00 0 %'],
        ['0 % bis 25 %', 'ab €22.600,01 25 %'],
        ['Gilt für Nutzungsverträge ab dem 1. Juli 2009', 'Nutzungsvertrag ab dem 1. Juli 2009'],
        ['Auszahlung über €7,00', 'Beträge bis €7,00 werden nicht zuerkannt']
    ]
};

/** Klartext des Kurzteils mit Tabellenzeilen als „Größe Wert“ */
function topText(p) {
    return plainText(p.top);
}

test('Länderblöcke: jede Zahl des Kurzteils steht im selben Zusammenhang in den Details (Kontextprüfung)', () => {
    for (const key of KEYS) {
        const p = parts(key);
        assert.ok(p, key);
        const top = topText(p);
        const details = plainText(detailsBody(p.details));
        const rules = CONTEXT[key];
        assert.ok(rules && rules.length, `${key}: Kontextregeln fehlen`);
        const covered = [];
        for (const [topFrag, detFrag] of rules) {
            assert.ok(top.includes(topFrag), `${key}: Kurzteil enthält „${topFrag}“ nicht (mehr)`);
            assert.ok(details.includes(detFrag), `${key}: Details enthalten „${detFrag}“ nicht`);
            covered.push(topFrag);
        }
        // jede Zahl des Kurzteils muss in einem Kurzteil-Textstück einer Regel stehen
        const numsTop = [...top.matchAll(/\d+(?:[.,]\d+)*/g)];
        const spans = [];
        for (const frag of covered) {
            let i = top.indexOf(frag);
            while (i !== -1) { spans.push([i, i + frag.length]); i = top.indexOf(frag, i + 1); }
        }
        const uncovered = numsTop.filter(m => !spans.some(([a, b]) => m.index >= a && m.index + m[0].length <= b)).map(m => m[0]);
        assert.deepEqual(uncovered, [], `${key}: Zahlen ohne Kontextregel`);
    }
});
