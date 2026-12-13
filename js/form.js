const FormManager = {
    MONTHS_PER_YEAR: 12,
    WEEKS_PER_YEAR: 52,
    PAYMENTS_PER_YEAR: 14,

    init() {
        document.querySelectorAll('.household-option').forEach(button => {
            button.addEventListener('click', () => {
                this.clearActivePreset();
                UIState.handleStatusToggle(button.dataset.status);
            });
        });

        document.querySelectorAll('[name="incomeMode"]').forEach(radio => {
            radio.addEventListener('change', event => {
                this.clearActivePreset();
                UIState.handleIncomeModeToggle(event.target.value);
            });
        });

        document.querySelectorAll('[name="incomePeriod"]').forEach(radio => {
            radio.addEventListener('change', event => {
                this.clearActivePreset();
                UIState.handlePeriodToggle(event.target.value);
            });
        });

        document.getElementById('addChildBtnTop')?.addEventListener('click', () => {
            this.clearActivePreset();
            ChildrenManager.addChild();
            ChildrenManager.updateChildCount();
            this.calculate();
        });

        document.getElementById('removeChildBtn')?.addEventListener('click', () => {
            this.clearActivePreset();
            ChildrenManager.removeLastChild();
            ChildrenManager.updateChildCount();
            this.calculate();
        });

        document.querySelectorAll('.preset-btn').forEach(button => {
            button.setAttribute('aria-pressed', button.classList.contains('active') ? 'true' : 'false');
            button.addEventListener('click', () => {
                this.applyPreset(button.dataset.preset);
            });
        });

        this.bindSlider('grossIncomeSlider', 'grossIncome');
        this.bindSlider('partnerIncomeSlider', 'partnerIncome');
        this.bindSlider('housingCostSlider', 'housingCost');
        this.bindSlider('apartmentSizeSlider', 'apartmentSize');
        this.bindSlider('hourlyWageSlider', 'hourlyWage');
        this.bindSlider('monthlyHoursSlider', 'monthlyHours');

        document.querySelectorAll('select:not(#housingType), input[type="checkbox"]').forEach(input => {
            input.addEventListener('change', () => {
                this.clearActivePreset();
                this.calculate();
            });
            input.addEventListener('input', () => {
                this.clearActivePreset();
                this.calculate();
            });
        });

        ['betriebskosten', 'annuitaet'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', () => {
                this.clearActivePreset();
                this.calculate();
            });
        });

        document.getElementById('housingType')?.addEventListener('change', event => {
            this.clearActivePreset();
            UIState.updateHousingLabel(event.target.value);
            this.calculate();
        });

        document.getElementById('shareBtn')?.addEventListener('click', event => {
            URLHandler.shareResults(event.currentTarget);
        });

        document.getElementById('heroShareBtn')?.addEventListener('click', event => {
            URLHandler.shareResults(event.currentTarget);
        });

        UIState.initStickyBar();
        UIState.handleStatusToggle(document.getElementById('familyStatus')?.value || 'single', { skipCalculation: true });
        UIState.handleIncomeModeToggle(document.querySelector('[name="incomeMode"]:checked')?.value || 'salary', { skipCalculation: true });
        this.syncDerivedIncomeHint();

        URLHandler.loadFromURL();
        this.calculate();
    },

    bindSlider(sliderId, inputId) {
        const slider = document.getElementById(sliderId);
        const input = document.getElementById(inputId);
        if (!slider || !input) return;

        slider.addEventListener('input', event => {
            this.clearActivePreset();
            input.value = event.target.value;
            this.calculate();
        });

        input.addEventListener('input', event => {
            this.clearActivePreset();
            slider.value = event.target.value;
            this.calculate();
        });
    },

    getSelectedValue(name, fallback) {
        return document.querySelector(`[name="${name}"]:checked`)?.value || fallback;
    },

    weeklyHoursToMonthlyHours(weeklyHours) {
        return Math.round((weeklyHours || 0) * this.WEEKS_PER_YEAR / this.MONTHS_PER_YEAR);
    },

    calculateHourlyIncome(hourlyWage, monthlyHours) {
        const monthlyAverage12 = (hourlyWage || 0) * (monthlyHours || 0);
        const annualGross = monthlyAverage12 * this.MONTHS_PER_YEAR;
        const monthlyGross14 = annualGross / this.PAYMENTS_PER_YEAR;

        return {
            annualGross,
            monthlyGross14,
            monthlyAverage12
        };
    },

    syncDerivedIncomeHint() {
        const hourlyWage = parseFloat(document.getElementById('hourlyWage')?.value) || 0;
        const monthlyHours = parseFloat(document.getElementById('monthlyHours')?.value) || 0;
        const hint = document.getElementById('derivedIncomeHint');
        if (!hint) return;

        const derived = this.calculateHourlyIncome(hourlyWage, monthlyHours);
        const gross14 = this.formatCurrency(derived.monthlyGross14);
        const gross12 = this.formatCurrency(derived.monthlyAverage12);

        hint.textContent = `Monatsdurchschnitt: ${gross12} brutto. Bei 14 Gehältern entspricht das rund ${gross14} je Zahlung.`;
    },

    getFormData() {
        const incomeMode = this.getSelectedValue('incomeMode', 'salary');
        const incomePeriod = this.getSelectedValue('incomePeriod', 'monthly');
        const isYearly = incomePeriod === 'yearly';

        let monthlyGross = parseFloat(document.getElementById('grossIncome')?.value) || 0;
        const partnerInputValue = parseFloat(document.getElementById('partnerIncome')?.value) || 0;
        let partnerIncome = isYearly ? partnerInputValue / 14 : partnerInputValue;

        const hourlyWage = parseFloat(document.getElementById('hourlyWage')?.value) || 0;
        const monthlyHours = parseFloat(document.getElementById('monthlyHours')?.value) || 0;
        const derivedIncome = this.calculateHourlyIncome(hourlyWage, monthlyHours);

        if (incomeMode === 'salary' && isYearly) {
            monthlyGross = monthlyGross / 14;
        }

        if (incomeMode === 'hours') {
            monthlyGross = derivedIncome.monthlyGross14;
        }

        return {
            incomeMode,
            incomePeriod,
            monthlyGross,
            hourlyWage,
            monthlyHours,
            // Wochenstunden nur im Stundenmodus bekannt (im Gehaltsmodus ist das versteckte Stundenfeld ein Standardwert)
            weeklyHours: incomeMode === 'hours' ? monthlyHours * this.MONTHS_PER_YEAR / this.WEEKS_PER_YEAR : undefined,
            derivedMonthlyGross: derivedIncome.monthlyGross14,
            derivedMonthlyAverage: derivedIncome.monthlyAverage12,
            familyStatus: document.getElementById('familyStatus')?.value || 'single',
            partnerIncome,
            childrenAges: ChildrenManager.getChildrenAges(),
            children: ChildrenManager.getChildren(),
            housingType: document.getElementById('housingType')?.value || 'rent',
            monthlyRent: parseFloat(document.getElementById('housingCost')?.value) || 0,
            apartmentSize: parseFloat(document.getElementById('apartmentSize')?.value) || 60,
            federalState: document.getElementById('federalState')?.value || 'vienna',
            wiedereinsteiger: document.getElementById('wiedereinsteiger')?.checked || false,
            ...this.getOptionalHousingData()
        };
    },

    // Optionale Wohn-Felder: Gemeinde nur in Salzburg/Tirol, Betriebskosten nur bei Miete (0 … Miete),
    // Annuität nur bei geförderter Wohnung. Leer/ungültig = '' (Rechnung wie ohne Angabe).
    GEMEINDE_STATES: ['salzburg', 'tyrol'],

    SALZBURG_GEMEINDEN: [
        ['sbg-stadt', 'Stadt Salzburg'],
        ['sbg-stadtgemeinde', 'größere Stadtgemeinde (Bischofshofen, Hallein …)'],
        ['sbg-umland', 'Umlandgemeinde der Stadt Salzburg'],
        ['sbg-sonstige', 'andere Gemeinde in Salzburg']
    ],

    GEMEINDE_HINTS: {
        salzburg: 'Bestimmt die Obergrenze für den Hauptmietzins (12,57 bzw. 11,17 €/m², § 24 S.WFV 2025). Größere Stadtgemeinden: Bischofshofen, Hallein, Neumarkt am Wallersee, Saalfelden am Steinernen Meer, Seekirchen am Wallersee, St. Johann im Pongau, Zell am See. Umlandgemeinden: Bergheim, Hallwang, Koppl, Elsbethen, Anif, Grödig, Wals-Siezenheim.',
        tyrol: 'Bestimmt den Satz je m² der Mietzinsbeihilfe (laut Beihilfenrechner des Landes).'
    },

    // Land-spezifischer Hinweis zur Annuität (sonst der Text aus index.html)
    ANNUITAET_HINTS: {
        lowerAustria: 'Monatliche Rückzahlung (Tilgung und Verzinsung) der Förderungsdarlehen, ohne Betriebskosten – steht auf der Mietvorschreibung bzw. bei der Hausverwaltung. Die Miete selbst ist nicht der Aufwand.',
        salzburg: 'Monatliches Mietentgelt aus Finanzierungsbeitrag/Annuität (Tilgung und Verzinsung der Förderungs- und Baukredite), Erhaltungs- und Verbesserungsbeitrag (EVB) und Rücklage (§ 32 Abs. 2 S.WFG 2025), ohne Betriebskosten, Heizkosten und Umsatzsteuer – steht auf der Vorschreibung.'
    },

    // Felder, die das Land nicht verwendet: Hinweis „wird in … nicht berücksichtigt“ (Zusatz in Klammern, '' = ohne).
    // Betriebskosten wirken in Salzburg, Tirol, Vorarlberg, Kärnten, Burgenland; „geförderte Wohnung“ in Salzburg,
    // Tirol und Niederösterreich (Burgenland: nur Hinweis, Betrag unverändert).
    UNUSED_FIELDS: {
        betriebskosten: { vienna: '', lowerAustria: 'der Aufwand ist dort die Annuität', upperAustria: '', steiermark: '' },
        gefoerdert: { vienna: '', upperAustria: '', steiermark: '', vorarlberg: '', carinthia: '', burgenland: 'nur ein Hinweis im Ergebnis, der Betrag ändert sich nicht' }
    },

    unusedFieldHint(field, state, landName) {
        const table = this.UNUSED_FIELDS[field] || {};
        if (!Object.hasOwn(table, state)) return '';
        const note = table[state];
        return `In ${landName} wird dieses Feld nicht berücksichtigt${note ? ` (${note})` : ''}.`;
    },

    readBetriebskosten() {
        const raw = document.getElementById('betriebskosten')?.value ?? '';
        if (raw === '') return { value: null, invalid: false };
        const value = parseFloat(raw);
        const housingType = document.getElementById('housingType')?.value || 'rent';
        const rent = parseFloat(document.getElementById('housingCost')?.value) || 0;
        if (housingType !== 'rent') return { value: null, invalid: false };
        const valid = Number.isFinite(value) && value >= 0 && value <= rent;
        return { value: valid ? value : null, invalid: !valid };
    },

    getOptionalHousingData() {
        const federalState = document.getElementById('federalState')?.value || 'vienna';
        const gemeinde = this.GEMEINDE_STATES.includes(federalState) ? (document.getElementById('gemeinde')?.value || '') : '';
        const bk = this.readBetriebskosten().value;
        const gefoerdert = document.getElementById('gefoerdert')?.checked || false;
        const annuitaet = parseFloat(document.getElementById('annuitaet')?.value);
        return {
            gemeinde,
            betriebskosten: bk != null ? bk : '',
            gefoerdert,
            annuitaet: gefoerdert && annuitaet > 0 ? annuitaet : ''
        };
    },

    getGemeindeOptions(state) {
        if (state === 'salzburg') return this.SALZBURG_GEMEINDEN;
        if (state === 'tyrol') {
            const rates = (typeof BenefitsCalculator !== 'undefined' && BenefitsCalculator.data?.wohnbeihilfe?.tyrol?.gemeindeRates) || {};
            return Object.keys(rates).sort((a, b) => a.localeCompare(b, 'de-AT')).map(name => [name, name]);
        }
        return [];
    },

    // Gemeinde-Liste passend zum Bundesland füllen (Wert bleibt, wenn er im neuen Land existiert)
    syncGemeindeOptions() {
        const select = document.getElementById('gemeinde');
        const group = document.getElementById('gemeindeGroup');
        if (!select) return;
        const state = document.getElementById('federalState')?.value || 'vienna';
        const visible = this.GEMEINDE_STATES.includes(state);
        if (group) group.style.display = visible ? '' : 'none';
        if (select.dataset.state === state) return;
        select.dataset.state = state;
        const current = select.value;
        const options = this.getGemeindeOptions(state);
        select.replaceChildren(new Option('keine Angabe', ''), ...options.map(([value, label]) => new Option(label, value)));
        select.value = options.some(([value]) => value === current) ? current : '';
        const hint = document.getElementById('gemeindeHint');
        if (hint && this.GEMEINDE_HINTS[state]) hint.textContent = this.GEMEINDE_HINTS[state];
    },

    syncOptionalHousingUI() {
        const housingType = document.getElementById('housingType')?.value || 'rent';
        const bkGroup = document.getElementById('betriebskostenGroup');
        if (bkGroup) bkGroup.style.display = housingType === 'rent' ? '' : 'none';
        const { invalid } = this.readBetriebskosten();
        const bkInput = document.getElementById('betriebskosten');
        const bkError = document.getElementById('betriebskostenError');
        if (bkInput) bkInput.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        if (bkError) bkError.style.display = invalid ? '' : 'none';
        const annGroup = document.getElementById('annuitaetGroup');
        if (annGroup) annGroup.style.display = document.getElementById('gefoerdert')?.checked ? '' : 'none';
        const annHint = document.getElementById('annuitaetHint');
        if (annHint) {
            if (annHint.dataset.defaultHint == null) annHint.dataset.defaultHint = annHint.textContent;
            const state = document.getElementById('federalState')?.value || 'vienna';
            const text = this.ANNUITAET_HINTS[state] || annHint.dataset.defaultHint;
            if (annHint.textContent !== text) annHint.textContent = text;
        }
        const stateSelect = document.getElementById('federalState');
        const landName = stateSelect?.selectedOptions?.[0]?.text || '';
        for (const [field, id] of [['betriebskosten', 'betriebskostenUnused'], ['gefoerdert', 'gefoerdertUnused']]) {
            const el = document.getElementById(id);
            if (!el) continue;
            const text = this.unusedFieldHint(field, stateSelect?.value || 'vienna', landName);
            if (el.textContent !== text) el.textContent = text;
            el.style.display = text ? '' : 'none';
        }
    },

    resetOptionalHousingFields() {
        this.setInputValue('gemeinde', '');
        this.setInputValue('betriebskosten', '');
        this.setInputValue('annuitaet', '');
        const gefoerdert = document.getElementById('gefoerdert');
        if (gefoerdert) gefoerdert.checked = false;
    },

    calculate() {
        this.syncDerivedIncomeHint();
        if (typeof URLHandler !== 'undefined') {
            URLHandler.setShareStatus('');
        }

        this.syncGemeindeOptions();
        this.syncOptionalHousingUI();
        const formData = this.getFormData();
        if (formData.incomeMode === 'hours') {
            this.setInputValue('grossIncome', Math.round(formData.monthlyGross));
            this.setInputValue('grossIncomeSlider', Math.round(formData.monthlyGross));
        }
        const taxResult = TaxCalculator.calculateMonthlyNet(formData.monthlyGross, { federalState: formData.federalState });

        let partnerTaxResult = null;
        // Anzeige (Hero + Breakdown): echtes laufendes Netto wie auf der
        // Lohnabrechnung, konsistent mit der Chart-Monatsansicht.
        let combinedMonthlyNet = taxResult.netLaufend;

        if (formData.familyStatus === 'married' && formData.partnerIncome > 0) {
            partnerTaxResult = TaxCalculator.calculateMonthlyNet(formData.partnerIncome, { federalState: formData.federalState });
            combinedMonthlyNet = taxResult.netLaufend + partnerTaxResult.netLaufend;
        }

        const benefits = BenefitsCalculator.calculateAllBenefits({
            ...formData,
            monthlyNet: taxResult.netLaufend,
            partnerNetIncome: partnerTaxResult ? partnerTaxResult.netLaufend : 0,
            combinedMonthlyNet,
            annualTax: taxResult.annualTax,
            annualTaxLaufend: taxResult.annualTaxLaufend,
            tariffTax: taxResult.tariffTax,
            ...BenefitsCalculator.incomeFacts(taxResult, partnerTaxResult)
        });

        document.getElementById('disposableIncome').textContent = this.formatCurrency(benefits.disposableIncome);
        document.getElementById('totalHousehold').textContent = this.formatCurrency(benefits.totalHouseholdIncome);
        document.getElementById('netIncome').textContent = this.formatCurrency(benefits.trueNetIncome);
        document.getElementById('totalBenefits').textContent = this.formatCurrency(benefits.totalMonthlyBenefits);

        this.renderLandNote(formData.federalState, benefits);
        this.renderBreakdown(formData, taxResult, benefits, partnerTaxResult);
        ChartManager.createChart('incomeChart', formData, formData.monthlyGross);
        RecommendationsManager.generateRecommendations(formData, taxResult, benefits);
        UIState.updateStickyBar(benefits.disposableIncome, benefits.totalHouseholdIncome, benefits.totalMonthlyBenefits);
    },

    renderLandNote(state, benefits) {
        const el = document.getElementById('landNote');
        if (!el || typeof BenefitsCalculator.getLandNote !== 'function') return;
        const note = BenefitsCalculator.getLandNote(state, benefits);
        el.replaceChildren();
        const strong = document.createElement('strong');
        strong.textContent = `Werte ${note.name}` + (note.stand ? ` (Stand ${note.stand.split('-').reverse().join('.')})` : '') + ': ';
        el.append(strong);
        note.items.forEach((item, i) => {
            if (i > 0) el.append(' · ');
            const span = document.createElement('span');
            span.className = item.status === 'belegt' ? 'land-ok' : 'land-unchecked';
            span.textContent = `${item.title}: ${item.label}`;
            el.append(span);
        });
        el.append(' ');
        const link = document.createElement('a');
        link.href = 'berechnungen.html#laender';
        link.textContent = 'Quellen je Land';
        el.append(link);
        el.classList.toggle('has-unchecked', note.ungeprueft);
    },

    renderBreakdown(formData, taxResult, benefits, partnerTaxResult = null) {
        const container = document.getElementById('breakdownTable');
        if (!container) return;

        const CLR = {
            brutto: '#1a4480',
            netto: '#1d9bf0',
            steuern: '#dc2626',
            steuerentlastung: '#60b4f8',
            familienbeihilfe: '#4f46e5',
            sozialhilfe: '#ef4444',
            wohnbeihilfe: '#f59e0b',
            kinderbetreuung: '#f97316',
            wohnkosten: '#f87171',
            wasBleibt: '#16a34a'
        };

        const hasPartner = !!partnerTaxResult && formData.partnerIncome > 0;
        const rows = [];

        if (formData.incomeMode === 'hours') {
            rows.push({
                label: `Arbeitszeit (${formData.hourlyWage.toFixed(1)} €/Stunde, ${Math.round(formData.monthlyHours)} Std./Monat)`,
                value: formData.monthlyGross,
                color: CLR.brutto,
                info: 'auf 14 Gehälter umgerechnet'
            });
        }

        rows.push({
            label: hasPartner ? 'Bruttoeinkommen (Person 1)' : 'Bruttoeinkommen',
            value: formData.monthlyGross,
            color: CLR.brutto
        });
        rows.push({
            label: hasPartner ? 'Sozialversicherung (Person 1)' : 'Sozialversicherung',
            value: -taxResult.socialSecurity.total,
            color: CLR.steuern,
            negative: true
        });
        rows.push({
            label: hasPartner ? 'Lohnsteuer (Person 1)' : 'Lohnsteuer',
            value: -taxResult.monthlyTaxLaufend,
            color: CLR.steuern,
            negative: true
        });

        if (hasPartner) {
            rows.push({
                label: 'Bruttoeinkommen (Partner:in)',
                value: formData.partnerIncome,
                color: CLR.brutto
            });
            rows.push({
                label: 'Sozialversicherung (Partner:in)',
                value: -partnerTaxResult.socialSecurity.total,
                color: CLR.steuern,
                negative: true
            });
            rows.push({
                label: 'Lohnsteuer (Partner:in)',
                value: -partnerTaxResult.monthlyTaxLaufend,
                color: CLR.steuern,
                negative: true
            });
        }

        if (benefits.avab.annualCredit > 0) {
            rows.push({
                label: benefits.avab.type || 'Alleinverdiener-/Alleinerzieherabsetzbetrag',
                value: benefits.avab.annualCredit / 12,
                color: CLR.steuerentlastung
            });
        }

        if (benefits.familienbonus.usedBonus > 0) {
            rows.push({
                label: 'Familienbonus Plus (genutzt)',
                value: benefits.familienbonus.usedBonus / 12,
                color: CLR.steuerentlastung
            });
        }

        rows.push({
            label: hasPartner ? 'Netto & Steuergutschriften (Haushalt)' : 'Netto & Steuergutschriften',
            value: benefits.trueNetIncome,
            color: CLR.netto,
            isSubtotal: true
        });

        if (benefits.familienbeihilfe.total > 0) {
            rows.push({
                label: `Familienbeihilfe (${benefits.familienbeihilfe.numChildren} Kind${benefits.familienbeihilfe.numChildren > 1 ? 'er' : ''})`,
                value: benefits.familienbeihilfe.total,
                color: CLR.familienbeihilfe
            });
        }

        if (benefits.familienbonus.monthlyKindermehrbetrag > 0) {
            rows.push({
                label: 'Kindermehrbetrag',
                value: benefits.familienbonus.monthlyKindermehrbetrag,
                color: CLR.familienbeihilfe
            });
        }

        if (benefits.sozialhilfe.amount > 0) {
            rows.push({
                label: 'Sozialhilfe/Mindestsicherung',
                value: benefits.sozialhilfe.amount,
                color: CLR.sozialhilfe
            });
        }

        if (benefits.wohnbeihilfe.amount > 0) {
            const stateNames = {
                vienna: 'Wien',
                steiermark: 'Steiermark',
                upperAustria: 'Oberösterreich',
                lowerAustria: 'Niederösterreich',
                salzburg: 'Salzburg',
                tyrol: 'Tirol',
                vorarlberg: 'Vorarlberg',
                carinthia: 'Kärnten',
                burgenland: 'Burgenland'
            };
            const stateName = stateNames[formData.federalState] || formData.federalState;
            const label = formData.federalState === 'steiermark' ? 'Wohnunterstützung' : 'Wohnbeihilfe';
            const variant = benefits.wohnbeihilfe.variant === 'gefoerdert' ? ' – geförderte Wohnung' : '';
            // Niederösterreich: eigener Programmname („Wohnzuschuss Modell 2009 (Niederösterreich)“)
            const rowLabel = formData.federalState === 'lowerAustria' && benefits.wohnbeihilfe.programName
                ? `${benefits.wohnbeihilfe.programName} (${stateName})`
                : `${label}${variant} (${stateName})`;
            rows.push({
                label: rowLabel,
                value: benefits.wohnbeihilfe.amount,
                color: CLR.wohnbeihilfe,
                info: benefits.wohnbeihilfe.warning || undefined
            });
        }

        if (benefits.childcareCosts?.total > 0) {
            rows.push({
                label: `Kinderbetreuung (${benefits.childcareCosts.breakdown.length} Kind${benefits.childcareCosts.breakdown.length > 1 ? 'er' : ''})`,
                value: -benefits.childcareCosts.total,
                color: CLR.kinderbetreuung,
                negative: true
            });
        }

        rows.push({
            label: 'Haushaltskasse gesamt',
            value: benefits.totalHouseholdIncome,
            color: CLR.netto,
            isTotal: true
        });

        if (benefits.housingCost > 0) {
            rows.push({
                label: 'Wohnkosten (Miete/Kredit)',
                value: -benefits.housingCost,
                color: CLR.wohnkosten,
                negative: true
            });
        }

        rows.push({
            label: 'Was bleibt (frei verfügbar)',
            value: benefits.disposableIncome,
            color: CLR.wasBleibt,
            isTotal: true,
            highlight: true
        });

        const groupLabels = {
            income: 'Einkommen',
            transfers: 'Transfers',
            costs: 'Fixkosten',
            result: 'Endbetrag'
        };
        const groupOrder = ['income', 'transfers', 'costs', 'result'];
        const inferGroup = row => {
            if (row.highlight || row.label.includes('Haushaltskasse')) return 'result';
            if (
                row.label.includes('Familienbeihilfe') ||
                row.label.includes('Familienbonus') ||
                row.label.includes('Kindermehrbetrag') ||
                row.label.includes('Sozialhilfe') ||
                row.label.includes('Wohnbeihilfe') ||
                row.label.includes('Wohnunterstützung')
            ) {
                return 'transfers';
            }
            if (row.label.includes('Wohnkosten') || row.label.includes('Kinderbetreuung')) return 'costs';
            return 'income';
        };

        container.innerHTML = groupOrder.map(group => {
            const groupRows = rows.filter(row => inferGroup(row) === group);
            if (!groupRows.length) return '';

            return `
                <div class="breakdown-group">
                    <div class="breakdown-group-title">${groupLabels[group]}</div>
                    ${groupRows.map(row => `
                        <div class="breakdown-row ${row.negative ? 'negative' : ''} ${row.isTotal ? 'total' : ''} ${row.highlight ? 'highlight' : ''}"
                             style="--row-color: ${row.color}">
                            <span class="row-label">
                                <span class="row-icon" style="background: ${row.color}"></span>
                                ${row.label}${row.info ? ` <small>${row.info}</small>` : ''}
                            </span>
                            <span class="row-value">${this.formatCurrency(row.value)}</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }).join('');
    },

    applyPreset(presetId) {
        const preset = ScenarioPresets.getPreset(presetId);
        if (!preset) return;

        document.querySelectorAll('.preset-btn').forEach(button => {
            const active = button.dataset.preset === presetId;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        this.setShareButtonMode('preset');

        const values = preset.values;
        const derivedPresetGross = values.incomeMode === 'hours'
            ? this.calculateHourlyIncome(values.hourlyWage || 0, values.monthlyHours || this.weeklyHoursToMonthlyHours(values.weeklyHours || 0)).monthlyGross14
            : (values.monthlyGross || 0);
        const presetMonthlyHours = values.monthlyHours || this.weeklyHoursToMonthlyHours(values.weeklyHours || 0);

        UIState.handleStatusToggle(values.familyStatus, { skipCalculation: true });
        this.setRadioValue('incomeMode', values.incomeMode || 'salary');
        UIState.handleIncomeModeToggle(values.incomeMode || 'salary', { skipCalculation: true });
        this.setRadioValue('incomePeriod', 'monthly');
        document.getElementById('grossIncome').dataset.period = 'monthly';
        document.getElementById('partnerIncome').dataset.period = 'monthly';
        document.getElementById('periodLabel1').textContent = 'monatlich';
        document.getElementById('periodLabel2').textContent = 'monatlich';
        document.getElementById('incomeSuffix1').textContent = '€/Monat';
        document.getElementById('incomeSuffix2').textContent = '€/Monat';
        const periodHint = document.getElementById('incomePeriodHint');
        if (periodHint) periodHint.textContent = 'Monatsbrutto je Zahlung bei 14 Gehältern/Jahr.';
        ['grossIncomeSlider', 'partnerIncomeSlider'].forEach(id => {
            const slider = document.getElementById(id);
            if (!slider) return;
            slider.max = 10000;
            slider.step = 100;
        });

        this.setInputValue('grossIncome', Math.round(derivedPresetGross));
        this.setInputValue('grossIncomeSlider', Math.round(derivedPresetGross));
        this.setInputValue('hourlyWage', values.hourlyWage || 0);
        this.setInputValue('hourlyWageSlider', values.hourlyWage || 0);
        this.setInputValue('monthlyHours', presetMonthlyHours);
        this.setInputValue('monthlyHoursSlider', presetMonthlyHours);
        this.setInputValue('partnerIncome', values.partnerIncome || 0);
        this.setInputValue('partnerIncomeSlider', values.partnerIncome || 0);
        this.setInputValue('housingCost', values.monthlyRent || 0);
        this.setInputValue('housingCostSlider', values.monthlyRent || 0);
        this.setInputValue('apartmentSize', values.apartmentSize || 60);
        this.setInputValue('apartmentSizeSlider', values.apartmentSize || 60);

        const housingType = document.getElementById('housingType');
        if (housingType) housingType.value = values.housingType || 'rent';

        const federalState = document.getElementById('federalState');
        if (federalState) federalState.value = values.federalState || 'vienna';

        const wiedereinsteiger = document.getElementById('wiedereinsteiger');
        if (wiedereinsteiger) wiedereinsteiger.checked = !!values.wiedereinsteiger;
        this.resetOptionalHousingFields();

        UIState.updateHousingLabel(values.housingType || 'rent');
        ChildrenManager.setChildren(values.children || []);
        this.syncDerivedIncomeHint();
        this.calculate();
    },

    clearActivePreset() {
        const activePreset = document.querySelector('.preset-btn.active');
        if (!activePreset) return;

        document.querySelectorAll('.preset-btn').forEach(button => {
            button.classList.remove('active');
            button.setAttribute('aria-pressed', 'false');
        });
        this.setShareButtonMode('scenario');
    },

    setShareButtonMode(mode) {
        const button = document.getElementById('heroShareBtn');
        const label = button?.querySelector('span');
        if (!button || !label) return;

        const text = mode === 'preset' ? 'Preset teilen' : 'Szenario teilen';
        label.textContent = text;
        button.setAttribute('aria-label', `Aktuelles ${mode === 'preset' ? 'Preset' : 'Szenario'} als Link teilen`);
    },

    setRadioValue(name, value) {
        document.querySelectorAll(`[name="${name}"]`).forEach(radio => {
            radio.checked = radio.value === value;
        });
    },

    setInputValue(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.value = value;
        }
    },

    formatCurrency(value) {
        return new Intl.NumberFormat('de-AT', {
            style: 'currency',
            currency: 'EUR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(Math.round(value));
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = FormManager;
}
