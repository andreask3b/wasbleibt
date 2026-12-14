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
