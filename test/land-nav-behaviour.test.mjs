// Verhalten von js/land-nav.js (Bundesland-Auswahl auf berechnungen.html),
// ausgeführt in einem minimalen DOM-Ersatz (test/mini-dom.mjs), der die Struktur der Seite nachbildet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';
import { h, runScript } from './mini-dom.mjs';

const SCRIPT = join(ROOT, 'js/land-nav.js');
const KEYS = ['vienna', 'burgenland', 'carinthia', 'lowerAustria', 'upperAustria', 'salzburg', 'steiermark', 'tyrol', 'vorarlberg'];

/** Nachbau der relevanten Teile von berechnungen.html; jeder Wohnbeihilfe-Block hat wie auf der Seite
 *  Kurzfassung und geschlossene <details class="land-details"> mit Beispiel-Anker */
function page() {
    return h('body', {},
        h('nav', { id: 'landNav', class: 'land-nav', hidden: true },
            h('select', { id: 'landNavSelect' }),
            h('p', { id: 'landNavStatus' })),
        h('section', { id: 'laender', class: 'info-section' },
            ...KEYS.map(k => h('tr', { id: `land-${k}`, 'data-land': k }))),
        h('section', { id: 'wohnbeihilfe', class: 'info-section' },
            ...KEYS.map(k => h('div', { class: 'land-block', 'data-land': k, id: `wb-${k}` },
                h('h3', k === 'lowerAustria' ? { id: 'wohnzuschuss-noe' } : {}),
                h('p', { class: 'land-short', id: `short-${k}` }),
                h('details', { class: 'land-details', 'data-land-details': k, id: `det-${k}` },
                    h('summary', {}),
                    h('div', { class: 'formula-box', id: `beispiel-${k}` })))),
            h('h3', { id: 'optionale-angaben' })),
        h('section', { id: 'sozialhilfe', class: 'info-section' },
            h('div', { class: 'land-block', 'data-land': 'vienna', id: 'sh-vienna' }),
            h('div', { class: 'land-block', 'data-land-others': true, id: 'sh-others' },
                ...KEYS.filter(k => k !== 'vienna').map(k => h('tr', { 'data-land': k })))));
}

function start(hash = '') {
    const env = runScript(SCRIPT, page(), { hash });
    const landEls = () => env.document.querySelectorAll('[data-land]');
    return {
        ...env,
        select: env.$('landNavSelect'),
        status: env.$('landNavStatus'),
        /** Länder, von denen mindestens ein Element sichtbar ist */
        visibleLands: () => [...new Set(landEls().filter(el => !el.hidden).map(el => el.getAttribute('data-land')))].sort(),
        allVisible: () => landEls().every(el => !el.hidden) && !env.$('sh-others').hidden,
        /** ids der geöffneten <details> */
        openDetails: () => env.document.querySelectorAll('details').filter(d => d.hasAttribute('open')).map(d => d.id).sort(),
        /** Summe aller scrollIntoView-Aufrufe */
        scrollCount: () => env.document.querySelectorAll('[id]').reduce((n, el) => n + el.scrolls.length, 0)
    };
}

const sorted = keys => [...keys].sort();

test('Start ohne Hash: Leiste sichtbar, alle Länder sichtbar, Auswahl leer', () => {
    const p = start();
    assert.equal(p.$('landNav').hidden, false);
    assert.ok(p.allVisible());
    assert.equal(p.select.value, '');
    assert.equal(p.status.textContent, '');
});

test('Land wählen: andere Länder ausgeblendet, Hash #land-<key>, Status, Scroll zum Wohnbeihilfe-Block', () => {
    const p = start();
    p.choose('tyrol');
    assert.deepEqual(p.visibleLands(), ['tyrol']);
    assert.equal(p.window.location.hash, '#land-tyrol');
    assert.equal(p.status.textContent, 'Angezeigt: Tirol (andere Bundesländer ausgeblendet)');
    assert.equal(p.$('sh-others').hidden, false, '„übrige Bundesländer“ bleibt für Tirol sichtbar');
    assert.equal(p.$('wb-tyrol').scrolls.length, 1);

    p.choose('vienna');
    assert.deepEqual(p.visibleLands(), ['vienna']);
    assert.equal(p.$('sh-others').hidden, true, '„übrige Bundesländer“ hat für Wien keinen Inhalt');
});

test('„Alle Länder“ wählen: alles sichtbar, Hash entfernt', () => {
    const p = start();
    p.choose('salzburg');
    p.choose('');
    assert.ok(p.allVisible());
    assert.equal(p.window.location.hash, '');
    assert.equal(p.replaceCalls.at(-1), '/berechnungen.html');
    assert.equal(p.status.textContent, '');
});

test('Start mit #land-tyrol zeigt nur Tirol', () => {
    const p = start('#land-tyrol');
    assert.equal(p.select.value, 'tyrol');
    assert.deepEqual(p.visibleLands(), ['tyrol']);
});

test('Start mit ungültigem #land-foo zeigt alles, ohne Fehler', () => {
    const p = start('#land-foo');
    assert.equal(p.select.value, '');
    assert.ok(p.allVisible());
});

test('hashchange zu #land-<key> wählt das Land, ungültiger Land-Hash zeigt alles', () => {
    const p = start();
    p.navigate('#land-carinthia');
    assert.deepEqual(p.visibleLands(), ['carinthia']);
    p.navigate('#land-foo');
    assert.ok(p.allVisible());
});

test('hashchange zu sichtbarem gemeinsamem Anker behält die Auswahl', () => {
    const p = start();
    p.choose('tyrol');
    for (const anchor of ['#optionale-angaben', '#sozialhilfe']) {
        p.navigate(anchor);
        assert.equal(p.select.value, 'tyrol', anchor);
        assert.deepEqual(p.visibleLands(), ['tyrol'], anchor);
    }
    assert.equal(p.$('optionale-angaben').scrolls.length, 0, 'sichtbares Ziel scrollt der Browser selbst');
});

test('hashchange zu Anker in ausgeblendetem Land hebt die Auswahl auf und scrollt zum Ziel', () => {
    const p = start();
    p.choose('tyrol');
    assert.ok(p.$('wohnzuschuss-noe').closest('[hidden]'), 'Ziel liegt im ausgeblendeten NÖ-Block');
    p.navigate('#wohnzuschuss-noe');
    assert.equal(p.select.value, '');
    assert.ok(p.allVisible());
    assert.equal(p.$('wohnzuschuss-noe').scrolls.length, 1);
});

test('hashchange zu nicht vorhandenem Anker ändert nichts', () => {
    const p = start();
    p.choose('tyrol');
    p.navigate('#gibt-es-nicht');
    assert.deepEqual(p.visibleLands(), ['tyrol']);
    p.navigate('#%E0%A4%A'); // ungültige Prozent-Kodierung
    assert.deepEqual(p.visibleLands(), ['tyrol']);
});

test('localStorage wird nie gelesen oder geschrieben; ohne Hash startet die Seite mit allen Ländern', () => {
    const p = start();
    p.choose('tyrol');
    p.navigate('#wohnzuschuss-noe');
    p.choose('vorarlberg');
    p.choose('');
    assert.deepEqual(p.storageCalls, []);
    const again = start();
    assert.ok(again.allVisible());
    assert.deepEqual(again.storageCalls, []);
});

test('mini-dom deckt die Selektoren des Skripts ab', () => {
    const p = start();
    assert.equal(p.document.querySelector('#wohnbeihilfe .land-block[data-land="tyrol"]').id, 'wb-tyrol');
    assert.equal(p.document.querySelectorAll('[data-land-others]').length, 1);
    assert.equal(sorted(p.visibleLands()).length, KEYS.length);
    assert.equal(p.$('beispiel-tyrol').closest('details.land-details').id, 'det-tyrol');
    assert.equal(p.$('short-tyrol').closest('details.land-details'), null);
});

// ---- Zurück ohne Hash, Deep Links in geschlossene <details class="land-details"> ----

test('Zurück zu URL ohne Hash (hashchange auf leeren Hash) zeigt alle Länder, Auswahl „Alle Länder“, kein Scrollen', () => {
    const ways = [
        p => p.choose('tyrol'),
        p => p.navigate('#land-tyrol'),
        p => { p.navigate('#land-tyrol'); p.navigate('#optionale-angaben'); }
    ];
    for (const select of ways) {
        const p = start();
        select(p);
        assert.deepEqual(p.visibleLands(), ['tyrol']);
        const before = p.scrollCount();
        p.navigate(''); // Browser-Zurück auf berechnungen.html ohne Hash
        assert.ok(p.allVisible(), 'alle Länder sichtbar');
        assert.equal(p.select.value, '', 'Auswahl zeigt „Alle Länder“');
        assert.equal(p.status.textContent, '');
        assert.equal(p.scrollCount(), before, 'kein Scrollen');
        assert.deepEqual(p.openDetails(), []);
    }
    const q = start();
    q.choose('carinthia');
    q.navigate('#'); // nur „#“ wie leer behandeln
    assert.ok(q.allVisible());
});

test('Deep Link beim Laden in geschlossene Details öffnet genau diese Details und scrollt nach load hin', () => {
    const p = start('#beispiel-vienna');
    assert.deepEqual(p.openDetails(), ['det-vienna']);
    assert.equal(p.$('beispiel-vienna').scrolls.length, 0, 'erst nach load');
    p.window.dispatchEvent({ type: 'load' });
    assert.equal(p.$('beispiel-vienna').scrolls.length, 1);
    assert.ok(p.allVisible(), 'Auswahl bleibt „alle“');
    assert.equal(p.select.value, '');
});

test('hashchange zu Anker in geschlossenen Details öffnet sie (auch wenn das Land ausgeblendet war)', () => {
    const p = start();
    p.navigate('#beispiel-salzburg');
    assert.deepEqual(p.openDetails(), ['det-salzburg']);
    assert.equal(p.$('beispiel-salzburg').scrolls.length, 1, 'nach dem Öffnen erneut angesteuert');

    p.choose('tyrol');
    p.navigate('#beispiel-burgenland'); // Burgenland ist ausgeblendet
    assert.deepEqual(p.openDetails(), ['det-burgenland', 'det-salzburg']);
    assert.equal(p.select.value, '');
    assert.ok(p.allVisible());
    assert.equal(p.$('beispiel-burgenland').scrolls.length, 1);

    // bereits offene, sichtbare Details: nichts zu tun, der Browser scrollt selbst
    p.navigate('#beispiel-salzburg');
    assert.equal(p.$('beispiel-salzburg').scrolls.length, 1);

    // Anker im sichtbaren gewählten Land: Details öffnen, Auswahl bleibt
    p.choose('vorarlberg');
    p.navigate('#beispiel-vorarlberg');
    assert.equal(p.select.value, 'vorarlberg');
    assert.ok(p.openDetails().includes('det-vorarlberg'));
});

test('Ziele außerhalb der Details öffnen keine Details (Laden und hashchange)', () => {
    for (const hash of ['#wohnzuschuss-noe', '#short-tyrol', '#wb-salzburg', '#optionale-angaben', '#land-tyrol', '#gibt-es-nicht', '#%E0%A4%A', '']) {
        const p = start(hash);
        p.window.dispatchEvent({ type: 'load' });
        assert.deepEqual(p.openDetails(), [], `Laden ${hash}`);
        const q = start();
        q.choose('tyrol');
        q.navigate(hash);
        assert.deepEqual(q.openDetails(), [], `hashchange ${hash}`);
    }
});
