// Bundesland-Auswahl auf berechnungen.html: Markierung der Länderblöcke (data-land),
// Auswahlleiste (ohne JS hidden), bestehende Anker, Skript, kein Ausblenden per CSS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, readPage, sectionById, textOf } from './helpers.mjs';

const KEYS = ['vienna', 'burgenland', 'carinthia', 'lowerAustria', 'upperAustria', 'salzburg', 'steiermark', 'tyrol', 'vorarlberg'];
const WB_HEADING = {
    vienna: 'Wien (Wiener Wohnbeihilfegesetz)',
    steiermark: 'Steiermark (Wohnunterstützung)',
    upperAustria: 'Oberösterreich (Oö. Wohnbeihilfen-Verordnung)',
    salzburg: 'Salzburg (S.WFG 2025',
    tyrol: 'Tirol (Mietzinsbeihilfe',
    vorarlberg: 'Vorarlberg (Wohnbeihilferichtlinie 2026)',
    carinthia: 'Kärnten (Kärntner Wohnbeihilfegesetz)',
    burgenland: 'Burgenland (Wohnbauförderungsgesetz 2018',
    lowerAustria: 'Niederösterreich (Wohnzuschuss „Modell 2009“'
};

const html = readPage('berechnungen.html');

/** All elements <div ... data-land="key"> inside `scope`, as full outer HTML (balanced div matching) */
function landDivs(scope, key) {
    const out = [];
    const open = new RegExp(`<div\\b[^>]*\\bdata-land="${key}"[^>]*>`, 'g');
    let m;
    while ((m = open.exec(scope))) {
        const re = /<\/?div\b/g;
        re.lastIndex = m.index;
        let depth = 0, r;
        while ((r = re.exec(scope))) {
            depth += r[0][1] === '/' ? -1 : 1;
            if (depth === 0) { out.push(scope.slice(m.index, scope.indexOf('>', r.index) + 1)); break; }
        }
        assert.equal(depth, 0, `unbalanced div data-land="${key}"`);
    }
    return out;
}

test('land-nav: jedes Land hat markierte Elemente, der Wohnbeihilfe-Block ist umschlossen', () => {
    const wb = sectionById(html, 'wohnbeihilfe');
    for (const key of KEYS) {
        assert.ok(html.includes(`data-land="${key}"`), `data-land="${key}" fehlt`);
        const blocks = landDivs(wb, key);
        assert.equal(blocks.length, 1, `genau ein Wohnbeihilfe-Block für ${key}`);
        assert.ok(textOf(blocks[0]).includes(WB_HEADING[key]), `Wohnbeihilfe-Block ${key} enthält seine Überschrift`);
        assert.ok(!/<\/?section\b/.test(blocks[0]), `Block ${key} bleibt innerhalb des Abschnitts`);
        // nur ein Land pro Block
        assert.equal((blocks[0].match(/data-land="/g) || []).length, 1, `Block ${key} enthält keine anderen Länder`);
    }
    // gemeinsamer Teil bleibt unmarkiert
    const opt = wb.indexOf('id="optionale-angaben"');
    const before = wb.slice(0, opt);
    assert.equal((before.match(/<div\b/g) || []).length - (before.match(/<\/div>/g) || []).length, 0,
        'Optionale Angaben liegen in keinem Länderblock');
});

test('land-nav: Tabellenzeilen tragen data-land auf <tr> (Kinderbetreuung, Sozialhilfe, Länderwerte)', () => {
    const kb = sectionById(html, 'kinderbetreuung');
    const kbTable = kb.slice(0, kb.indexOf('<h3>Steiermark: Sozialstaffel'));
    for (const key of KEYS) assert.ok(kbTable.includes(`<tr data-land="${key}">`), `Kinderbetreuung ${key}`);
    const st = landDivs(kb, 'steiermark');
    assert.equal(st.length, 1);
    assert.ok(st[0].includes('<h3>Steiermark: Sozialstaffel 2026/27</h3>'));

    const sh = sectionById(html, 'sozialhilfe');
    const wien = landDivs(sh, 'vienna');
    assert.equal(wien.length, 1);
    assert.ok(wien[0].includes('Mindeststandards Wien') && wien[0].includes('id="beispiel-sozialhilfe"'));
    assert.ok(!wien[0].includes('Die übrigen Bundesländer'));
    const others = sh.slice(sh.indexOf('Die übrigen Bundesländer'));
    for (const key of KEYS.filter(k => k !== 'vienna')) assert.ok(others.includes(`<tr data-land="${key}">`), `Sozialhilfe ${key}`);

    const la = sectionById(html, 'laender');
    for (const key of KEYS) assert.ok(la.includes(`<tr id="land-${key}" data-land="${key}">`), `#laender ${key}`);
    // keine <tr> in <div> eingewickelt
    assert.doesNotMatch(html, /<div[^>]*>\s*<tr\b/);
});

test('land-nav: Auswahlleiste mit 9 Ländern + „Alle“, ohne JS hidden', () => {
    const nav = html.match(/<nav\b[^>]*class="land-nav[^"]*"[^>]*>[\s\S]*?<\/nav>/);
    assert.ok(nav, 'nav.land-nav fehlt');
    const tag = nav[0].slice(0, nav[0].indexOf('>') + 1);
    assert.match(tag, /\shidden(\s|>)/, 'nav ist im statischen HTML hidden');
    assert.match(tag, /aria-label="Bundesland auswählen"/);
    assert.match(nav[0], /<label for="landNavSelect">/);
    const sel = nav[0].match(/<select id="landNavSelect">([\s\S]*?)<\/select>/);
    assert.ok(sel, 'select#landNavSelect fehlt');
    const values = [...sel[1].matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(m => m[1]);
    assert.deepEqual(values, ['', ...KEYS]);
    // kurzer Text, damit er im geschlossenen Select auf schmalen Screens (360–390 px) nicht abgeschnitten wird
    assert.match(sel[1], /<option value="">Alle Länder<\/option>/);
    // vor dem ersten Abschnitt
    assert.ok(html.indexOf('class="land-nav') < html.indexOf('<section'), 'Leiste steht vor dem ersten Abschnitt');
});

test('land-nav: bestehende Anker bleiben erhalten', () => {
    for (const id of ['laender', 'wohnbeihilfe', 'sozialhilfe', 'optionale-angaben', 'wohnzuschuss-noe', 'kinderbetreuung',
        ...KEYS.map(k => `land-${k}`)]) {
        assert.equal(html.split(`id="${id}"`).length - 1, 1, `id="${id}" genau einmal`);
    }
});

test('land-nav: Skript eingebunden, vorhanden, ohne Inline-Handler', () => {
    assert.match(html, /<script src="js\/land-nav\.js(\?v=[^"]*)?" defer><\/script>/);
    const js = readFileSync(join(ROOT, 'js/land-nav.js'), 'utf8');
    assert.ok(existsSync(join(ROOT, 'js/land-nav.js')));
    for (const key of KEYS) assert.ok(js.includes(`${key}:`), `Skript kennt ${key}`);
    assert.match(js, /replaceState/);
    assert.match(js, /hashchange/);
    assert.match(js, /prefers-reduced-motion/);
    assert.doesNotMatch(html, /\son(change|click|load|input)=/i, 'keine Inline-Handler');
});

test('land-nav: kein CSS blendet [data-land] aus (nur per JS/hidden)', () => {
    const styles = [...html.matchAll(/<style\b[\s\S]*?<\/style>/gi)].map(m => m[0]);
    for (const f of readdirSync(join(ROOT, 'css'))) styles.push(readFileSync(join(ROOT, 'css', f), 'utf8'));
    for (const css of styles) {
        for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!/data-land|land-block/.test(rule[1])) continue;
            assert.doesNotMatch(rule[2], /display\s*:\s*none|visibility\s*:\s*hidden/, `CSS blendet aus: ${rule[1].trim()}`);
        }
    }
    assert.doesNotMatch(html, /\bstyle="[^"]*display\s*:\s*none/);
});

// Offizielle Landesseiten zur Wohnbeihilfe / zum Wohnzuschuss: alle 9 Länder gleich behandelt
// (am 14.12.2026 geprüft: HTTP 200, Seite des Landes zum Thema Wohnbeihilfe/Wohnzuschuss/Wohnunterstützung/Mietzinsbeihilfe).
const OFFICIAL = {
    vienna: 'https://www.wien.gv.at/amtswege/wohnbeihilfe-antrag',
    burgenland: 'https://www.burgenland.at/themen/wohnen/wohnbeihilfe-1/',
    carinthia: 'https://www.ktn.gv.at/Service/Formulare-und-Leistungen/BW-L58',
    lowerAustria: 'https://www.noe.gv.at/noe/wohnen-leben/foerd_wohnzuschuss_wohnbeihilfe.html',
    upperAustria: 'https://www.land-oberoesterreich.gv.at/wohnbeihilfe.htm',
    salzburg: 'https://www.salzburg.gv.at/themen/bauen-wohnen/wohnbeihilfe',
    steiermark: 'https://www.soziales.steiermark.at/cms/ziel/108507273/DE/',
    tyrol: 'https://www.tirol.gv.at/bauen-wohnen/wohnbaufoerderung/beihilfe/mietzins-und-annuitaetenbeihilfe/',
    vorarlberg: 'https://vorarlberg.at/-/wohnbeihilfe'
};
const LAND_HOST = /^https:\/\/(www\.)?(wien\.gv\.at|burgenland\.at|ktn\.gv\.at|noe\.gv\.at|land-oberoesterreich\.gv\.at|salzburg\.gv\.at|soziales\.steiermark\.at|tirol\.gv\.at|vorarlberg\.at)\//;

test('Offizielle Landesseite: jedes der 9 Länder hat denselben Hinweis direkt unter der Überschrift seines Wohnbeihilfe-Blocks', () => {
    const page = readPage('berechnungen.html');
    const wb = sectionById(page, 'wohnbeihilfe');
    for (const key of KEYS) {
        const blocks = landDivs(wb, key);
        assert.equal(blocks.length, 1, key);
        const m = blocks[0].match(new RegExp(`^<div class="land-block" data-land="${key}">\\s*(<!--[\\s\\S]*?-->\\s*)?<h3\\b[^>]*>[^<]*</h3>\\s*<p class="source-note land-official" data-land-link="${key}">Offizielle Seite des Landes: <a href="([^"]+)" target="_blank" rel="noopener">([^<]+)</a></p>`));
        assert.ok(m, `einheitlicher Hinweis „Offizielle Seite des Landes“ direkt nach der h3 von ${key}`);
        m.splice(1, 1); // optionaler Kommentar
        assert.equal(m[1], OFFICIAL[key], `URL ${key}`);
        assert.match(m[1], LAND_HOST, `amtliche Landesseite ${key}`);
    }
    assert.equal((page.match(/class="source-note land-official"/g) || []).length, 9);
});

test('index.html: Quellen-Bereich verlinkt die offiziellen Wohnbeihilfe-Seiten aller 9 Länder (keine Sonderstellung für Wien)', () => {
    const idx = readPage('index.html');
    const refs = idx.slice(idx.indexOf('id="references"'));
    for (const key of KEYS) {
        const m = refs.match(new RegExp(`<a href="([^"]+)"[^>]*class="reference-card" data-land-link="${key}"`));
        assert.ok(m, `Karte für ${key}`);
        assert.equal(m[1], OFFICIAL[key], `URL ${key}`);
    }
    assert.equal((refs.match(/data-land-link="/g) || []).length, 9);
});
