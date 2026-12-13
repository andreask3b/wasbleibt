/**
 * Austrian Social Benefits Calculator — Rechenstand 2026
 * Familienbeihilfe, Familienbonus Plus, AVAB/AEAB, Kindermehrbetrag,
 * Wohnbeihilfe, Sozialhilfe/Mindestsicherung (Wien), Kinderbetreuung.
 *
 * All amounts live in js/data/benefits-data.json (with source URL and
 * verification status per block). Browser: fetched via loadData().
 * Node (tests): the JSON is loaded synchronously on require().
 */

const BenefitsCalculator = {
    // Data will be loaded from JSON
    data: null,
    dataLoaded: false,

    /**
     * Initialize by loading benefit data from JSON
     * @returns {Promise} Resolves when data is loaded
     */
    async loadData() {
        if (this.dataLoaded) return;

        try {
            const response = await fetch('js/data/benefits-data.json');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.data = await response.json();
            this.dataLoaded = true;
        } catch (error) {
            console.error('Failed to load benefits data:', error);
            // Fallback to inline defaults if JSON fails
            this.loadFallbackData();
        }
    },

    /**
     * Fallback data if JSON loading fails (2026 values, same sources as the JSON).
     * Mietbeihilfe/Wohnbeihilfe are not available in fallback mode.
     */
    loadFallbackData() {
        this.data = {
            year: 2026,
            familienbeihilfe: { age0to2: 138.40, age3to9: 148.00, age10to18: 171.80, age19plus: 200.40 },
            kinderabsetzbetrag: 70.90,
            siblingBonus: { "2": 8.60, "3": 21.10, "4": 32.10, "5": 38.90, "6": 43.40, "7": 63.10 },
            familienbonusPlus: { under18: 2000, over18: 700 },
            kindermehrbetrag: 700,
            alleinverdiener: { oneChild: 612, twoChildren: 828, additionalChild: 273, partnerIncomeLimit: 7411 },
            sozialhilfe: {
                single: 1229.89, singleHousingBase: 307.47,
                couple: 1721.84, couplePerPersonHousingBase: 215.23,
                childSupplement: 332.07, childHousingBase: 83.02,
                wiedereinsteigerFreibetragRate: 0.35
            },
            wohnbeihilfe: {},
            childcareCosts: {}
        };
        this.dataLoaded = true;
    },

    /**
     * Use an already parsed data object (Node/tests).
     */
    setData(data) {
        this.data = data;
        this.dataLoaded = true;
    },

    // Getter shortcuts for data access
    get FAMILIENBEIHILFE() { return this.data?.familienbeihilfe || {}; },
    get KINDERABSETZBETRAG() { return this.data?.kinderabsetzbetrag ?? 70.90; },
    get SIBLING_BONUS() { return this.data?.siblingBonus || {}; },
    get FAMILIENBONUS_PLUS() { return this.data?.familienbonusPlus || {}; },
    get KINDERMEHRBETRAG() { return this.data?.kindermehrbetrag ?? 700; },
    get ALLEINVERDIENER() { return this.data?.alleinverdiener || {}; },
    get SOZIALHILFE() { return this.data?.sozialhilfe || {}; },
    get CHILDCARE_COSTS() { return this.data?.childcareCosts || {}; },

    /**
     * Get Wohnbeihilfe config for a specific state
     */
    getWohnbeihilfeConfig(state) {
        return this.data?.wohnbeihilfe?.[state] || null;
    },

    /**
     * Get Familienbeihilfe amount based on child age
     * @param {number} age - Child's age
     * @returns {number} Monthly amount
     */
    getFamilienbeihilfeByAge(age) {
        const fb = this.FAMILIENBEIHILFE;
        if (age < 3) return fb.age0to2;
        if (age < 10) return fb.age3to9;
        if (age < 19) return fb.age10to18;
        return fb.age19plus;
    },

    /**
     * Calculate total Familienbeihilfe for all children
     * @param {Array<number>} childrenAges - Array of children's ages
     * @returns {object} Monthly breakdown
     */
    calculateFamilienbeihilfe(childrenAges) {
        if (!childrenAges || childrenAges.length === 0) {
            return { baseAmount: 0, kinderabsetzbetrag: 0, siblingBonus: 0, total: 0, perChild: [] };
        }

        const numChildren = childrenAges.length;
        let baseAmount = 0;
        const perChild = [];

        for (const age of childrenAges) {
            const amount = this.getFamilienbeihilfeByAge(age);
            baseAmount += amount;
            perChild.push({ age: age, baseAmount: amount, kinderabsetzbetrag: this.KINDERABSETZBETRAG });
        }

        const kinderabsetzbetrag = this.KINDERABSETZBETRAG * numChildren;

        let siblingBonus = 0;
        if (numChildren >= 2) {
            const bonusRate = numChildren >= 7 ? this.SIBLING_BONUS["7"] : this.SIBLING_BONUS[numChildren.toString()];
            siblingBonus = (bonusRate || 0) * numChildren;
        }

        return {
            baseAmount: baseAmount,
            kinderabsetzbetrag: kinderabsetzbetrag,
            siblingBonus: siblingBonus,
            total: baseAmount + kinderabsetzbetrag + siblingBonus,
            perChild: perChild,
            numChildren: numChildren
        };
    },

    /**
     * Calculate Familienbonus Plus (§ 33 Abs. 3a EStG) and Kindermehrbetrag (§ 33 Abs. 7 EStG)
     * @param {Array<number>} childrenAges
     * @param {number} taxLiability - annual Lohnsteuer on the laufender Bezug after VAB
     *                                (FB+ reduces this tax; it does not reduce the 6 % tax on 13./14.)
     * @param {object} kmb - { tariffTax: Tarif-Einkommensteuer vor Absetzbeträgen, eligible: AVAB/AEAB-Anspruch und Erwerbseinkünfte }
     */
    calculateFamilienbonusPlus(childrenAges, taxLiability, kmb = {}) {
        if (!childrenAges || childrenAges.length === 0) {
            return { maxBonus: 0, usedBonus: 0, remainingTax: taxLiability, kindermehrbetrag: 0, monthlyKindermehrbetrag: 0 };
        }

        let maxBonus = 0;
        for (const age of childrenAges) {
            maxBonus += age < 18 ? this.FAMILIENBONUS_PLUS.under18 : this.FAMILIENBONUS_PLUS.over18;
        }

        const usedBonus = Math.min(maxBonus, Math.max(0, taxLiability));
        const remainingTax = Math.max(0, taxLiability - usedBonus);

        // Kindermehrbetrag 2026 (§ 33 Abs. 7 EStG): Differenz zwischen 700 € je Kind
        // und der Tarif-Einkommensteuer (vor Absetzbeträgen). Voraussetzung u. a.:
        // Erwerbseinkünfte an mind. 30 Tagen und Anspruch auf AVAB/AEAB.
        // Vereinfachung: Variante "Partner:in ebenfalls geringes Einkommen" ist nicht modelliert.
        const numChildren = childrenAges.length;
        const tariffTax = kmb.tariffTax ?? taxLiability;
        const kindermehrbetrag = kmb.eligible
            ? Math.max(0, this.KINDERMEHRBETRAG * numChildren - Math.max(0, tariffTax))
            : 0;

        return {
            maxBonus,
            usedBonus,
            remainingTax,
            kindermehrbetrag,
            monthlyKindermehrbetrag: kindermehrbetrag / 12
        };
    },

    /**
     * Calculate Alleinverdiener or Alleinerzieherabsetzbetrag
     */
    calculateAlleinverdienerAbsetzbetrag(status, numChildren, partnerIncome = 0) {
        if (numChildren === 0) {
            return { annualCredit: 0, monthlyCredit: 0, eligible: false };
        }

        const av = this.ALLEINVERDIENER;

        const calculateCredit = () => {
            let credit = 0;
            if (numChildren >= 1) credit = av.oneChild;
            if (numChildren >= 2) credit = av.twoChildren;
            if (numChildren > 2) credit += (numChildren - 2) * av.additionalChild;
            return credit;
        };

        if (status === 'singleParent') {
            return {
                annualCredit: calculateCredit(),
                monthlyCredit: calculateCredit() / 12,
                eligible: true,
                type: 'Alleinerzieherabsetzbetrag'
            };
        }

        if (status === 'married' && partnerIncome <= av.partnerIncomeLimit) {
            return {
                annualCredit: calculateCredit(),
                monthlyCredit: calculateCredit() / 12,
                eligible: true,
                type: 'Alleinverdienerabsetzbetrag'
            };
        }

        return { annualCredit: 0, monthlyCredit: 0, eligible: false };
    },

    /**
     * Wohnbeihilfe Wien nach dem Wiener Wohnbeihilfegesetz (WrWbG, LGBl. für Wien Nr. 65/2025)
     * https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrW&Gesetzesnummer=20000697
     *
     * - Mindesthaushaltseinkommen (§ 4 Abs. 2/3) und Höchsthaushaltseinkommen (§ 4 Abs. 4)
     * - angemessene Nutzfläche 60 m² + 15 m² (2. Person) + 10 m² je weitere Person (§ 6 Abs. 1)
     * - anrechenbarer Wohnungsaufwand höchstens Richtwert + Betriebskostenpauschale je m² (§ 6 Abs. 4)
     * - zumutbarer Wohnungsaufwand: Nullzumutbarkeitsgrenze + Zumutbarkeitsstufen 50/70/90/100 % (§ 7 Abs. 7)
     * - Wohnbeihilfe = anrechenbarer − zumutbarer Wohnungsaufwand, nicht unter 5 € (§ 8)
     * Einkommen: laufendes Haushaltsnetto, Sonderzahlungen und FB/KAB/FB+ zählen nicht (§ 7 Abs. 2).
     */
    calculateWohnbeihilfeVienna(params) {
        const { householdSize, monthlyNetIncome, monthlyRent, apartmentSize } = params;
        const config = this.getWohnbeihilfeConfig('vienna');
        if (!config) return { eligible: false, amount: 0, reason: 'Keine Daten für Wien' };

        const ms = config.mindeststandard;
        const members = Math.max(1, householdSize);

        // angemessene Wohnnutzfläche (§ 6 Abs. 1)
        const as = config.appropriateSize;
        const appropriateSize = as.first + (members >= 2 ? as.second : 0) + Math.max(0, members - 2) * as.further;

        // Nullzumutbarkeitsgrenze (§ 7 Abs. 7)
        const nz = config.nullzumutbarkeitPct;
        const zeroLimit = ms * (nz.first + (members >= 2 ? nz.second : 0) + Math.max(0, members - 2) * nz.further);
        const stage = Math.ceil(ms * config.stagePct);

        // Höchsthaushaltseinkommen (§ 4 Abs. 4)
        const incomeLimit = zeroLimit + ms * config.maxIncomeExtraPct + appropriateSize * config.maxRatePerSqm;

        const minIncome = this.getViennaWohnbeihilfeMinIncome(params);
        if (minIncome > 0 && monthlyNetIncome < minIncome) {
            return { eligible: false, reason: 'Einkommen unter dem Mindesthaushaltseinkommen (§ 4 WrWbG)', amount: 0, incomeLimit, minIncome };
        }
        if (monthlyNetIncome > incomeLimit) {
            return { eligible: false, reason: 'Einkommen über dem Höchsthaushaltseinkommen (§ 4 Abs. 4 WrWbG)', amount: 0, incomeLimit, minIncome };
        }

        // zumutbarer Wohnungsaufwand (§ 7 Abs. 7)
        let excess = Math.max(0, monthlyNetIncome - zeroLimit);
        let reasonableHousingCost = 0;
        config.stageRates.forEach((rate, i) => {
            const isLast = i === config.stageRates.length - 1;
            const part = isLast ? excess : Math.min(excess, stage);
            reasonableHousingCost += part * rate;
            excess -= part;
        });

        // anrechenbarer Wohnungsaufwand (§ 6, § 8 Abs. 1)
        const actualSize = apartmentSize > 0 ? apartmentSize : appropriateSize;
        const capSize = Math.max(as.first, Math.min(actualSize, appropriateSize));
        const maxHousingCost = capSize * config.maxRatePerSqm;
        const costForAppropriate = actualSize > appropriateSize ? monthlyRent * appropriateSize / actualSize : monthlyRent;
        const assessableHousingCost = Math.min(costForAppropriate, maxHousingCost, monthlyRent);

        let benefit = Math.max(0, assessableHousingCost - reasonableHousingCost);
        if (benefit <= config.minBenefit) benefit = 0;

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            assessableHousingCost, reasonableHousingCost, appropriateSize, incomeLimit, minIncome, zeroLimit
        };
    },

    /**
     * Mindesteinkommen für die Wiener Wohnbeihilfe (Richtsatz WMG)
     * Source: https://www.wien.gv.at/wohnen/wohnbeihilfe-haushaltseinkommen-ahs-info
     */
    getViennaWohnbeihilfeMinIncome(params) {
        const mi = this.getWohnbeihilfeConfig('vienna')?.minIncome;
        if (!mi) return 0;
        const ages = params.childrenAges || [];
        const minors = ages.filter(age => age < 18).length;
        const adultChildren = ages.length - minors;
        return mi.applicant
            + ((params.numAdults || 1) > 1 ? mi.partner : 0)
            + minors * mi.minorChild
            + adultChildren * mi.adultChild;
    },

    /**
     * Wohnunterstützung Steiermark nach StWUG § 4 und StWUG-DVO §§ 1, 2, 4–6
     * https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001325
     * https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrStmk&Gesetzesnummer=20001326
     *
     * Einkommen (DVO § 2 Abs. 2): Jahresnetto inkl. Sonderzahlungen / 12, Steuer vor Absetzbeträgen
     * (DVO § 2 Abs. 1), Familienbeihilfe zählt (DVO § 1 Z 9); minus Freibeträge je minderjährigem Kind
     * (DVO § 2 Abs. 2a); geteilt durch die Gewichtung (StWUG § 4 Abs. 4).
     * Förderung = Höchstbetrag × (1 − (Einkommen − Untergrenze) / (Obergrenze − Untergrenze)) (DVO § 6),
     * begrenzt mit den Wohnungskosten (StWUG § 4 Abs. 9), nicht bei 10 € oder weniger (StWUG § 5 Abs. 2).
     */
    calculateWohnbeihilfeSteiermark(params) {
        const { householdSize, childrenAges = [], monthlyRent } = params;
        const config = this.getWohnbeihilfeConfig('steiermark');
        if (!config) return { eligible: false, amount: 0, reason: 'Keine Daten für Steiermark', federalState: 'steiermark' };

        const minors = childrenAges.filter(age => age < 18).length;
        const adults = Math.max(1, householdSize - minors);

        let income = params.annualIncomeMonthly ?? params.monthlyNetIncome;
        income += params.familienbeihilfeMonthly || 0;
        const allowances = config.minorAllowances;
        for (let i = 0; i < minors; i++) income -= allowances[Math.min(i, allowances.length - 1)];
        income = Math.max(0, income);

        const wf = config.weightingFactors;
        const weight = wf.household + adults * wf.adult + minors * wf.minor;
        const weightedIncome = income / weight;

        const upper = config.officialWeightedIncomeUpperLimit;
        const lower = config.officialWeightedIncomeLowerLimit;
        const maxSubsidy = config.maxRentSubsidy[Math.min(householdSize, 8)];

        if (weightedIncome > upper) {
            return { eligible: false, reason: 'Gewichtetes Haushaltseinkommen über der Obergrenze (DVO § 4 Abs. 1)', amount: 0, weightedIncome, maxSubsidy, incomeLimit: upper, federalState: 'steiermark' };
        }
        const pct = weightedIncome <= lower ? 1 : 1 - (weightedIncome - lower) / (upper - lower);
        let benefit = Math.min(maxSubsidy * pct, monthlyRent);
        if (benefit <= config.minBenefit) benefit = 0;

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            maxSubsidy, weightedIncome, percent: pct, incomeLimit: upper, federalState: 'steiermark'
        };
    },

    /**
     * Oberösterreich: Wohnbeihilfe nach Oö. WFG 1993 §§ 23–25 und Oö. Wohnbeihilfen-Verordnung 2012
     * (idF LGBl. Nr. 79/2025, gültig für Bewilligungen mit Laufzeitbeginn 2026).
     * Wohnbeihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (§ 2 Abs. 1 VO).
     * zumutbar = Haushaltseinkommen/Monat − (Summe Gewichtungsfaktoren × 580 € + Teuerungsfreibetrag 100 €) (§ 4 VO).
     * anrechenbar = Wohnungsaufwand, höchstens 3,70 €/m² für die angemessene Nutzfläche (45 m² + 15 m² je weitere Person;
     * ist die tatsächliche Fläche kleiner, diese) (§ 3 Abs. 3 VO). Höchstens 300 €, unter 7 € keine Auszahlung (§ 2 VO).
     * Nicht modelliert: Pensionsbonus (+1 €/m²), Behinderten-Zuschläge (+0,5), Studierende/Lehrlinge,
     * Unterhaltsanrechnung, 7/8-€-Grenze für nicht geförderte Neuvermietungen (braucht Hauptmietzins ohne BK).
     */
    calculateWohnbeihilfeOOE(params) {
        const { householdSize, monthlyRent, apartmentSize, housingType } = params;
        const config = this.getWohnbeihilfeConfig('upperAustria');
        const fed = { federalState: 'upperAustria', federalStateName: 'Oberösterreich' };
        if (!config || !config.weightingFactors) return { eligible: false, amount: 0, reason: 'Keine Daten für Oberösterreich', ...fed };
        if (housingType && housingType !== 'rent') {
            return { eligible: false, amount: 0, reason: 'Keine Wohnbeihilfe für Eigentumswohnungen oder Eigenheime', ...fed };
        }

        // Haushaltseinkommen = Jahresnetto inkl. Sonderzahlungen / 12 (§ 2 Z 11, 12 Oö. WFG 1993; Land OÖ: "Sonderzahlungen sind einzurechnen")
        const income = params.annualNetMonthly ?? params.monthlyNetIncome;

        // § 23 Abs. 4 Oö. WFG 1993: unzulässig, wenn weder der Förderungswerber noch eine Person im
        // gemeinsamen Haushalt (Partner:in, Kind) *eigenes* Einkommen über der Geringfügigkeitsgrenze erzielt.
        // Geprüft wird also je Person, nicht die Haushaltssumme. Auslegung: Vergleich von Jahresnetto/12
        // (Einkommen nach § 2 Z 11) mit der monatlichen Grenze nach § 5 Abs. 2 ASVG.
        const ownMonthly = params.annualNetOwnMonthly;
        const partnerMonthly = params.annualNetPartnerMonthly;
        const qualifyingIncome = (ownMonthly != null || partnerMonthly != null)
            ? Math.max(ownMonthly ?? 0, partnerMonthly ?? 0)
            : income;
        if (qualifyingIncome <= config.geringfuegigkeitsgrenze) {
            return { eligible: false, amount: 0, reason: 'Keine Person im Haushalt mit eigenem Einkommen über der Geringfügigkeitsgrenze (§ 23 Abs. 4 Oö. WFG 1993)', income, qualifyingIncome, ...fed };
        }

        const members = Math.max(1, householdSize);
        const wf = config.weightingFactors;
        const weight = (members === 1 ? wf.one : wf.two) + Math.max(0, members - 2) * wf.further;
        const weightedIncome = weight * config.sockelbetrag + config.teuerungsfreibetrag;
        const reasonable = Math.max(0, income - weightedIncome);

        const appropriateSize = config.appropriateSize.first + (members - 1) * config.appropriateSize.further;
        const size = apartmentSize > 0 ? Math.min(apartmentSize, appropriateSize) : appropriateSize;
        const maxAssessable = size * config.maxRatePerSqm;
        const assessable = Math.min(monthlyRent, maxAssessable);

        let benefit = Math.round((assessable - reasonable) * 100) / 100;
        benefit = Math.min(benefit, config.maxBenefit);
        // Höchsteinkommen (Obergrenze) ergibt sich, wenn die Differenz unter dem Mindestbetrag liegt
        const incomeLimit = weightedIncome + maxAssessable - config.minBenefit;
        if (benefit < config.minBenefit) {
            return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 7 € (§ 2 Abs. 2 Oö. WBH-VO)' : 'Zumutbarer Wohnungsaufwand höher als anrechenbarer',
                assessableHousingCost: assessable, reasonableHousingCost: reasonable, weightedIncome, appropriateSize, incomeLimit, ...fed };
        }
        return {
            eligible: true, amount: benefit,
            assessableHousingCost: assessable, reasonableHousingCost: reasonable, weightedIncome, appropriateSize, incomeLimit,
            maxBenefit: config.maxBenefit, ...fed
        };
    },

    /**
     * Salzburg: (erweiterte) Wohnbeihilfe nach S.WFG 2025 §§ 31–33 und S.WFV 2025 §§ 23–25 mit Anlage A.
     * Wohnbeihilfe = maßgeblicher − zumutbarer Wohnungsaufwand (§ 32 S.WFG 2025).
     * zumutbar = Prozentsatz × monatliches Haushaltseinkommen; Prozentsatz = Anlage A (Haushaltsgröße, Einkommensstufe)
     *   − Abschläge (4 je Kind, 3 Alleinerziehende, 1 kinderreich), mindestens 0, höchstens 25 (§ 23 S.WFV).
     * maßgeblich = Hauptmietzins nur für die förderbare Wohnnutzfläche (§ 11 S.WFG; anteilig gekürzt bei größerer Wohnung).
     * Auszahlung ab 5 € (§ 25 Abs. 2 S.WFV).
     * AUSLEGUNGEN (siehe wohnbeihilfe.salzburg._note): Bruttomiete = Hauptmietzins, höchstens 12,57 €/m² (Obergrenze),
     * Hauptmietzins-Grenze und Gemeinde nicht prüfbar; 25-%-Grenze nach den Abschlägen; Einkommen = Jahresnetto/12.
     */
    // Gemeinde-Kategorien für die Hauptmietzins-Obergrenze (§ 24 Abs. 2 S.WFV 2025): core = 12,57 €/m², other = 11,17 €/m²
    SALZBURG_GEMEINDE_CATEGORY: {
        'sbg-stadt': 'core',
        'sbg-stadtgemeinde': 'core',
        'sbg-umland': 'core',
        'sbg-sonstige': 'other'
    },

    salzburgPercent(config, persons, income) {
        const t = config.zumutbarTable;
        const col = Math.min(persons, 6) - 1;
        const last = t.rows.length - 1;
        // "bis" ist inklusive: erste Zeile, deren Einkommensgrenze ≥ Einkommen
        let idx = Math.ceil(Math.round((income - t.firstUpTo) / t.step * 1e6) / 1e6);
        let pct;
        if (idx <= 0) pct = t.rows[0][col];
        else if (idx <= last) pct = t.rows[idx][col];
        else {
            const beyond = Math.ceil(Math.round((income - (t.firstUpTo + last * t.step)) / config.beyondTable.step * 1e6) / 1e6);
            pct = t.rows[last][col] + beyond * config.beyondTable.pctPerStep;
        }
        if (persons > 6) pct -= (persons - 6) * config.furtherPersonPct;
        return pct;
    },

    calculateWohnbeihilfeSalzburg(params) {
        const { householdSize, numChildren = 0, monthlyRent, apartmentSize, housingType, familyStatus } = params;
        const config = this.getWohnbeihilfeConfig('salzburg');
        const fed = { federalState: 'salzburg', federalStateName: 'Salzburg' };
        if (!config || !config.zumutbarTable) return { eligible: false, amount: 0, reason: 'Keine Daten für Salzburg', ...fed };
        if (housingType && housingType !== 'rent') {
            return { eligible: false, amount: 0, reason: 'Keine Wohnbeihilfe für Eigentumswohnungen oder Eigenheime', ...fed };
        }

        // Haushaltseinkommen (§ 14 S.WFG): Summe der Einkommen aller Haushaltsmitglieder, Jahresnetto inkl. Sonderzahlungen / 12
        const income = params.annualNetMonthly ?? params.monthlyNetIncome;
        const persons = Math.max(1, householdSize);

        // zumutbarer Wohnungsaufwand (§ 23 S.WFV, Anlage A)
        const red = config.reductions;
        const singleParent = familyStatus !== 'married' && numChildren > 0;
        const tablePct = this.salzburgPercent(config, persons, income);
        const reduction = numChildren * red.perChild
            + (singleParent ? red.singleParent : 0)
            + (numChildren >= red.manyChildrenFrom ? red.manyChildren : 0);
        const pct = Math.min(config.maxPct, Math.max(0, tablePct - reduction));
        const reasonable = Math.round(income * pct) / 100;

        // förderbare Wohnnutzfläche (§ 11 S.WFG): Abs. 1 nach Personen; Alleinerziehende Abs. 2 Z 2
        // 80 m² + 10 m² je weitere Person (Personen − 2), als Maximum mit Abs. 1, höchstens 150 m² (Abs. 4)
        const sz = config.appropriateSize;
        const byPersons = persons <= sz.bySize.length
            ? sz.bySize[persons - 1]
            : sz.bySize[sz.bySize.length - 1] + (persons - sz.bySize.length) * sz.furtherPerson;
        const sp = sz.singleParent || {};
        const singleParentArea = (sp.base ?? 80) + Math.max(0, persons - (sp.basePersons ?? 2)) * (sp.furtherPerson ?? sz.furtherPerson ?? 10);
        let eligibleArea = singleParent ? Math.max(byPersons, singleParentArea) : byPersons;
        eligibleArea = Math.min(eligibleArea, sz.max);
        const area = apartmentSize > 0 ? apartmentSize : eligibleArea;

        const areaShare = Math.min(1, eligibleArea / area);
        const minReason = benefit => benefit > 0 ? 'Berechneter Betrag unter 5 € (§ 25 Abs. 2 S.WFV 2025)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der maßgebliche';

        // Optionales Feld „Geförderte Wohnung“ + Finanzierungsbeitrag: „Wohnbeihilfe“ für geförderte Mietwohnungen
        // (§ 31 Abs. 1 Z 1, § 32 Abs. 2 S.WFG 2025): maßgeblich ist das Mietentgelt für Bau-, Grund- und Aufschließungskosten
        // + EVB + Rücklage (§ 14 WGG) = eingegebene Annuität (ohne BK, HK und USt), anteilig für die förderbare Fläche; keine Hauptmietzins-Obergrenze.
        if (params.gefoerdert && params.annuitaet > 0) {
            const relevantG = params.annuitaet * areaShare;
            const benefitG = Math.round((relevantG - reasonable) * 100) / 100;
            const baseG = {
                assessableHousingCost: Math.round(relevantG * 100) / 100, reasonableHousingCost: reasonable, zumutbarPercent: pct, tablePercent: tablePct, eligibleArea, income, ...fed,
                variant: 'gefoerdert', annuitaet: params.annuitaet,
                warning: 'Wohnbeihilfe für geförderte Mietwohnungen (§ 31 Abs. 1 Z 1, § 32 Abs. 2 S.WFG 2025): Als maßgeblicher Wohnungsaufwand zählt der eingegebene Finanzierungsbeitrag (Bau-, Grund- und Aufschließungskosten, Erhaltungs- und Verbesserungsbeitrag, Rücklage), bei größerer Wohnung anteilig für die förderbare Fläche; Betriebskosten, Heizkosten und Umsatzsteuer zählen nicht.'
            };
            if (benefitG < config.minBenefit) return { eligible: false, amount: 0, reason: minReason(benefitG), ...baseG };
            return { eligible: true, amount: benefitG, ...baseG };
        }

        // Optionale Gemeinde: Hauptmietzins-Obergrenze nach § 24 Abs. 2 S.WFV 2025 (Stadt Salzburg, die sieben genannten
        // Stadtgemeinden und das unmittelbare Umland: 12,57 €/m²; andere Gemeinden: 11,17 €/m²). Ohne Angabe wie bisher 12,57.
        const category = Object.hasOwn(this.SALZBURG_GEMEINDE_CATEGORY, params.gemeinde ?? '') ? this.SALZBURG_GEMEINDE_CATEGORY[params.gemeinde] : null;
        const limit = category ? config.hauptmietzinsLimit[category] : config.hauptmietzinsLimit.core;
        const limitText = limit.toFixed(2).replace('.', ',');

        // Optionale Betriebskosten: Hauptmietzins (netto) = (Miete − Betriebs-/Heizkosten) ÷ 1,10, kaufmännisch auf Cent;
        // die Obergrenze gilt für den „vereinbarten Hauptmietzins (§ 15 Abs. 1 Z 1 MRG)“ (§ 33 Abs. 1 Z 4 S.WFG 2025, § 24 S.WFV 2025),
        // das Land schreibt „Hauptmietzins (Nettomiete)“, die Umsatzsteuer ist nicht förderfähig (Broschüre „Wohnbauförderung Miete“, S. 13/21).
        // Annahme: 10 % USt (Regelsatz für Wohnraumvermietung); Kleinunternehmer verrechnen keine USt, dort ist der HMZ höher.
        // Über der Obergrenze keine erweiterte Wohnbeihilfe, sonst maßgeblich = Hauptmietzins netto anteilig.
        if (params.betriebskostenInput != null) {
            const hmzGrossCents = Math.round(monthlyRent * 100) - Math.round(params.betriebskostenInput * 100);
            const hmz = Math.max(0, Math.floor(hmzGrossCents * 10 / 11 + 0.5 + 1e-9)) / 100;
            const relevantH = hmz * areaShare;
            const benefitH = Math.round((relevantH - reasonable) * 100) / 100;
            const baseH = {
                assessableHousingCost: Math.round(relevantH * 100) / 100, reasonableHousingCost: reasonable, zumutbarPercent: pct, tablePercent: tablePct, eligibleArea, income, ...fed,
                hauptmietzins: hmz, hauptmietzinsLimit: limit,
                warning: 'Angenommen: Hauptmietzins (netto) = Miete minus eingegebene Betriebs- und Heizkosten, geteilt durch 1,10 (10 % Umsatzsteuer). Private Vermieter als Kleinunternehmer verrechnen oft keine Umsatzsteuer; dann ist der Hauptmietzins höher und kann über der Obergrenze liegen, die Beihilfe ist hier eher zu hoch.'
            };
            if (hmz / area > limit) {
                return { eligible: false, amount: 0, reason: `Hauptmietzins über der Obergrenze von ${limitText} €/m² (§ 24 S.WFV 2025): keine erweiterte Wohnbeihilfe`, ...baseH };
            }
            if (benefitH < config.minBenefit) return { eligible: false, amount: 0, reason: minReason(benefitH), ...baseH };
            return { eligible: true, amount: benefitH, ...baseH };
        }

        // maßgeblicher Wohnungsaufwand: Hauptmietzins (Obergrenze 12,57 €/m² bzw. nach Gemeinde), anteilig für die förderbare Fläche
        const rentCap = limit * area;
        const rent = Math.min(monthlyRent, rentCap);
        const relevant = rent * areaShare;

        let benefit = Math.round((relevant - reasonable) * 100) / 100;
        const base = { assessableHousingCost: Math.round(relevant * 100) / 100, reasonableHousingCost: reasonable, zumutbarPercent: pct, tablePercent: tablePct, eligibleArea, income, ...fed };
        // H5: Die 12,57-€/m²-Grenze ist eine Anspruchsvoraussetzung (Hauptmietzins ohne BK), keine bloße Kappung
        if (apartmentSize > 0 && monthlyRent / apartmentSize > limit) {
            base.warning = `Bruttomiete über ${limitText} €/m²: Die erweiterte Wohnbeihilfe ist dann oft ausgeschlossen (die Grenze gilt für den Hauptmietzins ohne Betriebskosten).`;
        }
        if (benefit < config.minBenefit) {
            return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 5 € (§ 25 Abs. 2 S.WFV 2025)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der maßgebliche', ...base };
        }
        return { eligible: true, amount: benefit, ...base };
    },

    /**
     * Tirol: Mietzinsbeihilfe nach der Richtlinie „Mietzins- und Annuitätenbeihilfe“ (Ausgabe 1.1.2025, Land Tirol).
     * Die „Wohnbeihilfe“ der Wohnbauförderungsrichtlinie 2026 (Punkt 7, Anlage 2) gilt nur für geförderte Wohnungen
     * (Förderungskredit / Annuität) und wird nur mit den optionalen Angaben „geförderte Wohnung“ + Annuität gerechnet (siehe unten);
     * die Mietzinsbeihilfe für nicht geförderte Mietwohnungen ist eine Förderung von Land (80 %) und Gemeinde (20 %).
     * Beihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (Punkt 1), kaufmännisch auf volle € gerundet, unter 7 € keine Beihilfe (Punkt 6).
     * anrechenbar = min(Wohnungsaufwand × min(1, förderbare / tatsächliche Fläche), Satz je m² × förderbare Nutzfläche) (Punkt 2;
     * bei größerer Wohnung anteilig, kleinere Wohnungen werden nicht hochgerechnet); Satz höchstens 4 €/m², je Gemeinde bis 6 €/m².
     * förderbare Nutzfläche: 1 Person 50 m² (unabhängig von der tatsächlichen Fläche), je weitere Person +20 m², höchstens 110 m²;
     * Wohnung über 110 m²: tatsächliche Fläche, bei 5 Personen höchstens 130 m², ab 6 Personen höchstens 150 m² (Punkt 2;
     * bis 4 Personen bleibt es bei 50/70/90/110 m², so rechnet auch der Beihilfenrechner des Landes).
     * zumutbar = Prozentsatz (Anlage, nach Personen im Haushalt und Familieneinkommen) × Familieneinkommen;
     * Prozentsatz: ab (1.200 + 100 × Personen) € je 5 € 0,1 % mehr, höchstens (24 − Personen) %; bei „Familie“ − 6 Prozentpunkte
     * bis 2.799,99 €, ab 2.800 € je angefangene 10 € Überschreitung 0,1 weniger (Punkt 1; 2.800 € = 1. Stufe nach dem Beihilfenrechner).
     * AUSLEGUNGEN (siehe wohnbeihilfe.tyrol._note): Satz je Gemeinde nicht erfasst (Höchstsatz der Richtlinie 4 €/m²), Bruttomiete als Wohnungsaufwand,
     * „Paar“ = verheiratet, Behinderungs-Minderung und Einkommen weiterer Personen ohne Familienbeihilfe nicht erfasst.
     */
    tirolPercent(config, persons, income) {
        const z = config.zumutbar;
        // Die Tabelle endet bei 10 Personen; ab 11 Personen wird die Tabellenregel fortgesetzt (wie im Beihilfenrechner des Landes)
        const p = Math.max(1, persons);
        const start = z.startIncome + (p - 1) * z.startPerPerson;
        if (income < start) return 0;
        // Stufen zu je 5 €: ab Einkommensgrenze (inklusive) 0,1 %, je weitere 5 € um 0,1 mehr (Anlage: „≥ … <“)
        const steps = Math.floor(Math.round((income - start) / z.stepEuro * 1e6) / 1e6) + 1;
        const maxTenths = Math.max(0, Math.round((z.maxPctOnePerson - (p - 1) * z.maxPctLessPerPerson) * 10));
        return Math.min(steps, maxTenths) / 10;
    },

    calculateWohnbeihilfeTirol(params) {
        const { householdSize, numChildren = 0, monthlyRent, apartmentSize, housingType, familyStatus } = params;
        const config = this.getWohnbeihilfeConfig('tyrol');
        const fed = { federalState: 'tyrol', federalStateName: 'Tirol' };
        if (!config || !config.zumutbar) return { eligible: false, amount: 0, reason: 'Keine Daten für Tirol', ...fed };
        // Optionales Feld „Geförderte Wohnung“ + Annuität: „Wohnbeihilfe“ nach WBF-Richtlinie 2026 Punkt 7 statt Mietzinsbeihilfe
        // (gilt auch für Eigentumswohnungen/Reihenhäuser mit Förderung: „Wohnungsaufwand für Reihenhäuser und Eigentumswohnungen“)
        const gefoerdert = params.gefoerdert && params.annuitaet > 0 && housingType !== 'owned';
        if (!gefoerdert && housingType && housingType !== 'rent') {
            return { eligible: false, amount: 0, reason: 'Eigentum: nur Annuitätenbeihilfe (braucht Kreditannuität, nicht erfasst)', ...fed };
        }

        // Familieneinkommen: gesamtes Netto-Jahreseinkommen inkl. Sonderzahlungen ÷ 12 (Land Tirol, Wohnbeihilfe – Information):
        // Jahresbrutto ohne Familienbeihilfe − Werbungskosten (Sozialversicherung, ohne Pauschale) − Lohnsteuer (Punkt 4).
        // Familienbonus Plus und AVAB/AEAB mindern die Lohnsteuer und erhöhen daher das Einkommen (Auslegung: wie vom Arbeitgeber berücksichtigt;
        // ein erst über die Veranlagung erstatteter AVAB/AEAB steht nicht als einbehaltene Lohnsteuer am Lohnzettel, wird hier aber mitgezählt).
        const income = (params.annualNetMonthly ?? params.monthlyNetIncome) + (params.taxCreditsMonthly || 0);
        const persons = Math.max(1, householdSize);

        // zumutbare Wohnungsaufwandsbelastung (Punkt 1, Anlage)
        const tablePct = this.tirolPercent(config, persons, income);
        // „Familie“: verheiratet (Paar) oder Alleinerziehende/Lebensgemeinschaft mit Kind (Familienbeihilfe)
        const isFamily = familyStatus === 'married' || numChildren > 0;
        const red = config.reduction;
        let reduction = 0;
        if (isFamily) {
            // ab 2.800 € je angefangene 10 € über 2.799,99 € um 0,1 Prozentpunkte weniger (2.800 € = 1. Stufe; Beihilfenrechner des Landes)
            const steps = income < red.fromIncome ? 0 : Math.floor(Math.round((income - red.fromIncome) / red.perEuro * 1e6) / 1e6) + 1;
            reduction = Math.max(0, Math.round((red.pct - steps * red.pctPerStep) * 10) / 10);
        }
        const pct = Math.max(0, Math.round((tablePct - reduction) * 10) / 10);
        const reasonable = income * pct / 100;
        const as = config.appropriateSize;

        if (gefoerdert) {
            // WBF-Richtlinie 2026 Punkt 7: anrechenbar = Annuität × min(1, förderbare Fläche / tatsächliche Fläche),
            // förderbare Fläche 50 m² + 20 m² je weitere Person (ohne 110-m²-Grenze), kein Satz je m²;
            // zumutbar wie bei der Mietzinsbeihilfe (Anlage 2); kaufmännisch auf volle €, unter 7 € keine Beihilfe
            // (Gegenprobe: Beihilfenrechner des Landes, Förderungstyp Wohnbeihilfe)
            const areaG = as.first + (persons - 1) * as.perAdditional;
            const shareG = apartmentSize > 0 ? Math.min(1, areaG / apartmentSize) : 1;
            const assessableG = params.annuitaet * shareG;
            const benefitG = Math.round(Math.round((assessableG - reasonable) * 100) / 100);
            const baseG = {
                assessableHousingCost: Math.round(assessableG * 100) / 100, reasonableHousingCost: Math.round(reasonable * 100) / 100,
                zumutbarPercent: pct, tablePercent: tablePct, reductionPercent: reduction, eligibleArea: areaG, income, ...fed,
                variant: 'gefoerdert', annuitaet: params.annuitaet,
                warning: 'Wohnbeihilfe für geförderte Wohnungen (Wohnbauförderungsrichtlinie 2026, Punkt 7): Als Wohnungsaufwand zählt die eingegebene Annuität bzw. der Finanzierungsbeitrag, bei größerer Wohnung anteilig für die förderbare Fläche (50 m² + 20 m² je weitere Person); zumutbarer Aufwand wie bei der Mietzinsbeihilfe.'
            };
            if (benefitG < config.minBenefit) {
                return { eligible: false, amount: 0, reason: benefitG > 0 ? 'Berechneter Betrag unter 7 € (Wohnbauförderungsrichtlinie 2026)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der anrechenbare', ...baseG };
            }
            return { eligible: true, amount: benefitG, ...baseG };
        }

        // förderbare Nutzfläche (Punkt 2)
        let eligibleArea = Math.min(as.first + (persons - 1) * as.perAdditional, as.max);
        // über 110 m²: tatsächliche Fläche nur bei 5 Personen (höchstens 130 m²) und ab 6 Personen (höchstens 150 m²);
        // bis 4 Personen bleibt es bei 50/70/90/110 m² (Beihilfenrechner des Landes)
        if (persons >= 5 && apartmentSize > as.max) {
            eligibleArea = Math.min(apartmentSize, persons >= 6 ? as.largeFlat.from6Persons : as.largeFlat.from5Persons);
        }

        // anrechenbarer Wohnungsaufwand: Aufwand nur für die förderbare Fläche (bei größerer Wohnung anteilig),
        // höchstens Satz je m² × förderbare Fläche; kleinere Wohnungen werden nicht hochgerechnet (Beihilfenrechner des Landes)
        // Optionale Gemeinde: Satz je m² laut Beihilfenrechner des Landes (wohnbeihilfe.tyrol.gemeindeRates); tirolRatePerSqm hat Vorrang
        const rates = config.gemeindeRates || {};
        const gemeinde = params.gemeinde != null && Object.hasOwn(rates, params.gemeinde) ? params.gemeinde : null;
        const gemeindeRate = params.tirolRatePerSqm == null && gemeinde ? rates[gemeinde] : null;
        const rate = params.tirolRatePerSqm ?? gemeindeRate ?? config.ratePerSqm;
        const share = apartmentSize > 0 ? Math.min(1, eligibleArea / apartmentSize) : 1;
        // Optionale Betriebskosten: Wohnungsaufwand = Hauptmietzins + Instandhaltung + Verwaltung + USt, ohne Betriebskosten
        // (Richtlinie Mietzins- und Annuitätenbeihilfe, Punkt 2) = Miete − eingegebene Betriebs-/Heizkosten
        const housingCost = params.betriebskostenInput != null ? monthlyRent - params.betriebskostenInput : monthlyRent;
        const assessable = Math.min(housingCost * share, rate * eligibleArea);

        const benefit = Math.round(Math.round((assessable - reasonable) * 100) / 100);
        const warning = gemeindeRate != null
            ? `Mietzinsbeihilfe: Förderung von Land (80 %) und Gemeinde (20 %). Anrechenbarer Satz in ${gemeinde}: ${gemeindeRate.toFixed(2).replace('.', ',')} € pro m² (laut Beihilfenrechner des Landes); Voraussetzung u. a. 2 Jahre Hauptwohnsitz in der Gemeinde.`
            : 'Mietzinsbeihilfe: Förderung von Land (80 %) und Gemeinde (20 %). Der anrechenbare Satz liegt je nach Gemeinde bei 2 bis 6 € pro m² (hier: 4 €, Höchstsatz der Richtlinie, in 207 von 277 Gemeinden; in 52 Gemeinden niedriger, in 18 höher); Voraussetzung u. a. 2 Jahre Hauptwohnsitz in der Gemeinde.';
        // Review H4: „gefördert“ ohne Annuität → Mietzinsbeihilfe (gilt nur für nicht geförderte Wohnungen), darauf hinweisen
        const ohneAnnuitaet = params.gefoerdert === true
            ? ' Geförderte Wohnung angegeben, aber keine Annuität: berechnet ist die Mietzinsbeihilfe (gilt für nicht geförderte Wohnungen). Für die Wohnbeihilfe für geförderte Wohnungen (Punkt 7) bitte die Annuität angeben.'
            : '';
        const base = {
            assessableHousingCost: Math.round(assessable * 100) / 100, reasonableHousingCost: Math.round(reasonable * 100) / 100,
            zumutbarPercent: pct, tablePercent: tablePct, reductionPercent: reduction, eligibleArea, income, ratePerSqm: rate, ...fed,
            warning: (params.betriebskostenInput != null
                ? warning + ' Wohnungsaufwand: eingegebene Miete ohne Betriebs- und Heizkosten (Richtlinie Punkt 2).'
                : warning) + ohneAnnuitaet
        };
        if (gemeindeRate != null) base.gemeinde = gemeinde;
        if (benefit < config.minBenefit) {
            return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 7 € (Richtlinie Mietzins- und Annuitätenbeihilfe, Punkt 6)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der anrechenbare', ...base };
        }
        return { eligible: true, amount: benefit, ...base };
    },

    /**
     * Vorarlberg: Wohnbeihilfe nach der Wohnbeihilferichtlinie 2026 (Vorarlberger Landesregierung, Beschluss 25.11.2025,
     * gültig 1.1.–31.12.2026) auf Grundlage der §§ 15–18 Vorarlberger Wohnbauförderungsgesetz.
     * Wohnbeihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (§ 6 Richtlinie, § 16 Abs. 1 WFG).
     * - anrechenbare Nutzfläche (§ 8): 1 Person 50 m², 2 Personen 70 m², 3 Personen 80 m², je weitere Person +10 m², nie mehr als die tatsächliche Fläche.
     * - anrechenbarer Wohnungsaufwand (§ 7 Abs. 3): Quadratmeterpreis der Wohnung (Miete ÷ tatsächliche Nutzfläche, wie im Wohnbeihilfe-Rechner des Landes)
     *   inkl. Betriebskostenanteil 2,80 €, höchstens 11,50 €/m², mal anrechenbare Nutzfläche (größere Wohnungen werden damit anteilig gekürzt).
     * - zumutbarer Wohnungsaufwand (§ 9, Anhang): Prozentsatz (1–40 %) laut Einkommenstabelle; Zeile p gilt bis 1.243 € + 22 € × p + 260 € × (Personen − 1)
     *   (die Tabelle ist in beide Richtungen linear); bis zur Zeile 1 % gilt immer 1 % (auch nach Abzug einer Begünstigung, wie im Rechner des Landes).
     * - Begünstigungsklauseln (§ 9 Abs. 2): drei und mehr unterhaltspflichtige Kinder −10 Prozentpunkte, alleinerziehend −5, insgesamt höchstens −15.
     * - Wohnung unter 25 m² (§ 4 Abs. 1 lit. a): keine Wohnbeihilfe; Beträge unter 7 € monatlich werden nicht ausgezahlt (§ 12 Abs. 2).
     * - Beschäftigungserfordernis (§ 4 Abs. 2 lit. g): kein Anspruch, wenn kein Erwachsener eigenes Einkommen über der Geringfügigkeitsgrenze hat;
     *   Ausnahme lit. h: Alleinerziehende mit Kind unter 6 oder mit 3+ Kindern. Teilzeit über der Grenze nur mit Warnung (Ausnahmen nicht geprüft).
     * AUSLEGUNGEN (siehe wohnbeihilfe.vorarlberg._note): Bruttomiete inkl. Betriebskosten = „Miete ohne Betriebskosten + Pauschale 2,80 €/m²“,
     * Behinderungsklausel, Vermögen, Folgeeinkommen (AMS, Pension) und Teilzeit-Ausnahmen u. a. nicht erfasst.
     */
    vorarlbergPercent(config, persons, income) {
        const z = config.zumutbar;
        const cents = Math.round(income * 100) / 100;
        // Zeile p (1 % … 40 %) gilt bis Grenze(p) einschließlich: p = ⌈(Einkommen − Basis − 260 × (Personen − 1)) / 22⌉, mindestens 1 %
        const over = cents - z.baseIncome - (persons - 1) * z.perPerson;
        const rows = Math.ceil(Math.round(over / z.stepEuro * 1e6) / 1e6);
        return Math.max(z.minPct, rows);
    },

    /**
     * Kärnten: Wohnbeihilfe und Betriebskostenunterstützung nach dem Kärntner Wohnbeihilfegesetz (K-WBHG, § 6, § 7)
     * mit der Kärntner Wohnbeihilfeverordnung 2026 (LGBl. Nr. 72/2025).
     * Förderrelevant je Bestandteil: min(tatsächlicher Hauptmietzins, 4,00 × Fläche) + min(tatsächliche Betriebs-/Heizkosten, 2,50 × Fläche)
     * (Informationsbroschüre BW18, Flyer BW491). Beihilfe = förderrelevant − zumutbar, höchstens 500 €; unter 5 € nichts (§ 9 Abs. 7).
     * BKU: min(BK, 2,50 × Fläche) − 38,46 % der zumutbaren Kosten, höchstens 192,30 €.
     */
    kaerntenCents(euros) {
        if (!(euros > 0)) return euros < 0 ? -this.kaerntenCents(-euros) : 0;
        return Math.floor(euros * 100 + 0.5 + 1e-9);
    },

    // Anteil (z. B. 0,6154 / 0,3846) von einem Euro-Betrag, kaufmännisch auf Cent (halbe auf).
    kaerntenShare(euros, share) {
        const cents = this.kaerntenCents(euros);
        const tenThousandths = this.kaerntenCents(share * 100);
        return Math.floor((cents * tenThousandths + 5000) / 10000) / 100;
    },

    kaerntenZumutbar(config, income, minorChildren = 0) {
        const z = config.zumutbar;
        const shift = (z.childShift || 0) * Math.max(0, minorChildren);
        const inc = this.kaerntenCents(income);
        // Summe in Hundertstel-Cent (Einkommensteil in Cent × Prozentsatz), am Ende kaufmännisch auf Cent
        let milli = 0;
        let lower = 0;
        for (const band of z.bands) {
            const upper = band.upTo == null ? Infinity : this.kaerntenCents(band.upTo + shift);
            if (inc > lower) milli += (Math.min(inc, upper) - lower) * band.pct;
            lower = upper;
        }
        return Math.floor((milli + 50) / 100) / 100;
    },

    calculateWohnbeihilfeKaernten(params) {
        const { householdSize, numChildren = 0, monthlyRent, apartmentSize, housingType } = params;
        const config = this.getWohnbeihilfeConfig('carinthia');
        const fed = { federalState: 'carinthia', federalStateName: 'Kärnten' };
        if (!config || !config.zumutbar) return { eligible: false, amount: 0, reason: 'Keine Daten für Kärnten', ...fed };
        const isOwner = housingType === 'owned';
        if (housingType && housingType !== 'rent' && !isOwner) {
            return { eligible: false, amount: 0, reason: 'Eigentum mit Kredit: Die Betriebskostenunterstützung rechnet nur mit den Betriebskosten; Kreditrate und Betriebskosten stehen im Formular in einem Feld', ...fed };
        }

        // Familieneinkommen (§ 5 Abs. 2, 3 Z 1): Jahreseinkommen aller Haushaltsmitglieder ÷ 12: Bruttobezüge inkl. Sonderzahlungen
        // abzüglich Werbungskosten (Sozialversicherung) und Lohnsteuer. Der Familienbonus Plus steht in § 5 Abs. 3 Z 1 lit. e
        // unter den Abzügen und zählt nicht zum Einkommen (wörtlich: Brutto − SV − FBP − Lohnsteuer nach FBP).
        // Der Kinderabsetzbetrag (§ 33 Abs. 3 EStG), ebenfalls in lit. e genannt, wird nicht abgezogen (Auslegung; wörtlich denkbar, Beihilfe dann höher).
        // AVAB/AEAB stehen nicht in der Liste und mindern die Lohnsteuer, erhöhen daher das Einkommen.
        // Familienbeihilfe und Wohnbeihilfen zählen nicht (Abs. 4 Z 1, 2).
        const credits = Math.max(0, (params.taxCreditsMonthly || 0) - (params.familienbonusMonthly || 0));
        const income = (params.annualNetMonthly ?? params.monthlyNetIncome) + credits;
        const persons = Math.max(1, householdSize);
        const ages = params.childrenAges || [];
        // Grenzbeträge +200 € je haushaltsangehörigem minderjährigen Kind (§ 6 Abs. 7; Behinderung wird nicht erfasst)
        const minors = ages.length > 0 ? ages.filter(age => age < 18).length : numChildren;

        // förderrelevante Fläche (§ 6 Abs. 2, 3): tatsächliche Fläche, höchstens 50 m² + 10 m² je weitere Person, mindestens fiktiv 50 m²
        const as = config.appropriateSize;
        const maxArea = as.first + (persons - 1) * as.perAdditional;
        const eligibleArea = apartmentSize > 0 ? Math.max(as.first, Math.min(apartmentSize, maxArea)) : maxArea;

        const reasonable = this.kaerntenZumutbar(config, income, minors);
        const euro = cents => cents / 100;
        const capHmz = this.kaerntenCents(config.wohnkostenfaktor * eligibleArea);
        const capBk = this.kaerntenCents(config.betriebskostenfaktor * eligibleArea);

        if (isOwner) {
            // Betriebskostenunterstützung (§ 7, BW18): min(tatsächliche BK, 2,50 × Fläche) − 38,46 % der zumutbaren Kosten, höchstens 192,30 €
            const bkCents = this.kaerntenCents(monthlyRent);
            const assessableBkCents = Math.min(bkCents, capBk);
            const reasonableBkCents = this.kaerntenCents(this.kaerntenShare(reasonable, config.bkuShare));
            const rawCents = Math.min(assessableBkCents - reasonableBkCents, this.kaerntenCents(config.maxBetriebskostenunterstuetzung));
            const benefit = euro(Math.max(0, rawCents));
            const bku = {
                ...fed, reasonableHousingCost: euro(reasonableBkCents), eligibleArea, income, minorChildren: minors,
                zumutbarPercent: income > 0 ? Math.round(reasonable / income * 1000) / 10 : 0,
                assessableHousingCost: euro(assessableBkCents), betriebskosten: euro(bkCents),
                kind: 'betriebskostenunterstuetzung',
                warning: 'Betriebskostenunterstützung nach § 7 K-WBHG (Eigentum ohne Kredit): Förderrelevant sind die tatsächlichen Betriebs- und Heizkosten, höchstens 2,50 € je förderbarem m². Das Formular fragt die Heizkosten nicht (Feld „ohne Strom/Heizung“); fehlende Heizkosten senken den förderrelevanten Betriebskostenanteil, die Beihilfe ist eher zu niedrig. Staatsbürgerschaft, Behinderung sowie Arbeitslosengeld, Pension und Sozialhilfe als Einkommen prüft der Rechner nicht.'
            };
            if (benefit < config.minBenefit) {
                return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 5 € wird nicht geleistet (§ 9 Abs. 7)' : 'Zumutbare Betriebskosten nicht niedriger als die förderrelevanten', ...bku };
            }
            return { eligible: true, amount: benefit, ...bku };
        }

        // Hauptmietzins und Betriebskosten: getrennte Angaben (Tests / amtliche Beispiele) oder Pauschalmiete 61,54 % (§ 6 Abs. 5)
        let hmzCents, bkCents, pauschale;
        let fromInput = false;
        if (params.hauptmietzins != null && params.betriebskosten != null) {
            hmzCents = this.kaerntenCents(params.hauptmietzins);
            bkCents = this.kaerntenCents(params.betriebskosten);
            pauschale = false;
        } else if (params.hauptmietzins == null && params.betriebskostenInput != null) {
            // Optionale Betriebskosten (Formular): tatsächliche Aufteilung statt Pauschalmiete (§ 6 Abs. 5 K-WBHG nur bei Pauschalmiete)
            hmzCents = this.kaerntenCents(monthlyRent - params.betriebskostenInput);
            bkCents = this.kaerntenCents(params.betriebskostenInput);
            pauschale = false;
            fromInput = true;
        } else {
            const rentCents = this.kaerntenCents(monthlyRent);
            hmzCents = this.kaerntenCents(this.kaerntenShare(monthlyRent, config.pauschalHauptmietzinsShare));
            bkCents = rentCents - hmzCents;
            pauschale = true;
        }
        const mainRent = euro(hmzCents);
        const mainRentPerSqm = apartmentSize > 0 ? mainRent / apartmentSize : 0;
        // je Bestandteil der kleinere Wert aus tatsächlich und Höchstbetrag (BW18, BW491)
        const assessableHmzCents = Math.min(hmzCents, capHmz);
        const assessableBkCents = Math.min(bkCents, capBk);
        const assessableCents = assessableHmzCents + assessableBkCents;
        const rawCents = Math.min(assessableCents - this.kaerntenCents(reasonable), this.kaerntenCents(config.maxBenefit));
        const benefit = euro(Math.max(0, rawCents));
        const warnings = [
            'Nach K-WBHG, Wohnbeihilfeverordnung 2026 und den Rechenbeispielen der Informationsbroschüre BW18 gerechnet: Förderrelevant ist je Bestandteil der kleinere Wert aus tatsächlichem Hauptmietzins bzw. Betriebs-/Heizkosten und 4,00 € bzw. 2,50 € je förderbarem m².'
        ];
        if (pauschale) {
            warnings.push('Angenommen: die Bruttomiete ist eine Pauschale, der Hauptmietzins ist 61,54 % davon (§ 6 Abs. 5); weicht die tatsächliche Aufteilung ab, kann das Ergebnis abweichen.');
        }
        if (fromInput) {
            warnings.push('Aufteilung laut Eingabe: Hauptmietzins = Miete minus eingegebene Betriebs- und Heizkosten. Heizkosten zählen nur, soweit sie dort enthalten sind. Staatsbürgerschaft, Behinderung sowie Arbeitslosengeld, Pension und Sozialhilfe als Einkommen prüft der Rechner nicht.');
        } else {
            warnings.push('Das Formular fragt die Heizkosten nicht (Feld „ohne Strom/Heizung“); fehlende Heizkosten senken den förderrelevanten Betriebskostenanteil, die Beihilfe ist eher zu niedrig. Staatsbürgerschaft, Behinderung sowie Arbeitslosengeld, Pension und Sozialhilfe als Einkommen prüft der Rechner nicht.');
        }
        if (minors > 0) {
            warnings.push('Der Familienbonus Plus zählt nicht zum Einkommen (§ 5 Abs. 3 Z 1 lit. e). Der Kinderabsetzbetrag (§ 33 Abs. 3 EStG, ebenfalls in lit. e genannt) wird nicht abgezogen (Auslegung; wörtlich denkbar, Beihilfe dann höher).');
        }
        const rentBase = {
            ...fed, reasonableHousingCost: reasonable, eligibleArea, income, minorChildren: minors,
            zumutbarPercent: income > 0 ? Math.round(reasonable / income * 1000) / 10 : 0,
            assessableHousingCost: euro(assessableCents), assessableHauptmietzins: euro(assessableHmzCents),
            assessableBetriebskosten: euro(assessableBkCents), hauptmietzins: mainRent, betriebskosten: euro(bkCents),
            hauptmietzinsPerSqm: Math.round(mainRentPerSqm * 100) / 100, hauptmietzinsPerSqm3: mainRentPerSqm,
            kind: 'wohnbeihilfe', pauschalmiete: pauschale, warning: warnings.join(' ')
        };
        if (apartmentSize > 0 && mainRentPerSqm > config.maxRentPerSqm) {
            return {
                eligible: false, amount: 0,
                reason: `Hauptmietzins (${rentBase.hauptmietzinsPerSqm3.toFixed(3).replace('.', ',')} € je m²) über 11,66 € je m²: keine Wohnbeihilfe (§ 6 Abs. 4 K-WBHG)`,
                ...rentBase
            };
        }
        if (benefit < config.minBenefit) {
            return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 5 € wird nicht geleistet (§ 9 Abs. 7)' : 'Zumutbare Wohn- und Betriebskosten nicht niedriger als die förderrelevanten', ...rentBase };
        }
        return { eligible: true, amount: benefit, ...rentBase };
    },

    /**
     * Burgenland: Wohnbeihilfe nach Bgld. WFG 2018 § 18 und der Richtlinie für die Gewährung von Wohnbeihilfen (rückwirkend ab 1.1.2026).
     * Beihilfe = anrechenbarer − zumutbarer Wohnungsaufwand (§ 10 Abs. 2), höchstens 5 € je anrechenbarem m² und 250 € (Abs. 4); bis 10 € nichts (Abs. 3).
     * Anrechenbar (§ 9 Abs. 2, Mietwohnung ohne WGG): Hauptmietzins ohne USt, ohne Betriebskosten, höchstens Richtwert (6,15 €/m²).
     * Ist die Wohnung größer als die anrechenbare Fläche (§ 10 Abs. 5: 50/70 m² + 10 m² je Kind, höchstens tatsächlich und 100 m²),
     * gilt anrechenbar = min(Hauptmietzins / Nutzfläche, Richtwert) × anrechenbare Fläche (Landesseite; Vorgängerregelung 2021: „gesetzmäßige Nutzfläche“).
     * Zumutbar: Anlage 1 (Personen × Bemessungsgrundlage ÷ 12, Stufen 36 €; „*“ = 20 % der Bemessungsgrundlage), −30 % (§ 10 Abs. 7, Kinder mit Familienbeihilfe).
     * AUSLEGUNGEN (siehe wohnbeihilfe.burgenland._note): Hauptmietzins aus der Bruttomiete (Betriebskosten-Pauschale, 10 % USt; Kleinunternehmer oft ohne USt),
     * Genossenschaftswohnungen (WGG) wie Mietwohnungen, Einkommen = Jahresnetto ÷ 12 nach Absetzbeträgen.
     */
    burgenlandZumutbarCents(config, income, persons, reduced) {
        const z = config.zumutbar;
        let bg = income;
        let p = Math.max(1, persons);
        if (p > z.persons) {
            bg -= z.extraPersonReduction * (p - z.persons);
            p = z.persons;
        }
        const bgCents = this.kaerntenCents(bg);
        let cell = 0;
        for (const row of z.rows) {
            if (bgCents < row[0] * 100) break;
            cell = row[p];
        }
        let cents = cell === '*'
            ? Math.floor((bgCents * z.starPct + 50) / 100)
            : cell * 100;
        if (reduced) cents = Math.floor((cents * (100 - z.reductionPct) + 50) / 100);
        return cents;
    },

    calculateWohnbeihilfeBurgenland(params) {
        const { householdSize, numAdults = 1, numChildren = 0, monthlyRent, apartmentSize, housingType } = params;
        const config = this.getWohnbeihilfeConfig('burgenland');
        const fed = { federalState: 'burgenland', federalStateName: 'Burgenland' };
        if (!config || !config.zumutbar) return { eligible: false, amount: 0, reason: 'Keine Daten für Burgenland', ...fed };
        if (housingType && housingType !== 'rent') {
            return { eligible: false, amount: 0, reason: 'Die Burgenländische Wohnbeihilfe gilt für Mieterinnen und Mieter (Bgld. WFG 2018 § 18); Eigentum ist ausgeschlossen', ...fed };
        }
        const euro = cents => cents / 100;
        const ages = params.childrenAges || [];
        const minors = ages.length > 0 ? ages.filter(age => age < 18).length : numChildren;
        const adults = Math.max(1, numAdults) + (ages.length > 0 ? ages.filter(age => age >= 18).length : 0);
        const persons = Math.max(1, householdSize || adults + minors);
        // Einkommen: Nettoeinkommen nach § 5 Abs. 2 Z 1 TDBG 2012 = Jahresnetto inkl. Sonderzahlungen ÷ 12 nach Absetzbeträgen (geschuldete Einkommensteuer)
        const income = (params.annualNetMonthly ?? params.monthlyNetIncome) + (params.taxCreditsMonthly || 0);
        if (!(income > 0)) {
            return { eligible: false, amount: 0, reason: 'Ohne Einkünfte (Einkommensteuer, Sozialversicherungsleistungen) keine Wohnbeihilfe (Richtlinie § 5 Abs. 3)', income: Math.max(0, income || 0), ...fed };
        }

        // anrechenbare Fläche (§ 10 Abs. 5)
        const ar = config.area;
        let area = (adults > 1 ? ar.moreAdults : ar.oneAdult) + minors * ar.perChild;
        if (apartmentSize > 0) area = Math.min(area, apartmentSize);
        area = Math.min(area, ar.max);

        // Hauptmietzins ohne USt und ohne Betriebskosten (§ 9 Abs. 2)
        const rentCents = this.kaerntenCents(monthlyRent);
        const sizeForRent = apartmentSize > 0 ? apartmentSize : area;
        let hmzCents, bkCents, pauschale;
        let bkFromInput = false;
        if (params.hauptmietzins != null) {
            hmzCents = this.kaerntenCents(params.hauptmietzins);
            bkCents = params.betriebskosten != null ? this.kaerntenCents(params.betriebskosten) : Math.max(0, rentCents - hmzCents);
            pauschale = false;
        } else if (params.betriebskostenInput != null) {
            // Optionale Betriebskosten (Formular): tatsächliche Betriebskosten statt 1,908 €/m²; Hauptmietzins ohne USt (§ 9 Abs. 2),
            // weiterhin mit der Annahme 10 % Umsatzsteuer
            bkCents = this.kaerntenCents(params.betriebskostenInput);
            const grossHmz = Math.max(0, rentCents - bkCents);
            hmzCents = Math.floor((grossHmz * 100 / (100 + config.ust * 100)) + 0.5 + 1e-9);
            pauschale = false;
            bkFromInput = true;
        } else {
            bkCents = Math.min(rentCents, this.kaerntenCents(config.betriebskostenPerSqm * sizeForRent));
            const grossHmz = rentCents - bkCents;
            hmzCents = Math.floor((grossHmz * 100 / (100 + config.ust * 100)) + 0.5 + 1e-9);
            pauschale = true;
        }
        // F1: anrechenbar = min(HMZ / Nutzfläche, Richtwert) × anrechenbare Fläche; ohne bekannte Größe wie bisher min(HMZ, Richtwert × Fläche)
        const richtwertCents = this.kaerntenCents(config.richtwertPerSqm * area);
        let assessableCents;
        if (apartmentSize > 0) {
            const cappedCents = Math.min(hmzCents, this.kaerntenCents(config.richtwertPerSqm * apartmentSize));
            assessableCents = this.kaerntenCents((cappedCents / 100) * area / apartmentSize);
        } else {
            assessableCents = Math.min(hmzCents, richtwertCents);
        }
        const reduced = (ages.length > 0 ? ages.length : numChildren) >= 3;
        const reasonableCents = this.burgenlandZumutbarCents(config, income, persons, reduced);
        const capCents = Math.min(this.kaerntenCents(config.maxBenefitPerSqm * area), this.kaerntenCents(config.maxBenefit));
        const rawCents = assessableCents - reasonableCents;
        const benefitCents = Math.max(0, Math.min(rawCents, capCents));
        const warnings = [
            'Nach Bgld. WFG 2018 § 18 und der Wohnbeihilferichtlinie 2026 gerechnet (Anlage 1, Richtwert, anrechenbare Fläche, Deckel); das Land veröffentlicht keinen Rechner und keine Rechenbeispiele. Anrechenbar ist nur der Hauptmietzins ohne Umsatzsteuer und ohne Betriebskosten, höchstens der Richtwert (6,15 €/m²); ist die Wohnung größer als die anrechenbare Fläche, zählt min(Hauptmietzins je m², Richtwert) mal anrechenbare Fläche.'
        ];
        if (pauschale) {
            warnings.push('Angenommen: Das Formular fragt die Bruttomiete inklusive Betriebskosten; die Betriebskosten werden mit 1,908 € je m² (Statistik Austria, Burgenland) abgezogen und der Rest durch 1,10 (10 % Umsatzsteuer) geteilt. Private Vermieter als Kleinunternehmer verrechnen oft keine Umsatzsteuer; die Beihilfe ist dann eher zu niedrig. Die Mietvorschreibung (Beilage B) kann abweichen.');
        }
        if (bkFromInput) {
            warnings.push('Angenommen: Hauptmietzins = Miete minus eingegebene Betriebskosten, geteilt durch 1,10 (10 % Umsatzsteuer). Private Vermieter als Kleinunternehmer verrechnen oft keine Umsatzsteuer; die Beihilfe ist dann eher zu niedrig. Die Mietvorschreibung (Beilage B) kann abweichen.');
        }
        warnings.push('Bei Genossenschaftswohnungen zählt nur der Finanzierungsanteil (Beilage A); bei ausfinanzierten Wohnungen oft nur der Erhaltungsbeitrag, die Beihilfe kann dann deutlich niedriger oder 0 sein. Der Rechner behandelt sie wie Mietwohnungen. Das Land liest das Einkommen aus der Transparenzdatenbank (letztes verfügbares Jahr). Staatsbürgerschaft, zwei Jahre Hauptwohnsitz, Mietvertragsdauer, Behinderung und die −30 % nur für Kinder mit Familienbeihilfe, Unterhalt und Mietrückstand prüft der Rechner nicht.');
        if (params.gefoerdert) {
            warnings.push('Geförderte/gemeinnützige Wohnung: angerechnet wird nach der Richtlinie nur der Finanzierungsanteil (Beilage A); das ist hier nicht nachgebaut, das Ergebnis ist eher zu hoch.');
        }
        const base = {
            ...fed, reasonableHousingCost: euro(reasonableCents), eligibleArea: area, income, persons, minorChildren: minors,
            zumutbarPercent: income > 0 ? Math.round(reasonableCents / 100 / income * 1000) / 10 : 0,
            assessableHousingCost: euro(assessableCents), hauptmietzins: euro(hmzCents), betriebskosten: euro(bkCents),
            richtwertCap: euro(richtwertCents), benefitCap: euro(capCents), reducedBy30Percent: reduced,
            kind: 'wohnbeihilfe', pauschalmiete: pauschale, warning: warnings.join(' ')
        };
        if (benefitCents <= this.kaerntenCents(config.minBenefit)) {
            return { eligible: false, amount: 0, reason: benefitCents > 0 ? 'Beträge bis 10 € im Monat werden nicht gewährt (Richtlinie § 10 Abs. 3)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der anrechenbare', ...base };
        }
        return { eligible: true, amount: euro(benefitCents), ...base };
    },

    calculateWohnbeihilfeVorarlberg(params) {
        const { householdSize, numAdults = 1, numChildren = 0, monthlyRent, apartmentSize, housingType, familyStatus } = params;
        const config = this.getWohnbeihilfeConfig('vorarlberg');
        const fed = { federalState: 'vorarlberg', federalStateName: 'Vorarlberg' };
        if (!config || !config.zumutbar) return { eligible: false, amount: 0, reason: 'Keine Daten für Vorarlberg', ...fed };
        if (housingType && housingType !== 'rent') {
            return { eligible: false, amount: 0, reason: 'Eigentum: Die Wohnbeihilfe rechnet mit den Kreditrückzahlungen (nicht erfasst)', ...fed };
        }
        if (apartmentSize > 0 && apartmentSize < config.minArea) {
            return { eligible: false, amount: 0, reason: 'Wohnungen unter 25 m² Nutzfläche werden nicht gefördert (Richtlinie § 4 Abs. 1 lit. a)', ...fed };
        }

        // Haushaltseinkommen: Summe der Nettoeinkommen inkl. Sonderzahlungen (14/12), ohne Familienbeihilfe (§ 4 Abs. 1 lit. i);
        // ein Jahresausgleich (Veranlagung) wird dem Einkommen zugerechnet: Familienbonus Plus und AVAB/AEAB sind hier eingerechnet
        const income = (params.annualNetMonthly ?? params.monthlyNetIncome) + (params.taxCreditsMonthly || 0);
        const persons = Math.max(1, householdSize);

        // anrechenbare Nutzfläche (§ 8)
        const as = config.appropriateSize;
        const standardArea = persons <= 3 ? as.byPersons[persons] : as.byPersons[3] + (persons - 3) * as.perAdditional;
        const eligibleArea = apartmentSize > 0 ? Math.min(apartmentSize, standardArea) : standardArea;

        // anrechenbarer Wohnungsaufwand (§ 7 Abs. 3): m²-Preis (auf Cent gerundet, höchstens 11,50 €) × anrechenbare Nutzfläche
        // Optionale Betriebskosten: m²-Preis = (Miete − eingegebene Betriebs-/Heizkosten) / tatsächliche Fläche + Pauschale 2,80 €
        // (§ 7 Abs. 3 Wohnbeihilferichtlinie 2026), sonst wird angenommen, dass die Betriebskosten in der Bruttomiete der Pauschale entsprechen
        const bkInput = apartmentSize > 0 ? params.betriebskostenInput : null;
        const rawSqm = bkInput != null
            ? (monthlyRent - bkInput) / apartmentSize + config.betriebskostenPauschale
            : monthlyRent / apartmentSize;
        const sqmPrice = apartmentSize > 0 ? Math.round(Math.min(config.maxRatePerSqm, rawSqm) * 100) / 100 : 0;
        const assessable = apartmentSize > 0 ? eligibleArea * sqmPrice : Math.min(monthlyRent, eligibleArea * config.maxRatePerSqm);

        // zumutbarer Wohnungsaufwand (§ 9)
        const tablePct = this.vorarlbergPercent(config, persons, income);
        const singleParent = familyStatus !== 'married' && numAdults === 1 && numChildren >= 1;
        const red = config.reduction;
        const reduction = Math.min(red.cap, (numChildren >= 3 ? red.threeChildren : 0) + (singleParent ? red.singleParent : 0));
        const pct = Math.max(config.zumutbar.minPct, tablePct - reduction);
        const reasonable = income * pct / 100;

        const benefit = Math.round((assessable - reasonable) * 100) / 100;
        const warnings = [
            bkInput != null
                ? 'Nach der Wohnbeihilferichtlinie 2026 gerechnet: m²-Preis = eingegebene Miete ohne Betriebs- und Heizkosten je m² zuzüglich Betriebskostenanteil pauschal 2,80 €/m² (§ 7 Abs. 3), höchstens 11,50 €/m². Vermögen und Behinderung werden nicht geprüft; die Förderstelle prüft die Angemessenheit der Miete, ein Rechtsanspruch besteht nicht (Richtlinie § 2).'
                : 'Nach der Wohnbeihilferichtlinie 2026 gerechnet: Der Betriebskostenanteil im m²-Preis beträgt pauschal 2,80 €/m²; hier wird angenommen, dass die Betriebskosten in der Bruttomiete diesem Anteil entsprechen. Vermögen und Behinderung werden nicht geprüft; die Förderstelle prüft die Angemessenheit der Miete, ein Rechtsanspruch besteht nicht (Richtlinie § 2).'
        ];
        const base = {
            assessableHousingCost: Math.round(assessable * 100) / 100, reasonableHousingCost: Math.round(reasonable * 100) / 100,
            zumutbarPercent: pct, tablePercent: tablePct, reductionPercent: reduction, eligibleArea, income, ratePerSqm: sqmPrice, ...fed
        };

        // § 4 Abs. 2 lit. g: ohne Einkommen aus vollberuflicher Tätigkeit oder Folgeeinkommen keine Wohnbeihilfe.
        // Die Geringfügigkeitsgrenze (§ 5 Abs. 2 ASVG, 551,10 €) ist eine Brutto-Grenze; geprüft wird das eigene
        // Brutto je Erwachsenem (Antragsteller:in / Partner:in). Fehlt das Brutto, gilt das erfasste Monatseinkommen.
        // AMS, Pension und Krankengeld kennt der Rechner nicht (Auslegung: jedes erfasste Einkommen zählt).
        // lit. h: Alleinerziehende mit Kind unter 6 oder mit 3+ Kindern müssen keine Beschäftigung nachweisen.
        const ownGross = params.monthlyGross;
        const partnerGross = params.partnerIncome;
        const ownMonthly = params.annualNetOwnMonthly;
        const partnerMonthly = params.annualNetPartnerMonthly;
        const qualifyingIncome = (ownGross != null || partnerGross != null)
            ? Math.max(ownGross ?? 0, partnerGross ?? 0)
            : (ownMonthly != null || partnerMonthly != null)
                ? Math.max(ownMonthly ?? 0, partnerMonthly ?? 0)
                : income;
        const ages = params.childrenAges || [];
        const hasChildUnder6 = ages.some(age => age < 6);
        const employmentException = singleParent && (hasChildUnder6 || numChildren >= 3);
        const belowThreshold = qualifyingIncome <= (config.geringfuegigkeitsgrenze ?? 0);
        if (belowThreshold && !employmentException) {
            return {
                eligible: false, amount: 0,
                reason: 'Richtlinie § 4 Abs. 2 lit. g: kein Einkommen aus vollberuflicher Tätigkeit oder Folgeeinkommen (AMS, Pension, Krankengeld kennt der Rechner nicht)',
                qualifyingIncome, ...base, warning: warnings.join(' ')
            };
        }
        const weeklyHours = params.weeklyHours;
        // Stunden unbekannt (Gehaltsmodus): der bedingte Satz erscheint immer; bekannte Stunden ab 30 je Woche: keine Warnung
        if (!employmentException && (weeklyHours == null || weeklyHours < 30)) {
            warnings.push('Bei Teilzeit gewährt das Land Wohnbeihilfe nur in Ausnahmefällen (Gesundheit, Wiedereinstieg, Alter; branchenüblich ab 30 Wochenstunden).');
        }
        if (pct > 35) {
            warnings.push('Der Rechner des Landes weist hier keinen Anspruch aus; die Richtlinie kennt diese Grenze nicht (markierte Richtwerte 36–39 %).');
        }
        base.warning = warnings.join(' ');
        if (benefit < config.minBenefit) {
            return { eligible: false, amount: 0, reason: benefit > 0 ? 'Berechneter Betrag unter 7 € wird nicht ausgezahlt (Richtlinie § 12 Abs. 2)' : 'Zumutbarer Wohnungsaufwand nicht niedriger als der anrechenbare', qualifyingIncome, ...base };
        }
        return { eligible: true, amount: benefit, qualifyingIncome, ...base };
    },

    /**
     * Calculate Wohnbeihilfe for other federal states (generic)
     */
    calculateWohnbeihilfeGeneric(params, state) {
        const { householdSize, numChildren, monthlyNetIncome, monthlyRent, apartmentSize } = params;

        const stateNames = {
            'upperAustria': 'Oberösterreich', 'lowerAustria': 'Niederösterreich', 'salzburg': 'Salzburg',
            'tyrol': 'Tirol', 'vorarlberg': 'Vorarlberg', 'carinthia': 'Kärnten', 'burgenland': 'Burgenland'
        };

        const config = this.getWohnbeihilfeConfig(state);
        if (!config) {
            return { eligible: false, reason: 'Bundesland nicht unterstützt', amount: 0, federalState: state };
        }

        const effectiveHouseholdSize = Math.min(householdSize, 5);
        let incomeLimit = config.incomeLimits[effectiveHouseholdSize] || config.incomeLimits["5"];

        if (config.childBonus && numChildren > 0) {
            incomeLimit += numChildren * config.childBonus;
        }

        if (monthlyNetIncome > incomeLimit) {
            return { eligible: false, reason: 'Einkommen über der Grenze', amount: 0, incomeLimit, federalState: state, federalStateName: stateNames[state] };
        }

        let appropriateSize;
        if (config.appropriateSize) {
            appropriateSize = (config.appropriateSize["1"] || 50) + (householdSize - 1) * (config.appropriateSize.perAdditional || 10);
        } else {
            appropriateSize = 50 + (householdSize - 1) * 10;
        }

        const effectiveSize = Math.min(apartmentSize, appropriateSize);
        const maxHousingCost = effectiveSize * config.maxRatePerSqm;
        const assessableHousingCost = Math.min(monthlyRent, maxHousingCost);

        let reasonableHousingCost;
        if (config.noContributionBelow && monthlyNetIncome <= config.noContributionBelow) {
            reasonableHousingCost = 0;
        } else {
            reasonableHousingCost = monthlyNetIncome * config.minHousingCostPercent;
        }

        let benefit = Math.max(0, assessableHousingCost - reasonableHousingCost);

        if (config.maxBenefit) benefit = Math.min(benefit, config.maxBenefit);

        const incomeRatio = monthlyNetIncome / incomeLimit;
        if (incomeRatio > 0.5) benefit = benefit * (1 - (incomeRatio - 0.5) * 0.8);

        const minBenefit = config.minBenefit || 10;
        if (benefit < minBenefit) {
            return { eligible: false, reason: 'Berechneter Betrag unter Mindestgrenze', amount: 0, incomeLimit, federalState: state, federalStateName: stateNames[state] };
        }

        return {
            eligible: true,
            amount: Math.round(benefit * 100) / 100,
            assessableHousingCost, reasonableHousingCost, appropriateSize, incomeLimit,
            maxBenefit: config.maxBenefit, federalState: state, federalStateName: stateNames[state]
        };
    },

    /**
     * Niederösterreich: Wohnzuschuss „Modell 2009“ nach § 48 NÖ Wohnungsförderungsrichtlinien 2019 (WFRL),
     * für geförderte Wohnungen/Eigenheime (§ 38, § 42 Abs. 1) mit Nutzungsvertrag ab 1.7.2009.
     * Gegengeprüft mit dem Wohnzuschuss-Rechner 2009 des Landes (test/fixtures/noe-wz2009-rechner.json).
     * - Aufwand zum Wohnen = Annuität der Förderungsdarlehen, nicht die Miete (§ 43 Abs. 1); das Feld
     *   „davon Betriebs- und Heizkosten“ wird daher für NÖ nicht verwendet.
     * - Gewichtungsfaktor (§ 48 Abs. 4): 1 + 0,5 Partner + Kinder 0,30 / 0,35 / 0,40 (je weiteres) + 0,10 alleinerziehend.
     *   Nicht abgebildet: sonstige Angehörige, erhöhte Familienbeihilfe/Behinderung, Trennungskinder, Jungbürger.
     * - zumutbarer Wohnungsaufwand = Prozentsatz laut Tabelle (nach gewichtetem Einkommen) × ungewichtetes Einkommen ÷ 12.
     * - anerkennbarer Aufwand = min(Annuität, Deckel × Fläche) × min(1, förderbare ÷ tatsächliche Fläche);
     *   Betriebskostenpauschale je m² der kleineren der beiden Flächen.
     * - Wohnzuschuss in ganzen Euro; nicht über 7 € wird nicht gewährt (§ 44 Abs. 2).
     */
    noeWeightFactor(config, { partner = false, numChildren = 0 } = {}) {
        const w = config.weights;
        let factor = 1 + (partner ? w.partner : 0);
        for (let i = 0; i < numChildren; i++) factor += w.children[Math.min(i, w.children.length - 1)];
        if (!partner && numChildren > 0) factor += w.alleinerziehend;
        return Math.round(factor * 100) / 100;
    },

    // Tabelle § 48 Abs. 4: Obergrenzen einschließlich; gewichtetes Einkommen auf Cent (wie der Rechner des Landes)
    noeZumutbarPct(config, weightedIncome) {
        const cents = Math.round(weightedIncome * 100) / 100;
        const row = config.zumutbarTable.find(r => r.upTo == null || cents <= r.upTo);
        return row.pct;
    },

    noeFoerderbareNutzflaeche(config, persons) {
        const n = Math.max(1, persons);
        if (n < 6) return config.areaByPersons[String(n)];
        const six = config.areaFromSixPersons;
        return six.sixPersons + (n - 6) * six.perFurtherPerson;
    },

    /**
     * Reines Modell (ohne Lohnzettel): incomeYear = jährliches Familieneinkommen Y.
     * amountRaw = gerundeter Betrag wie im Rechner des Landes (vor der 7-€-Grenze, negativ = 0).
     */
    noeWohnzuschussModel(config, { incomeYear, annuitaet, apartmentSize, partner = false, numChildren = 0, persons, benutzbarAb2009 = false }) {
        const r2 = x => Math.round(x * 100) / 100;
        const n = persons ?? (1 + (partner ? 1 : 0) + numChildren);
        const weightFactor = this.noeWeightFactor(config, { partner, numChildren });
        const income = Math.max(0, incomeYear || 0);
        const weightedIncome = r2(income / weightFactor);
        const pctZumutbar = this.noeZumutbarPct(config, weightedIncome);
        const reasonableHousingCost = r2(pctZumutbar / 100 * income / 12);
        const eligibleArea = this.noeFoerderbareNutzflaeche(config, n);
        const size = apartmentSize > 0 ? apartmentSize : eligibleArea;
        const cap = benutzbarAb2009 ? config.aufwandCapPerSqm.from2009 : config.aufwandCapPerSqm.before2009;
        const assessableHousingCost = r2(Math.min(annuitaet, cap * size) * Math.min(1, eligibleArea / size));
        const betriebskostenPauschale = r2(config.betriebskostenPauschalePerSqm * Math.min(eligibleArea, size));
        const diff = r2(assessableHousingCost + betriebskostenPauschale - reasonableHousingCost);
        const amountRaw = diff > 0 ? Math.round(diff) : 0;
        return {
            weightFactor, weightedIncome, pctZumutbar, reasonableHousingCost, eligibleArea,
            assessableHousingCost, betriebskostenPauschale, amountRaw, income
        };
    },

    calculateWohnbeihilfeNoe(params) {
        const { numAdults, numChildren = 0, apartmentSize, familyStatus } = params;
        const config = this.getWohnbeihilfeConfig('lowerAustria');
        const fed = { federalState: 'lowerAustria', federalStateName: 'Niederösterreich' };
        if (!config || !config.zumutbarTable) return { eligible: false, amount: 0, reason: 'Keine Daten für Niederösterreich', ...fed };
        if (!params.gefoerdert) {
            return {
                eligible: false, amount: 0, ...fed,
                reason: 'Wohnzuschuss/Wohnbeihilfe nur für geförderte Wohnungen und Eigenheime (§ 38, § 42 Abs. 1 NÖ Wohnungsförderungsrichtlinien 2019)',
                warning: 'Niederösterreich: Wohnzuschuss und Wohnbeihilfe gibt es nur für geförderte Wohnungen (z. B. Genossenschaftswohnungen) und Eigenheime mit Förderung. Ist Ihre Wohnung gefördert, haken Sie „Geförderte Wohnung“ an und geben Sie die Annuität an.'
            };
        }
        if (!(params.annuitaet > 0)) {
            return {
                eligible: false, amount: 0, ...fed,
                reason: 'Annuität fehlt: Aufwand zum Wohnen ist die Annuität der Förderungsdarlehen, nicht die Miete (§ 43 Abs. 1)',
                warning: 'Ohne Angabe der Annuität kann der Wohnzuschuss nicht berechnet werden (§ 43 Abs. 1: Aufwand zum Wohnen = Annuität der Förderungsdarlehen, nicht die Miete). Sie steht auf der Mietvorschreibung bzw. bei der Hausverwaltung.'
            };
        }

        // Familieneinkommen: je Erwachsenem Jahreslohnzettel Kz 245 − Kz 260 (incomeFacts); Familienbonus Plus und AVAB/AEAB
        // mindern die Lohnsteuer und erhöhen daher das Einkommen (wie Tirol/Salzburg). Familienbeihilfe zählt nicht.
        const incomeMonthly = (params.annualNetLohnzettelMonthly ?? params.monthlyNetIncome) + (params.taxCreditsMonthly || 0);
        const partner = (numAdults ?? (familyStatus === 'married' ? 2 : 1)) >= 2;
        const m = this.noeWohnzuschussModel(config, {
            incomeYear: incomeMonthly * 12,
            annuitaet: params.annuitaet,
            apartmentSize,
            partner,
            numChildren,
            persons: params.householdSize,
            benutzbarAb2009: params.benutzbarAb2009 === true
        });
        const base = {
            programName: config.programName, variant: 'gefoerdert',
            assessableHousingCost: m.assessableHousingCost, betriebskostenPauschale: m.betriebskostenPauschale,
            reasonableHousingCost: m.reasonableHousingCost, weightedIncome: m.weightedIncome, weightFactor: m.weightFactor,
            pctZumutbar: m.pctZumutbar, income: m.income, eligibleArea: m.eligibleArea, annuitaet: params.annuitaet, ...fed,
            warning: 'Wohnzuschuss „Modell 2009“ nach § 48 der NÖ Wohnungsförderungsrichtlinien 2019, gegengeprüft mit dem Wohnzuschuss-Rechner des Landes. Er gilt für geförderte Wohnungen mit Nutzungsvertrag ab 1. Juli 2009; für ältere Verträge (Wohnzuschuss, § 47) und Förderungen vor 1993 (Wohnbeihilfe, § 46) gelten andere Verfahren, die hier nicht nachgebaut sind. Als Einkommen zählt laut Land das Vorjahr (Jahreslohnzettel: Kennzahl 245 minus Kennzahl 260), hier wird Ihr heutiges Einkommen angesetzt. Nicht geprüft: Mindesteinkommen (§ 40 Abs. 3), Begünstigungen (Behinderung, Junges Wohnen, Wohnheim, Jungbürger), Staatsbürgerschaft und Wohnsitzdauer. Deckel 4,00 €/m² (4,50 € bei Benützbarkeit ab 2009) und Betriebskostenpauschale 1,00 €/m² (Landesrechner und Broschüre; die 1,50 € im Richtlinientext stammen von der befristeten 18. Änderung, 3/2024–2/2025) sind vorsichtig angesetzt.'
        };
        if (m.amountRaw <= 0) {
            return { eligible: false, amount: 0, reason: 'Zumutbarer Wohnungsaufwand deckt den anerkennbaren Aufwand', ...base };
        }
        if (m.amountRaw <= config.minAmountExclusive) {
            return { eligible: false, amount: 0, reason: 'Berechneter Betrag nicht über 7 € (§ 44 Abs. 2 NÖ Wohnungsförderungsrichtlinien 2019)', ...base };
        }
        return { eligible: true, amount: m.amountRaw, ...base };
    },

    /**
     * Mietbeihilfenobergrenze nach WMG-VO 2026 § 2 Abs. 1 (inkl. Grundbetrag Wohnen)
     */
    getMietbeihilfeObergrenze(numAdults, numChildren) {
        const og = this.SOZIALHILFE.mietbeihilfeObergrenze;
        if (!og) return 0;
        const idx = Math.min(numChildren, 10) - 1;
        if (numAdults >= 2) {
            return numChildren > 0 ? og.coupleWithChildren[idx] : og.couple;
        }
        return numChildren > 0 ? og.singleParent[idx] : og.single;
    },

    /**
     * Calculate Sozialhilfe/Mindestsicherung (modelled on Wien, WMG + WMG-VO 2026)
     *
     * Bedarf = Mindeststandards (enthalten bereits 25 % Grundbetrag Wohnen)
     *        + Mietbeihilfe (§ 9 Abs. 3 WMG): min(Restmiete, Obergrenze) − Grundbeträge Wohnen
     * Leistung = max(0, Bedarf − anrechenbares Einkommen)
     *
     * Nicht angerechnet (§ 10 Abs. 6 Z 1 WMG, § 7 Abs. 4 SH-GG): Familienbeihilfe,
     * Kinderabsetzbetrag, Familienbonus Plus, AVAB/AEAB. Deshalb wird hier nur das
     * Erwerbsnetto (laufender Bezug) angerechnet — familyBenefits wird bewusst ignoriert.
     * Wiedereinsteiger-Freibetrag: 35 % des Nettoeinkommens (§ 7 Abs. 6 SH-GG).
     */
    calculateSozialhilfe(params) {
        const { householdSize, numChildren, monthlyNetIncome, wiedereinsteiger, monthlyRent } = params;

        const sh = this.SOZIALHILFE;
        const numAdults = Math.max(1, householdSize - numChildren);

        let maxEntitlement = numAdults === 1 ? sh.single : sh.couple;
        maxEntitlement += numChildren * sh.childSupplement;

        const housingBase = (numAdults === 1 ? (sh.singleHousingBase || 0) : 2 * (sh.couplePerPersonHousingBase || 0))
            + numChildren * (sh.childHousingBase || 0);

        // Mietbeihilfe nach § 9 Abs. 3 WMG (alle Haushaltsmitglieder = Bedarfsgemeinschaft)
        const restmiete = Math.max(0, (monthlyRent || 0) - (params.otherHousingBenefits || 0));
        const obergrenze = this.getMietbeihilfeObergrenze(numAdults, numChildren);
        const mietbeihilfe = obergrenze > 0 ? Math.max(0, Math.min(restmiete, obergrenze) - housingBase) : 0;
        const withHousing = maxEntitlement + mietbeihilfe;

        const freibetragRate = wiedereinsteiger ? (sh.wiedereinsteigerFreibetragRate ?? 0.35) : 0;
        const exemptIncome = monthlyNetIncome * freibetragRate;
        const countableIncome = monthlyNetIncome - exemptIncome;
        const benefit = Math.max(0, withHousing - countableIncome);

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            maxEntitlement, withHousing, housingBase, mietbeihilfe, mietbeihilfeObergrenze: obergrenze,
            // kept for backward compatibility of the result shape
            housingSupplement: mietbeihilfe,
            existingIncome: countableIncome, wiedereinsteiger, freibetrag: exemptIncome
        };
    },

    /**
     * Sozialhilfe/Sozialunterstützung der Länder außer Wien (Sozialhilfe-Grundsatzgesetz + Landesrecht 2026).
     * Parameter je Land in benefits-data.json → sozialhilfeLaender.<land> (mit Quelle und Stand).
     *
     * Bedarf = Höchst-/Richtsätze Erwachsene + Kinder (+ Zuschläge Alleinerziehende)
     *          − enthaltener Wohnanteil + Wohnleistung
     * Wohnleistung = min(Wohnkosten, maximaler Wohnanteil) – bzw. der enthaltene Wohnanteil, wenn das Land
     *          keine Kürzung bei geringeren Wohnkosten vorsieht.
     * Leistung = max(0, Bedarf − anrechenbares Einkommen); FB/KAB/AVAB/AEAB/FB+ werden nicht angerechnet
     * (§ 7 Abs. 4 SH-GG). Wohnbeihilfe: je Land angerechnet, auf den Wohnanteil angerechnet oder ausgeschlossen.
     */
    calculateSozialhilfeLand(params, state) {
        const cfg = this.data?.sozialhilfeLaender?.[state];
        if (!cfg) return null;
        const { numChildren, monthlyNetIncome, wiedereinsteiger, monthlyRent = 0, familyStatus, housingType,
            wohnbeihilfe = 0, monthlyGross = 0 } = params;
        const numAdults = familyStatus === 'married' ? 2 : 1;
        const singleParent = numAdults === 1 && numChildren > 0;

        const adults = numAdults === 1 ? cfg.single : 2 * cfg.couplePerPerson;

        // Kinder: degressiv nach Anzahl (Satz je Kind abhängig von der Gesamtzahl) oder marginal je Rang
        let minors = 0;
        if (numChildren > 0) {
            const r = cfg.minorRates;
            if (cfg.minorRatesMode === 'byRank') {
                for (let i = 0; i < numChildren; i++) minors += r[Math.min(i, r.length - 1)];
            } else {
                minors = numChildren * r[Math.min(numChildren, r.length) - 1];
            }
        }

        let supplements = 0;
        if (singleParent && cfg.singleParentSupplement) {
            const sp = cfg.singleParentSupplement;
            for (let i = 0; i < numChildren; i++) supplements += sp[Math.min(i, sp.length - 1)];
        }

        const h = cfg.housing;
        const housingBase = adults + (h.includesMinors ? minors : 0) + (h.includesSupplements ? supplements : 0);
        const includedHousing = h.share * housingBase;
        let maxShare = h.maxShare ?? h.share;
        if (h.ownerShare != null && (housingType === 'owned' || housingType === 'loan')) {
            maxShare = Math.min(maxShare, h.ownerShare);
        }
        let housingMax = maxShare * housingBase;
        if (h.capByHouseholdSize) {
            const caps = h.capByHouseholdSize;
            housingMax = Math.min(housingMax, caps[Math.min(numAdults + numChildren, caps.length) - 1]);
        }
        if (h.singleCap != null && numAdults === 1 && numChildren === 0) {
            housingMax = Math.min(housingMax, h.singleCap);
        }
        const housingCost = monthlyRent + (h.pauschalePct ? h.pauschalePct * (adults + minors) : 0);

        let housing;
        if (h.reduceToActualCost) {
            housing = Math.min(housingCost, housingMax);
        } else {
            housing = Math.max(includedHousing, Math.min(housingCost, housingMax));
        }

        let need = adults + minors + supplements - includedHousing + housing;

        // Wohnbeihilfe
        let countableExtra = 0;
        if (cfg.wohnbeihilfe === 'housing') {
            need -= Math.min(wohnbeihilfe, housing);
        } else if (cfg.wohnbeihilfe === 'income') {
            countableExtra = wohnbeihilfe;
        }

        // Freibeträge für Erwerbseinkommen
        let exempt = 0;
        const fb = cfg.freibetrag || {};
        if (fb.fixedIfEmployed != null && monthlyGross > 0) {
            exempt = Math.min(monthlyNetIncome, fb.fixedIfEmployed);
        } else if (wiedereinsteiger && fb.rate) {
            exempt = monthlyNetIncome * fb.rate;
            if (fb.cap != null) exempt = Math.min(exempt, fb.cap);
        }
        const countableIncome = Math.max(0, monthlyNetIncome - exempt) + countableExtra;
        const benefit = Math.max(0, need - countableIncome);

        return {
            eligible: benefit > 0,
            amount: Math.round(benefit * 100) / 100,
            maxEntitlement: adults + minors + supplements,
            withHousing: need,
            housingBase: includedHousing,
            housing,
            housingSupplement: Math.max(0, housing - includedHousing),
            mietbeihilfe: 0,
            existingIncome: countableIncome,
            wiedereinsteiger, freibetrag: exempt,
            federalState: state
        };
    },

    /**
     * Calculate childcare costs
     */
    calculateChildcareCosts(params) {
        const { children, federalState } = params;

        if (!children || children.length === 0) {
            return { total: 0, breakdown: [] };
        }

        const costs = this.CHILDCARE_COSTS[federalState];
        if (!costs) return { total: 0, breakdown: [] };

        let total = 0;
        const breakdown = [];

        children.forEach((child, index) => {
            if (child.inChildcare && child.age < 6) {
                const careCost = costs.model === 'sozialstaffel'
                    ? this.getSozialstaffelBeitrag(costs, child, children.length, params.familyNetIncome || 0)
                    : (child.fullDay ? costs.fullDay
                        : (costs.freeHalfDayFromAge != null && child.age >= costs.freeHalfDayFromAge ? 0 : costs.halfDay));
                const mealCost = costs.meals;
                const childTotal = careCost + mealCost;

                total += childTotal;
                breakdown.push({ index, age: child.age, fullDay: child.fullDay, careCost, mealCost, total: childTotal });
            }
        });

        return { total: Math.round(total * 100) / 100, breakdown, federalState: costs.name };
    },

    /**
     * Steiermark: sozial gestaffelter Elternbeitrag (Land Steiermark, Kinderbetreuungsjahr 2026/27).
     * Stufe nach monatlichem Familiennetto (ohne 13./14. Bezug, ohne FB/KAB), Rückstufung um eine Stufe
     * je weiterem Kind mit Familienbeihilfe. Halbtags = 5–6 h, ganztags = 9–10 h täglich.
     * Verpflichtendes Kindergartenjahr (Alter 5): bis 6 h täglich beitragsfrei.
     */
    getSozialstaffelBeitrag(costs, child, numChildren, familyNetIncome) {
        const limits = costs.incomeLimits;
        let stage = limits.findIndex(limit => familyNetIncome <= limit);
        if (stage === -1) stage = limits.length;
        stage = Math.max(0, stage - Math.max(0, numChildren - 1));
        let table;
        if (child.age < 3) table = costs.tables.under3;
        else if (child.age === 5) table = costs.tables.pflichtjahr;
        else table = costs.tables.from3;
        const row = child.fullDay ? table.fullDay : table.halfDay;
        if (typeof row === 'number') return row;
        return row[Math.min(stage, row.length - 1)];
    },

    /**
     * Haushaltswerte aus dem Steuerrechner, die Länderverfahren brauchen
     * (Steiermark: Jahresnetto inkl. Sonderzahlungen, Steuer vor Absetzbeträgen).
     */
    incomeFacts(taxResult, partnerTaxResult = null) {
        const one = t => t ? {
            annualNet: t.annualNet || 0,
            credits: Math.max(0, (t.tariffTax || 0) - (t.annualTaxLaufend || 0)),
            // Niederösterreich: Jahreslohnzettel Kennzahl 245 (ohne 13./14. Bezug) minus Kennzahl 260 (gesamte Lohnsteuer)
            lohnzettel: Math.max(0, 12 * ((t.gross || 0) - (t.socialSecurity?.total || 0)) - (t.annualTax || 0))
        } : { annualNet: 0, credits: 0, lohnzettel: 0 };
        const a = one(taxResult);
        const b = one(partnerTaxResult);
        return {
            annualNetHousehold: a.annualNet + b.annualNet,
            absetzbetraegeHousehold: a.credits + b.credits,
            annualNetOwn: a.annualNet,
            annualNetPartner: b.annualNet,
            annualNetLohnzettelHousehold: a.lohnzettel + b.lohnzettel
        };
    },

    /**
     * Belegstatus je Bundesland und Kategorie (Sozialhilfe, Wohnbeihilfe, Kinderbetreuung)
     */
    getLandStatus(state) {
        return this.data?.laenderStatus?.[state] || null;
    },

    LAND_CATEGORIES: [
        ['sozialhilfe', 'Sozialhilfe'],
        ['wohnbeihilfe', 'Wohnbeihilfe'],
        ['kinderbetreuung', 'Kinderbetreuung']
    ],

    /**
     * Hinweis zum Belegstand des gewählten Bundeslandes (für die Ergebnisanzeige).
     * Liefert je Kategorie den Status-Text; Länder bzw. Kategorien ohne belegte Werte
     * werden als „Wiener Werte, ungeprüft“ bzw. mit ihrem ungeprüft-Label ausgewiesen.
     */
    getLandNote(state, benefits = null) {
        const st = this.getLandStatus(state);
        const name = st?.name || this.data?.sozialhilfeLaender?.[state]?.name || state;
        const items = this.LAND_CATEGORIES.map(([key, title]) => {
            let entry = st?.[key];
            if (!entry) entry = { status: 'ungeprüft', label: 'Wiener Werte, ungeprüft' };
            if (key === 'sozialhilfe' && benefits?.sozialhilfe?.fallbackWien) {
                entry = { status: 'ungeprüft', label: 'Wiener Werte, ungeprüft' };
            }
            return { key, title, status: entry.status, label: entry.label };
        });
        return {
            name,
            stand: st?.sozialhilfe?.stand || null,
            items,
            ungeprueft: items.some(i => i.status !== 'belegt'),
            text: `${name}: ` + items.map(i => `${i.title} ${i.label}`).join(' · ')
        };
    },

    /**
     * Optionale Wohn-Felder normalisieren (leer, ungültig oder unpassend = null bzw. false):
     * gemeinde (String), betriebskostenInput (0 ≤ BK ≤ Miete, nur bei Miete), gefoerdert, annuitaet (nur wenn gefördert, > 0)
     */
    optionalHousingFields(situation) {
        const num = v => {
            if (v == null || v === '') return null;
            const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
            return Number.isFinite(n) ? n : null;
        };
        const gemeinde = typeof situation.gemeinde === 'string' && situation.gemeinde.trim() !== '' ? situation.gemeinde.trim() : null;
        const rent = situation.monthlyRent || 0;
        const bk = num(situation.betriebskosten);
        const isRent = (situation.housingType || 'rent') === 'rent';
        const betriebskostenInput = isRent && bk != null && bk >= 0 && bk <= rent ? bk : null;
        const gefoerdert = situation.gefoerdert === true;
        const ann = num(situation.annuitaet);
        const annuitaet = gefoerdert && ann != null && ann > 0 ? ann : null;
        return { gemeinde, betriebskostenInput, gefoerdert, annuitaet };
    },

    /**
     * Calculate all benefits for a given situation
     */
    calculateAllBenefits(situation) {
        const {
            monthlyGross = 0, monthlyNet, partnerNetIncome = 0, combinedMonthlyNet, annualTax,
            familyStatus, childrenAges, children, partnerIncome = 0, monthlyRent, apartmentSize, federalState
        } = situation;

        const householdNetIncome = combinedMonthlyNet ?? (monthlyNet + partnerNetIncome);
        const numChildren = childrenAges ? childrenAges.length : 0;
        const numAdults = familyStatus === 'married' ? 2 : 1;
        const householdSize = numAdults + numChildren;

        const familienbeihilfe = this.calculateFamilienbeihilfe(childrenAges);
        const avab = this.calculateAlleinverdienerAbsetzbetrag(familyStatus, numChildren, partnerIncome * 12); // Näherung für "Einkünfte" des Partners (Brutto x 12)

        // Familienbonus Plus mindert die Lohnsteuer auf den laufenden Bezug (nach VAB).
        const taxLiability = situation.annualTaxLaufend ?? annualTax ?? 0;
        const familienbonus = this.calculateFamilienbonusPlus(childrenAges, taxLiability, {
            tariffTax: situation.tariffTax ?? taxLiability,
            eligible: avab.eligible && monthlyGross > 0
        });
        // AVAB/AEAB wird bei geringer Steuer im Rahmen der Veranlagung ausbezahlt (§ 33 Abs. 8 EStG)
        const totalTaxCredits = avab.annualCredit + familienbonus.usedBonus;

        // Steiermark: Jahresnetto inkl. Sonderzahlungen / 12 mit Steuer vor Absetzbeträgen (StWUG-DVO § 2)
        const annualIncomeMonthly = situation.annualNetHousehold != null
            ? (situation.annualNetHousehold - (situation.absetzbetraegeHousehold || 0)) / 12
            : undefined;

        let wohnbeihilfe = { eligible: false, amount: 0 };
        if (monthlyRent > 0) {
            const wohnParams = {
                householdSize, numAdults, numChildren, childrenAges: childrenAges || [],
                monthlyNetIncome: householdNetIncome, monthlyRent, apartmentSize,
                annualIncomeMonthly,
                annualNetMonthly: situation.annualNetHousehold != null ? situation.annualNetHousehold / 12 : undefined,
                annualNetOwnMonthly: situation.annualNetOwn != null ? situation.annualNetOwn / 12 : undefined,
                annualNetPartnerMonthly: situation.annualNetPartner != null ? situation.annualNetPartner / 12 : undefined,
                annualNetLohnzettelMonthly: situation.annualNetLohnzettelHousehold != null ? situation.annualNetLohnzettelHousehold / 12 : undefined,
                taxCreditsMonthly: situation.annualNetHousehold != null ? totalTaxCredits / 12 : 0,
                familienbonusMonthly: situation.annualNetHousehold != null ? familienbonus.usedBonus / 12 : 0,
                housingType: situation.housingType,
                familyStatus,
                weeklyHours: situation.weeklyHours,
                monthlyGross: situation.monthlyGross,
                partnerIncome: situation.partnerIncome,
                familienbeihilfeMonthly: familienbeihilfe.baseAmount + familienbeihilfe.siblingBonus,
                // Optionale Felder (leer = bisherige Rechnung); nur Salzburg, Tirol, Vorarlberg, Kärnten, Burgenland und
                // Niederösterreich (nur gefoerdert/annuitaet, für jede Wohnform) lesen sie
                ...this.optionalHousingFields(situation)
            };

            switch (federalState) {
                case 'vienna': wohnbeihilfe = this.calculateWohnbeihilfeVienna(wohnParams); break;
                case 'steiermark': wohnbeihilfe = this.calculateWohnbeihilfeSteiermark(wohnParams); break;
                case 'upperAustria': wohnbeihilfe = this.calculateWohnbeihilfeOOE(wohnParams); break;
                case 'salzburg': wohnbeihilfe = this.calculateWohnbeihilfeSalzburg(wohnParams); break;
                case 'tyrol': wohnbeihilfe = this.calculateWohnbeihilfeTirol(wohnParams); break;
                case 'vorarlberg': wohnbeihilfe = this.calculateWohnbeihilfeVorarlberg(wohnParams); break;
                case 'carinthia': wohnbeihilfe = this.calculateWohnbeihilfeKaernten(wohnParams); break;
                case 'burgenland': wohnbeihilfe = this.calculateWohnbeihilfeBurgenland(wohnParams); break;
                case 'lowerAustria': wohnbeihilfe = this.calculateWohnbeihilfeNoe(wohnParams); break;
                default: wohnbeihilfe = this.calculateWohnbeihilfeGeneric(wohnParams, federalState); break;
            }
        }

        const shCfg = this.data?.sozialhilfeLaender?.[federalState];
        let sozialhilfe;
        if (federalState !== 'vienna' && shCfg) {
            const shParams = {
                numChildren, familyStatus, housingType: situation.housingType, monthlyGross,
                monthlyNetIncome: shCfg.incomeBasis === 'jahr12' && situation.annualNetHousehold != null
                    ? situation.annualNetHousehold / 12
                    : householdNetIncome,
                wiedereinsteiger: situation.wiedereinsteiger || false,
                monthlyRent: monthlyRent || 0
            };
            if (shCfg.wohnbeihilfe === 'excluded') {
                // Kein Anspruch auf Wohnbeihilfe/-unterstützung, wenn Anspruch auf Sozialhilfe besteht
                sozialhilfe = this.calculateSozialhilfeLand(shParams, federalState);
                if (sozialhilfe.amount > 0 && wohnbeihilfe.amount > 0) {
                    wohnbeihilfe = { ...wohnbeihilfe, eligible: false, amount: 0, reason: 'Kein Anspruch bei Anspruch auf Sozialhilfe/Sozialunterstützung' };
                }
            } else {
                sozialhilfe = this.calculateSozialhilfeLand({ ...shParams, wohnbeihilfe: wohnbeihilfe.amount }, federalState);
            }
        } else {
            // Wien (WMG/WMG-VO 2026); Fallback für Länder ohne belegte Werte: Wiener Werte, ungeprüft
            sozialhilfe = this.calculateSozialhilfe({
                householdSize, numChildren, monthlyNetIncome: householdNetIncome,
                wiedereinsteiger: situation.wiedereinsteiger || false,
                monthlyRent: monthlyRent || 0
            });
            if (federalState !== 'vienna') sozialhilfe.fallbackWien = true;
        }

        // Wien: Wohnbeihilfe und Mindestsicherung schließen einander aus (§ 3 Abs. 5 WrWbG).
        // Angesetzt wird die für den Haushalt günstigere Leistung.
        if (federalState === 'vienna' && sozialhilfe.amount > 0 && wohnbeihilfe.amount > 0) {
            if (wohnbeihilfe.amount >= sozialhilfe.amount) {
                sozialhilfe = { ...sozialhilfe, eligible: false, amount: 0, excludedBy: 'wohnbeihilfe' };
            } else {
                wohnbeihilfe = { ...wohnbeihilfe, eligible: false, amount: 0, reason: 'Kein Anspruch bei Bezug von Mindestsicherung' };
            }
        }

        const totalMonthlyBenefits = familienbeihilfe.total + wohnbeihilfe.amount + (familienbonus.monthlyKindermehrbetrag || 0) + sozialhilfe.amount;
        const childcareCosts = this.calculateChildcareCosts({ children, federalState, familyNetIncome: householdNetIncome });
        const trueNetIncome = householdNetIncome + (totalTaxCredits / 12);
        const totalHouseholdIncome = trueNetIncome + totalMonthlyBenefits - childcareCosts.total;

        // "Was bleibt": Haushaltskasse minus Wohnkosten (Miete/Kredit)
        const disposableIncome = Math.max(0, totalHouseholdIncome - (monthlyRent || 0));

        return {
            familienbeihilfe, avab, familienbonus, wohnbeihilfe, sozialhilfe, childcareCosts,
            totalTaxCredits, totalMonthlyBenefits, totalHouseholdIncome, householdSize,
            disposableIncome, housingCost: monthlyRent || 0, trueNetIncome
        };
    }
};

// Export for use in Node (tests); in the browser the data is fetched by loadData()
if (typeof module !== 'undefined' && module.exports) {
    BenefitsCalculator.setData(require('./data/benefits-data.json'));
    module.exports = BenefitsCalculator;
}
