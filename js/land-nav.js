/* ===========================
   was-bleibt.at - Bundesland-Auswahl auf berechnungen.html
   Progressive Enhancement: Ohne JavaScript bleibt die Leiste [hidden] und alle
   Inhalte sind sichtbar. Mit JavaScript blendet die Auswahl alle Elemente mit
   data-land eines anderen Landes per hidden-Attribut aus.
   Deep Links: #land-<key> (z. B. #land-tyrol) wählt das Land. Andere Anker
   behalten die Auswahl, solange das Ziel sichtbar ist; liegt es in einem
   ausgeblendeten Bereich, wird die Auswahl aufgehoben. Liegt ein Ziel in
   geschlossenen <details class="land-details">, werden diese geöffnet.
   Zurück zu einer URL ohne Hash zeigt wieder alle Länder.
   Die Auswahl wird nicht gespeichert: ohne Hash zeigt die Seite alle Länder.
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

    /** Element zum Hash (#id), sonst null; ungültige Prozent-Kodierung wird roh genommen. */
    function hashTarget(hash) {
        var id = (hash || '').slice(1);
        if (!id) return null;
        try {
            id = decodeURIComponent(id);
        } catch (e) { /* roh verwenden */ }
        return document.getElementById(id);
    }

    /** Öffnet die geschlossenen <details class="land-details"> um `el` (Deep Link in die Details). */
    function openDetailsAround(el) {
        var d = el && el.closest ? el.closest('details.land-details') : null;
        var opened = false;
        while (d) {
            if (!d.hasAttribute('open')) {
                d.setAttribute('open', '');
                opened = true;
            }
            d = d.parentNode && d.parentNode.closest ? d.parentNode.closest('details.land-details') : null;
        }
        return opened;
    }

    select.addEventListener('change', function () {
        var key = isKey(select.value) ? select.value : '';
        show(key);
        if (window.history && window.history.replaceState) {
            window.history.replaceState(window.history.state, '', key ? '#land-' + key : urlWithoutHash());
        }
        if (key) scrollToEl(wohnbeihilfeBlock(key));
    });

    window.addEventListener('hashchange', function () {
        var hash = window.location.hash;
        // Zurück zu einer URL ohne Hash (bzw. nur „#“): wieder alle Länder, ohne zu scrollen
        if (hash === '' || hash === '#') {
            show('');
            return;
        }
        var key = landFromHash(hash);
        if (key) {
            show(key);
            scrollToEl(wohnbeihilfeBlock(key));
            return;
        }
        // ungültiger Land-Hash (z. B. #land-foo): wie bisher alles zeigen
        if (/^#land-/.test(hash)) {
            show('');
            return;
        }
        // anderer Anker: liegt das Ziel in geschlossenen Details, diese öffnen.
        // Auswahl nur aufheben, wenn das Ziel ausgeblendet ist. In beiden Fällen
        // das Ziel danach erneut ansteuern; sonst scrollt der Browser selbst.
        var target = hashTarget(hash);
        if (!target) return;
        var opened = openDetailsAround(target);
        var hiddenTarget = !!select.value && !!target.closest('[hidden]');
        if (hiddenTarget) show('');
        if (opened || hiddenTarget) target.scrollIntoView(true);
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
    } else {
        // Deep Link in geschlossene Details (z. B. #beispiel-wohnbeihilfe-wien): öffnen und nach dem Laden hinscrollen
        var initialTarget = hashTarget(window.location.hash);
        if (openDetailsAround(initialTarget)) {
            window.addEventListener('load', function () {
                initialTarget.scrollIntoView(true);
            });
        }
    }
}());
