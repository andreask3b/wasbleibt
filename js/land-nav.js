/* ===========================
   was-bleibt.at - Bundesland-Auswahl auf berechnungen.html
   Progressive Enhancement: Ohne JavaScript bleibt die Leiste [hidden] und alle
   Inhalte sind sichtbar. Mit JavaScript blendet die Auswahl alle Elemente mit
   data-land eines anderen Landes per hidden-Attribut aus.
   Deep Links: #land-<key> (z. B. #land-tyrol) wählt das Land; andere Anker
   zeigen alles und scrollen wie gewohnt.
   =========================== */
(function () {
    'use strict';

    var NAMES = {
        vienna: 'Wien',
        burgenland: 'Burgenland',
        carinthia: 'Kärnten',
        lowerAustria: 'Niederösterreich',
        upperAustria: 'Oberösterreich',
        salzburg: 'Salzburg',
        steiermark: 'Steiermark',
        tyrol: 'Tirol',
        vorarlberg: 'Vorarlberg'
    };
    var STORAGE_KEY = 'wasbleibt.landNav';

    var nav = document.getElementById('landNav');
    var select = document.getElementById('landNavSelect');
    var status = document.getElementById('landNavStatus');
    if (!nav || !select) return;

    var landEls = document.querySelectorAll('[data-land]');
    var othersEls = document.querySelectorAll('[data-land-others]');

    function isKey(key) {
        return Object.prototype.hasOwnProperty.call(NAMES, key);
    }

    function landFromHash(hash) {
        var m = /^#land-([A-Za-z]+)$/.exec(hash || '');
        return m && isKey(m[1]) ? m[1] : '';
    }

    function reducedMotion() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function scrollToEl(el) {
        if (!el) return;
        try {
            el.scrollIntoView({ behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start' });
        } catch (e) {
            el.scrollIntoView(true);
        }
    }

    function save(key) {
        try {
            if (key) window.localStorage.setItem(STORAGE_KEY, key);
            else window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) { /* Speicher nicht verfügbar: ignorieren */ }
    }

    function load() {
        try {
            var key = window.localStorage.getItem(STORAGE_KEY);
            return isKey(key) ? key : '';
        } catch (e) {
            return '';
        }
    }

    /** Zeigt nur das Land `key` (leer = alle). */
    function show(key) {
        var i;
        for (i = 0; i < landEls.length; i++) {
            landEls[i].hidden = !!key && landEls[i].getAttribute('data-land') !== key;
        }
        // „Die übrigen Bundesländer“ (Sozialhilfe) hat für Wien keinen Inhalt
        for (i = 0; i < othersEls.length; i++) {
            othersEls[i].hidden = key === 'vienna';
        }
        select.value = key;
        if (status) status.textContent = key ? 'Angezeigt: ' + NAMES[key] + ' (andere Bundesländer ausgeblendet)' : '';
    }

    function wohnbeihilfeBlock(key) {
        return document.querySelector('#wohnbeihilfe .land-block[data-land="' + key + '"]');
    }

    function urlWithoutHash() {
        return window.location.pathname + window.location.search;
    }

    select.addEventListener('change', function () {
        var key = isKey(select.value) ? select.value : '';
        show(key);
        save(key);
        if (window.history && window.history.replaceState) {
            window.history.replaceState(window.history.state, '', key ? '#land-' + key : urlWithoutHash());
        }
        if (key) scrollToEl(wohnbeihilfeBlock(key));
    });

    window.addEventListener('hashchange', function () {
        var key = landFromHash(window.location.hash);
        if (key) {
            show(key);
            scrollToEl(wohnbeihilfeBlock(key));
            return;
        }
        // anderer Anker: alles zeigen, damit das Ziel sichtbar ist, und es danach erneut ansteuern
        var wasFiltered = !!select.value;
        show('');
        var id = '';
        try {
            id = decodeURIComponent(window.location.hash.slice(1));
        } catch (e) {
            id = window.location.hash.slice(1);
        }
        var target = id && document.getElementById(id);
        if (target && wasFiltered) target.scrollIntoView(true);
    });

    // Start
    nav.hidden = false;
    var initial = landFromHash(window.location.hash);
    if (initial) {
        show(initial);
        // nach dem nativen Sprung zum Anker (z. B. Tabellenzeile #land-tyrol) zum Wohnbeihilfe-Block
        window.addEventListener('load', function () {
            if (select.value === initial) scrollToEl(wohnbeihilfeBlock(initial));
        });
    } else if (!window.location.hash) {
        var stored = load();
        if (stored) show(stored);
    }
}());
