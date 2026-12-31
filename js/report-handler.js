let myChart = null; // Global variable to store the chart instance
import { 
    calculateMonthlyPayment, calculateMonthlyPaymentBreakdown, extractIncomes, extractIncomesDetails, calculateAPR, 
    findPivotYear, calculateRentLosses, calculatePurchaseLosses,
    findPivotPoint, calculateCumulativeRentCosts, calculateCumulativePurchaseCosts
} from './form-handler.js';
import { loadTranslations } from './handle-language.js';
import { forceLightMode, restoreMode } from './dark-mode.js';
// import Chart from './chart.js/auto';
// import zoomPlugin from './chartjs-plugin-zoom';

/**
 * Updates the summary section with the repayment point (years and months) and cumulative purchase losses.
 * @param {Object|number} pivot - Either a pivot point object {years, months, totalMonths} or a year number
 * @param {number} cumulativePurchase - Cumulative purchase losses at pivot point
 * @param {Object} translations - Translation object
 * @param {boolean} resaleWithLoanRepayment - Whether the pivot assumes a resale with loan repayment
 */
export function updateSummary(pivot, cumulativePurchase, translations = {}, resaleWithLoanRepayment = false) {
    let repaymentYear, repaymentMonth, totalMonths;
    
    // Handle both old format (number) and new format (object)
    if (typeof pivot === 'number') {
        repaymentYear = pivot;
        repaymentMonth = 0;
        totalMonths = pivot * 12;
    } else {
        repaymentYear = pivot.years;
        repaymentMonth = pivot.months || 0;
        totalMonths = pivot.totalMonths;
    }
    
    // Update the year display
    document.getElementById('repaymentYearDisplay').textContent = repaymentYear;
    
    // For the month display and labels, handle based on whether we have monthly precision
    // Check if the new elements exist (they might not in tests or old HTML)
    const repaymentMonthDisplay = document.getElementById('repaymentMonthDisplay');
    const summaryAnd = document.getElementById('summary-and');
    const summaryMonthsLabel = document.getElementById('summary-months-label');
    const summaryYearsLabel = document.getElementById('summary-years-label');
    
    // Only update month-related elements if they all exist
    const hasMonthElements = repaymentMonthDisplay && summaryAnd && summaryMonthsLabel && summaryYearsLabel;
    
    if (hasMonthElements) {
        // Always show years label
        const yearsText = repaymentYear === 1 
            ? (translations.year || 'year') 
            : (translations.years || 'years');
        summaryYearsLabel.textContent = ' ' + yearsText + ' ';
        summaryYearsLabel.style.display = 'inline';
        
        if (repaymentMonth > 0) {
            // Show months with proper translation
            repaymentMonthDisplay.textContent = repaymentMonth;
            summaryAnd.textContent = (translations.and || 'and') + ' ';
            const monthsText = repaymentMonth === 1 
                ? (translations.month || 'month') 
                : (translations.months || 'months');
            summaryMonthsLabel.textContent = ' ' + monthsText;
            summaryAnd.style.display = 'inline';
            repaymentMonthDisplay.style.display = 'inline';
            summaryMonthsLabel.style.display = 'inline';
        } else {
            // Hide month-related elements if no months
            repaymentMonthDisplay.textContent = '';
            summaryAnd.textContent = '';
            summaryMonthsLabel.textContent = '';
            summaryAnd.style.display = 'none';
            repaymentMonthDisplay.style.display = 'none';
            summaryMonthsLabel.style.display = 'none';
        }
    }
    
    document.getElementById('cumulativePurchaseDisplay').innerHTML = `<strong>${cumulativePurchase.toFixed(0)}\u00A0€</strong>`;

    const resaleRepaymentNote = document.getElementById('summary-resale-repayment');
    if (resaleRepaymentNote) {
        resaleRepaymentNote.textContent = translations.summaryResaleRepayment
            || 'À cette échéance, le bien est revendu et le prêt est remboursé.';
        // Always reapply the state so a previous simulation cannot leave the
        // note visible after the resale or repayment option has changed.
        resaleRepaymentNote.hidden = !resaleWithLoanRepayment;
    }

    // Adapt the discourse when the cumulative purchase cost at the pivot is negative
    // (e.g. with a large deferral the purchase cumulative is never above the rent
    // cumulative except in the first year): a negative cumulative cost is a gain, not
    // an expense, so the summary must say that buying is already more advantageous
    const summaryPart2 = document.getElementById('summary-part2');
    if (summaryPart2 && cumulativePurchase < 0) {
        summaryPart2.textContent = translations.summaryPart2Gain
            || ", l'achat est déjà plus avantageux que la location. À ce moment-là, le cumul d'achat (négatif, donc un gain) est d'environ ";
    }
    
    // Calculate yearly and monthly averages
    const years = totalMonths / 12;
    const yearlyAverage = years > 0 ? cumulativePurchase / years : 0;
    const monthlyAverage = yearlyAverage / 12;
    
    document.getElementById('yearlyAverageDisplay').innerHTML = `<strong>${yearlyAverage.toFixed(0)}&nbsp;€</strong>`;
    document.getElementById('monthlyAverageDisplay').innerHTML = `<strong>${monthlyAverage.toFixed(0)}&nbsp;€</strong>`;
}

/**
 * Formats the deferred part of the additional incomes for the choices table.
 * Amounts in `incomeDetails` are annual; the displayed details are monthly.
 * A legacy formatted string is accepted for callers of the PDF helper.
 */
export function formatIncomeDeferralDetails(incomeDetails, translations = {}) {
    if (typeof incomeDetails === 'string') return incomeDetails;
    if (!Array.isArray(incomeDetails)) return '';

    const incomes = incomeDetails
        .map(income => ({
            annualIncome: Number(income && income.annualIncome),
            deferralMonths: Math.max(0, Math.round(Number(income && income.deferralMonths) || 0))
        }))
        .filter(income => Number.isFinite(income.annualIncome) && income.annualIncome > 0);
    const deferredIncomes = incomes.filter(income => income.deferralMonths > 0);
    if (deferredIncomes.length === 0) return '';

    const getMonthLabel = income => income.deferralMonths === 1
        ? (translations.month || 'mois')
        : (translations.months || 'mois');

    // With one income, the main cell already shows its amount: only the start
    // date is useful, without repeating the amount after "dont"/"including".
    if (incomes.length === 1) {
        const income = deferredIncomes[0];
        const from = translations.choiceIncomeDeferralFrom || 'à partir de';
        return `${from} ${income.deferralMonths} ${getMonthLabel(income)}`;
    }

    const prefix = translations.choiceIncomesDetailPrefix || 'dont';
    const after = translations.choiceIncomeDeferralAfter || 'au bout de';
    const details = deferredIncomes.map(income =>
        `${(income.annualIncome / 12).toFixed(2)} € ${after} ${income.deferralMonths} ${getMonthLabel(income)}`
    );

    return `${prefix} ${details.join(', ')}.`;
}

/**
 * Generates a financial report based on form inputs.
 */
export async function generateReport() {
    const {
        price, notary, appreciationRate, agencyCommission, contribution,
        interestRate, loanDuration, insuranceRate, fictitiousRent,
        buyHousingTax, rentingHousingTax, propertyTax, fictitiousRentRate,
        propertyTaxRate, coOwnershipFees, coOwnershipRate = 0, fileFees, maxDuration, rentingPropertyTaxRate,
        workCost, deferralMonths, noResale, repayLoanOnResale
    } = getReportFormValues();

    const { notaryFees, agencyCommissionFees, purchaseTotal, borrowedAmount } = calculatePurchaseTotals(price, notary, agencyCommission, fileFees, contribution, workCost);
    // With a total deferral, interest is capitalized during the deferral months,
    // then the payment is recalculated over the remaining duration
    const totalLoanMonths = loanDuration * 12;
    const effectiveLoanMonths = Math.max(0, totalLoanMonths - deferralMonths);
    const capitalizedBorrowedAmount = borrowedAmount * Math.pow(1 + interestRate / 12, deferralMonths);
    const monthlyPayment = calculateMonthlyPayment(capitalizedBorrowedAmount, effectiveLoanMonths / 12, interestRate, insuranceRate);
    const loanTotalCost = monthlyPayment * effectiveLoanMonths;
    // Compute total interest and total insurance separately using the precise
    // monthly breakdown (insurance is calculated on the remaining balance, so it
    // decreases over time — unlike the legacy constant approximation)
    let totalInterestCost = 0;
    let totalInsuranceCost = 0;
    for (let m = 0; m < effectiveLoanMonths; m++) {
        const bd = calculateMonthlyPaymentBreakdown(borrowedAmount, interestRate, loanDuration, insuranceRate, m, deferralMonths);
        totalInterestCost += bd.interest;
        totalInsuranceCost += bd.insurance;
    }
    const cumulIncomes = extractIncomes();
    const incomeDetails = extractIncomesDetails();
    const cumulMonthlyIncomes = cumulIncomes / 12;
    const APR = calculateAPR();

    // Use monthly precision calculations with existing functions
    // Map report-handler parameter names to form-handler parameter names
    // Ensure all values are valid numbers (not NaN)
    const safe = (val) => (typeof val === 'number' && !isNaN(val) && isFinite(val)) ? val : 0;
    
    const pivotParams = {
        price: safe(price),
        notaryRate: safe(notary),
        agencyCommissionRate: safe(agencyCommission),
        fileFees: safe(fileFees),
        contribution: safe(contribution),
        workCost: safe(workCost),
        annualInterestRate: safe(interestRate),
        loanDurationYears: safe(loanDuration),
        deferralMonths: Math.max(0, Math.round(safe(deferralMonths))),
        annualInsuranceRate: safe(insuranceRate),
        annualPropertyTax: safe(propertyTax),
        annualPropertyTaxRate: safe(propertyTaxRate),
        buyHousingTax: safe(buyHousingTax),
        coOwnershipFees: safe(coOwnershipFees),
        annualCoOwnershipRate: safe(coOwnershipRate),
        annualAppreciationRate: safe(appreciationRate),
        annualIncomes: safe(cumulIncomes),
        // Per-income deferral: each additional income starts after its own deferral
        incomes: incomeDetails.map(d => ({ annualIncome: safe(d.annualIncome), deferralMonths: Math.max(0, Math.round(d.deferralMonths || 0)) })),
        noResale: !!noResale,
        repayLoanOnResale: !noResale && !!repayLoanOnResale,
        baseMonthlyRent: safe(fictitiousRent),
        annualRentRate: safe(fictitiousRentRate),
        monthlyRentingPropertyTax: safe(rentingHousingTax) / 12,
        rentingPropertyTaxRate: safe(rentingPropertyTaxRate),
        maxDurationYears: safe(maxDuration)
    };

    // Find pivot point with monthly precision; the horizon is extended when no
    // crossing is found within the base horizon (e.g. when the property is kept)
    const pivot = findPivotPointAdaptive(pivotParams);
    
    // Calculate maximum duration to display (in years)
    // Keep the base simulation horizon when income moves the pivot earlier:
    // otherwise the rent series is truncated and appears to stop unexpectedly.
    const maxCalculatedDurationYears = Math.max(
        loanDuration,
        pivotParams.maxDurationYears,
        Math.ceil(pivot.totalMonths / 12) + 4
    );

    // Generate annual data for the chart from monthly calculations
    // Note: calculateCumulativePurchaseCosts and calculateCumulativeRentCosts use 0-based monthIndex
    // The purchase cumulative is NOT clamped at 0: in real life the net cumulative
    // purchase cost can be negative (e.g. thanks to a deferral, while the property
    // appreciates no loan payment is made). The chart draws that negative portion
    // as a dashed line below the zero axis.
    const cumulRent = [];
    const cumulativePurchase = [];

    for (let year = 1; year <= maxCalculatedDurationYears; year++) {
        const monthIndex = year * 12; // Convert to 0-based month index
        cumulRent.push(calculateCumulativeRentCosts(pivotParams, monthIndex));
        cumulativePurchase.push(calculateCumulativePurchaseCosts(pivotParams, monthIndex));
    }

    // Get cumulative purchase cost at pivot point for summary
    const cumulativePurchaseUntilRepayment = calculateCumulativePurchaseCosts(pivotParams, pivot.totalMonths);

    const language = document.getElementById('language-select').value;
    const translations = await loadTranslations(language);
    updateSummary(
        pivot,
        cumulativePurchaseUntilRepayment,
        translations,
        !noResale && !!repayLoanOnResale
    );

    const simulationContainer = document.getElementById('simulation');
    simulationContainer.className = 'simulation';
    simulationContainer.innerHTML = '';
    simulationContainer.appendChild(createSectionTitle(translations.reportTitle));

    // "Choices" section first: it states the decisions the simulation is based on
    // (resale or not, loan repayment on resale, additional incomes during purchase,
    // total deferral), so that a printed report is self-explanatory for a bank or a broker
    const deferralMonthsRounded = Math.max(0, Math.round(safe(deferralMonths)));
    // Keep the total monthly income and its deferred details in the same cell.
    const incomeDeferralText = formatIncomeDeferralDetails(incomeDetails, translations);
    const incomeChoiceValue = cumulMonthlyIncomes > 0
        ? `<strong>${cumulMonthlyIncomes.toFixed(2)}\u00A0€/${translations.month || 'mois'}</strong>${incomeDeferralText ? `<br><small>${incomeDeferralText}</small>` : ''}`
        : (translations.choiceNoIncomes || 'Aucun');
    const choicesRows = [
        { label: translations.choiceResaleLabel, value: `<strong>${noResale ? (translations.choiceResaleNoDesc || 'Non') : (translations.choiceResaleYesDesc || 'Oui')}</strong>` },
        { label: translations.choiceIncomesLabel, value: incomeChoiceValue },
        { label: translations.choiceDeferralLabel, value: `<strong>${deferralMonthsRounded}\u00A0${translations.months || 'mois'}</strong>` }
    ];
    if (!noResale) {
        choicesRows.splice(1, 0, {
            label: translations.choiceRepayLoanLabel || 'Loan repayment on resale',
            value: `<strong>${repayLoanOnResale
                ? (translations.choiceRepayLoanYesDesc || 'Yes — the outstanding balance is paid from the resale proceeds')
                : (translations.choiceRepayLoanNoDesc || 'No — the outstanding balance is not paid from the resale proceeds')}</strong>`
        });
    }
    simulationContainer.appendChild(createCollapsibleResultsSection(translations.reportChoices, choicesRows));

    const purchaseRows = [
        { label: translations.reportPrice, value: `<strong>${price.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportNotaryFees, value: `<strong>${notaryFees.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportAgencyCommission, value: `<strong>${agencyCommissionFees.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportWorkCost, value: `<strong>${workCost.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportPurchaseTotal, value: `<strong>${purchaseTotal.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportCoOwnership, value: `<strong>${coOwnershipFees.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportCoOwnershipRate, value: `${(safe(coOwnershipRate) * 100).toFixed(2)}\u00A0%` },
        { label: translations.reportBuyHousingTax, value: `<strong>${buyHousingTax.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportPropertyTax, value: `<strong>${propertyTax.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportPropertyTaxRate, value: `${(propertyTaxRate * 100).toFixed(2)}\u00A0%` },
        { label: translations.reportAppreciationRate, value: `${(appreciationRate * 100).toFixed(2)}\u00A0%` }
    ];
    // The additional incomes during purchase are part of the "buy" scenario:
    // they are deducted from the cumulative purchase cost, so show them here too
    if (cumulMonthlyIncomes > 0) {
        purchaseRows.push({ label: translations.reportMonthlyAgregatedIncome, value: `<strong>${cumulMonthlyIncomes.toFixed(2)}\u00A0€</strong>` });
    }
    purchaseRows.push({ label: translations.reportResale, value: `<strong>${noResale ? (translations.no || 'Non') : (translations.yes || 'Oui')}</strong>` });
    if (!noResale) {
        purchaseRows.push({
            label: translations.reportRepayLoanOnResale || translations.choiceRepayLoanLabel || 'Loan repayment on resale',
            value: `<strong>${repayLoanOnResale ? (translations.yes || 'Yes') : (translations.no || 'No')}</strong>`
        });
    }
    simulationContainer.appendChild(createCollapsibleResultsSection(
        translations.reportPurchase,
        purchaseRows
    ));

    simulationContainer.appendChild(createCollapsibleResultsSection(
        translations.reportLoan,
        [
            { label: translations.contribution, value: `<strong>${contribution.toFixed(2)}\u00A0€</strong>` },
            { label: translations.reportBorrowedAmount, value: `<strong>${borrowedAmount.toFixed(2)}\u00A0€</strong>` },
            { label: translations.reportInsuranceRate, value: `${(insuranceRate * 100).toFixed(2)}\u00A0%` },
            { label: translations.reportInterestRate, value: `${(interestRate * 100).toFixed(2)}\u00A0%` },
            { label: translations.reportAPR, value: `${APR.toFixed(2)}\u00A0%` },
            { label: translations.reportDeferralMonths, value: `${deferralMonths}` },
            { label: translations.reportMonthlyPayment, value: `<strong>${monthlyPayment.toFixed(2)}\u00A0€</strong>` },
            { label: translations.reportTotalInterests, value: `<strong>${totalInterestCost.toFixed(2)}\u00A0€</strong>` },
            { label: translations.reportTotalInsurance, value: `<strong>${totalInsuranceCost.toFixed(2)}\u00A0€</strong>` },
            { label: translations.reportLoanTotalCost, value: `<strong>${loanTotalCost.toFixed(2)}\u00A0€</strong>` }
        ]
    ));

    // The additional incomes during purchase only apply to the buy scenario, so they
    // are shown in the purchase section above, not here in the renting section
    const rentingRows = [
        { label: translations.reportFictitiousMonthlyRent, value: `<strong>${fictitiousRent.toFixed(2)}\u00A0€</strong>` },
        { label: translations.reportFictitiousRentEvolutionRate, value: `${(fictitiousRentRate * 100).toFixed(2)}\u00A0%` },
        { label: translations.reportRentingHousingTax, value: `<strong>${rentingHousingTax.toFixed(2)}\u00A0€</strong>` }
    ];
    simulationContainer.appendChild(createCollapsibleResultsSection(translations.reportRenting, rentingRows));

    await generateChart(cumulRent, cumulativePurchase, maxCalculatedDurationYears);
    setupPDFDownloadSection(translations);
    // setupResetZoomButton(translations);
}

/**
 * Generates a chart comparing rent vs. purchase losses with zoom functionality.
 * The purchase curve is drawn with its real (unclamped) values: segments where the
 * cumulative purchase cost is negative are drawn below the zero axis as a dashed line.
 * @param {number[]} cumulRent - Cumulative rent costs per year
 * @param {number[]} cumulativePurchase - Cumulative purchase costs per year (unclamped, may be negative)
 * @param {number} maxDuration - Number of years displayed
 * @param {number[]} [cumulativePurchaseRaw] - Optional explicit raw series used to dash negative segments (defaults to cumulativePurchase)
 */
export async function generateChart(cumulRent, cumulativePurchase, maxDuration, cumulativePurchaseRaw = null) {
    if (myChart) {
        myChart.destroy();
    }

    // Chart.register(zoomPlugin);

    const ctx = document.getElementById('myChart').getContext('2d');
    const canvas = ctx.canvas;
    const parent = canvas.parentNode;
    canvas.width = parent.clientWidth;
    canvas.height = parent.clientHeight;
    const language = document.getElementById('language-select').value;
    const translations = await loadTranslations(language);
    const labels = Array.from({ length: maxDuration }, (_, i) => `${translations.year} ${i + 1}`);
    const rootStyles = getComputedStyle(document.body);
    const rentColor = rootStyles.getPropertyValue('--graph-rent-color').trim();
    const rentFillColor = rootStyles.getPropertyValue('--graph-rent-fill-color').trim();
    const purchaseColor = rootStyles.getPropertyValue('--graph-purchase-color').trim();
    const purchaseFillColor = rootStyles.getPropertyValue('--graph-purchase-fill-color').trim();
    const textColor = rootStyles.getPropertyValue('--graph-text-color').trim();

    // Calculate min and max values for the y-axis (the purchase cumulative is not
    // clamped at 0, so negative values must remain visible below the zero axis)
    const allData = [...cumulRent, ...cumulativePurchase];
    const dataMin = Math.min(...allData);
    const dataMax = Math.max(...allData);
    // 5% padding on each side, away from zero
    const yMin = dataMin < 0 ? dataMin * 1.05 : dataMin * 0.95;
    const yMax = dataMax > 0 ? dataMax * 1.05 : dataMax * 0.95;

    myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    // Buying first so its legend is on top; colors match the PDF report:
                    // red for buying, blue for renting
                    label: translations.reportCumulPurchaseLosses,
                    data: cumulativePurchase,
                    fill: true,
                    borderColor: purchaseColor,
                    backgroundColor: purchaseFillColor,
                    // Dashed line on segments where the drawn purchase cost is negative
                    // (Chart.js v4: per-segment styling goes through the dataset-level `segment` option)
                    segment: {
                        borderDash: (ctx) => {
                            const series = cumulativePurchaseRaw || cumulativePurchase;
                            const value = series[ctx.p1DataIndex];
                            return (typeof value === 'number' && value < 0) ? [6, 6] : [];
                        }
                    }
                },
                {
                    label: translations.reportRentalCumulativeExpenses,
                    data: cumulRent,
                    fill: true,
                    borderColor: rentColor,
                    backgroundColor: rentFillColor
                }
            ]
        },
        options: {
            interaction: {
                intersect: false,
                mode: 'index',
            },
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    min: yMin,
                    max: yMax,
                    ticks: {
                        callback: (value) => Intl.NumberFormat(translations.currencyFormat, {
                            style: 'currency',
                            currency: 'EUR',
                            maximumSignificantDigits: 5
                        }).format(value),
                        color: textColor
                    }
                },
                x: {
                    min: 0, // Only positive x-axis values
                    ticks: {
                        color: textColor
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: textColor
                    }
                },
                title: {
                    display: true,
                    text: translations.graphTitle,
                    color: textColor
                },
                tooltip: {
                    usePointStyle: true,
                    // Show the biggest value first in the tooltip
                    itemSort: (a, b) => b.parsed.y - a.parsed.y
                },
                zoom: {
                    zoom: {
                        wheel: {
                            enabled: true,
                        },
                        drag: {
                            enabled: true,
                        },
                        mode: 'xy',
                        onZoom: ({ chart }) => {
                            // Handle pinch zoom direction
                            const mc = new Hammer.Manager(chart.canvas);
                            mc.add(new Hammer.Pinch());

                            mc.on('pinchstart', (e) => {
                                chart.lastPinchScale = e.scale;
                            });

                            mc.on('pinchmove', (e) => {
                                const scaleDiff = e.scale - chart.lastPinchScale;
                                chart.lastPinchScale = e.scale;

                                // Determine if pinch is more horizontal or vertical
                                const deltaX = Math.abs(e.deltaX);
                                const deltaY = Math.abs(e.deltaY);

                                if (deltaX > deltaY) {
                                    // Horizontal pinch, zoom x-axis
                                    chart.options.plugins.zoom.zoom.mode = 'x';
                                } else {
                                    // Vertical pinch, zoom y-axis
                                    chart.options.plugins.zoom.zoom.mode = 'y';
                                }
                            });
                        }
                    },
                    pan: {
                        enabled: true,
                        mode: 'xy',
                    }
                }
            }
        }
    });

    // Initialize Hammer.js for pinch detection
    const mc = new Hammer.Manager(canvas);
    mc.add(new Hammer.Pinch());
    mc.on('pinchstart', (e) => {
        myChart.lastPinchScale = e.scale;
    });

    mc.on('pinchmove', (e) => {
        const scaleDiff = e.scale - myChart.lastPinchScale;
        myChart.lastPinchScale = e.scale;

        // Determine if pinch is more horizontal or vertical
        const deltaX = Math.abs(e.deltaX);
        const deltaY = Math.abs(e.deltaY);

        if (deltaX > deltaY) {
            // Horizontal pinch, zoom x-axis
            myChart.options.plugins.zoom.zoom.mode = 'x';
        } else {
            // Vertical pinch, zoom y-axis
            myChart.options.plugins.zoom.zoom.mode = 'y';
        }
    });

    // Double-click on the chart resets the zoom. The listener is bound only once per
    // canvas (generateChart can be called again on the same canvas) and always acts
    // on the current chart instance.
    if (canvas && typeof canvas.addEventListener === 'function' && !canvas.__dblclickZoomResetBound) {
        canvas.__dblclickZoomResetBound = true;
        canvas.addEventListener('dblclick', () => {
            if (myChart && typeof myChart.resetZoom === 'function') {
                myChart.resetZoom();
            }
        });
    }
}

/**
 * Downloads the report as a PDF.
 */
export async function downloadPDF() {
    const wasDarkMode = forceLightMode();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const margin = 20;
    const tableSpacing = 10;
    const pageWidth = doc.internal.pageSize.getWidth();
    const availableWidth = pageWidth - 2 * margin;

    const language = document.getElementById('language-select').value;
    const translations = await loadTranslations(language);
    doc.setProperties({
        title: translations.reportTitle,
        subject: translations.reportTitle,
        // author: 'Your Name',
        keywords: 'finance, report, loan, insurance, simulation, purchase, rent, real estate',
        creator: 'https://github.com/odysseu/HabitatCalc'
    });

    const {
        price, notary, appreciationRate, agencyCommission, contribution,
        interestRate, loanDuration, insuranceRate, fictitiousRent,
        buyHousingTax, rentingHousingTax, propertyTax, fictitiousRentRate,
        propertyTaxRate, coOwnershipFees, coOwnershipRate = 0, fileFees, maxDuration, rentingPropertyTaxRate,
        workCost, deferralMonths, noResale, repayLoanOnResale
    } = getReportFormValues();

    const { notaryFees, agencyCommissionFees, purchaseTotal, borrowedAmount } = calculatePurchaseTotals(price, notary, agencyCommission, fileFees, contribution, workCost);
    const totalLoanMonths = loanDuration * 12;
    const effectiveLoanMonths = Math.max(0, totalLoanMonths - deferralMonths);
    const capitalizedBorrowedAmount = borrowedAmount * Math.pow(1 + interestRate / 12, deferralMonths);
    const monthlyPayment = calculateMonthlyPayment(capitalizedBorrowedAmount, effectiveLoanMonths / 12, interestRate, insuranceRate);
    const cumulIncomes = extractIncomes();
    const incomeDetails = extractIncomesDetails();

    // Ensure all values are valid numbers (not NaN)
    const safe = (val) => (typeof val === 'number' && !isNaN(val) && isFinite(val)) ? val : 0;
    
    // Use monthly precision calculations for PDF as well
    const pivotParams = {
        price: safe(price),
        notaryRate: safe(notary),
        agencyCommissionRate: safe(agencyCommission),
        fileFees: safe(fileFees),
        contribution: safe(contribution),
        workCost: safe(workCost),
        annualInterestRate: safe(interestRate),
        loanDurationYears: safe(loanDuration),
        deferralMonths: Math.max(0, Math.round(safe(deferralMonths))),
        annualInsuranceRate: safe(insuranceRate),
        annualPropertyTax: safe(propertyTax),
        annualPropertyTaxRate: safe(propertyTaxRate),
        buyHousingTax: safe(buyHousingTax),
        coOwnershipFees: safe(coOwnershipFees),
        annualCoOwnershipRate: safe(coOwnershipRate),
        annualAppreciationRate: safe(appreciationRate),
        annualIncomes: safe(cumulIncomes),
        // Per-income deferral: each additional income starts after its own deferral
        incomes: incomeDetails.map(d => ({ annualIncome: safe(d.annualIncome), deferralMonths: Math.max(0, Math.round(d.deferralMonths || 0)) })),
        noResale: !!noResale,
        repayLoanOnResale: !noResale && !!repayLoanOnResale,
        baseMonthlyRent: safe(fictitiousRent),
        annualRentRate: safe(fictitiousRentRate),
        monthlyRentingPropertyTax: safe(rentingHousingTax) / 12,
        rentingPropertyTaxRate: safe(rentingPropertyTaxRate),
        maxDurationYears: safe(maxDuration)
    };

    const pivot = findPivotPointAdaptive(pivotParams);

    // Calculate maximum duration to display (in years)
    // Keep the base simulation horizon when income moves the pivot earlier:
    // otherwise the rent series is truncated and appears to stop unexpectedly.
    const maxCalculatedDurationYears = Math.max(
        loanDuration,
        pivotParams.maxDurationYears,
        Math.ceil(pivot.totalMonths / 12) + 4
    );

    // Generate annual data for the vector chart
    // The purchase cumulative is NOT clamped at 0: negative values (temporary
    // phase, e.g. with a deferral) are drawn below the zero axis as a dashed line
    const cumulRent = [];
    const cumulativePurchase = [];

    for (let year = 1; year <= maxCalculatedDurationYears; year++) {
        const monthIndex = year * 12;
        cumulRent.push(calculateCumulativeRentCosts(pivotParams, monthIndex));
        cumulativePurchase.push(calculateCumulativePurchaseCosts(pivotParams, monthIndex));
    }
    
    // For backward compatibility with PDF functions that expect repaymentYear
    const repaymentYear = pivot.years + (pivot.months > 0 ? 1 : 0);

    addPDFHeader(doc, translations, margin);
    const pdfCumulMonthlyIncomes = cumulIncomes / 12;
    // Use the same per-income wording as the HTML choices table.
    addChoicesTable(doc, translations, margin, tableSpacing, !!noResale, pdfCumulMonthlyIncomes, deferralMonths, incomeDetails, !noResale && !!repayLoanOnResale);
    addPurchaseTable(doc, translations, margin, tableSpacing, price, notaryFees, appreciationRate, agencyCommissionFees, workCost, purchaseTotal, coOwnershipFees, buyHousingTax, fileFees, propertyTax, propertyTaxRate, pdfCumulMonthlyIncomes, !!noResale, safe(coOwnershipRate), !noResale && !!repayLoanOnResale);
    const loanTotalCost = monthlyPayment * effectiveLoanMonths;
    // Compute total interest and total insurance separately using the precise
    // monthly breakdown (insurance on remaining balance, not constant)
    let totalInterestCost = 0;
    let totalInsuranceCost = 0;
    for (let m = 0; m < effectiveLoanMonths; m++) {
        const bd = calculateMonthlyPaymentBreakdown(borrowedAmount, interestRate, loanDuration, insuranceRate, m, deferralMonths);
        totalInterestCost += bd.interest;
        totalInsuranceCost += bd.insurance;
    }
    const APR = calculateAPR();
    addLoanTable(doc, translations, margin, tableSpacing, contribution, borrowedAmount, interestRate, insuranceRate, APR, deferralMonths, monthlyPayment, totalInterestCost, totalInsuranceCost, loanTotalCost);
    addRentingTable(doc, translations, margin, tableSpacing, fictitiousRent, fictitiousRentRate, rentingHousingTax);
    addRepaymentYear(doc, translations, margin, tableSpacing, repaymentYear, pivot);
    addMonthlyBreakdownTable(doc, translations, margin, tableSpacing, borrowedAmount, interestRate, insuranceRate, loanDuration);
    addYearlyTotalsTable(doc, translations, margin, tableSpacing, borrowedAmount, interestRate, insuranceRate, loanDuration);
    addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxCalculatedDurationYears, pivot, translations);
    // doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
    const filename = document.getElementById('pdf-filename') ? document.getElementById('pdf-filename').value || document.getElementById('pdf-filename').placeholder : 'financial_report';
    const pdfFilename = filename.endsWith('.pdf') ? filename : filename + ".pdf";
    doc.save(pdfFilename);
    restoreMode(wasDarkMode);
}

/**
 * Sets up the PDF download section in the UI.
 */
export function setupPDFDownloadSection(translations) {
    const reportButtonContainer = document.getElementById('report-button');
    reportButtonContainer.innerHTML = '';

    const downloadSection = document.createElement('div');
    downloadSection.className = 'report-download-container';

    // const filenameLabel = document.createElement('label');
    // filenameLabel.setAttribute('for', 'pdf-filename');
    // filenameLabel.textContent = translations.pdfFileName;

    const filenameInputs = document.createElement('div');
    filenameInputs.className = 'report-download-inputs';

    const filenameInput = document.createElement('input');
    filenameInput.type = 'text';
    filenameInput.id = 'pdf-filename';
    filenameInput.name = 'pdf-filename';
    filenameInput.placeholder = translations.pdfFileNamePlaceHolder;
    filenameInput.required = true;

    const downloadButton = document.createElement('button');
    downloadButton.id = 'download-button';
    downloadButton.className = 'button';
    downloadButton.textContent = translations.downloadPDF;

    filenameInputs.appendChild(filenameInput);
    filenameInputs.appendChild(downloadButton);
    // downloadSection.appendChild(filenameLabel);
    downloadSection.appendChild(filenameInputs);
    reportButtonContainer.appendChild(downloadSection);

    document.getElementById('download-button').addEventListener('click', downloadPDF);
}

/**
 * Sets up the reset zoom button for the chart.
 */
// function setupResetZoomButton(translations) {
//     const chartContainer = document.getElementById('chart-container');
//     const existingResetButton = document.getElementById('reset-zoom');
//     if (existingResetButton) {
//         existingResetButton.remove();
//     }

//     const resetZoomButton = document.createElement('button');
//     resetZoomButton.id = 'reset-zoom';
//     resetZoomButton.className = 'button';
//     resetZoomButton.textContent = translations.resetZoom || 'Reset Zoom';
//     resetZoomButton.addEventListener('click', () => {
//         if (myChart) {
//             myChart.resetZoom();
//         }
//     });
//     chartContainer.appendChild(resetZoomButton);
// }

/**
 * Extracts form values for the report.
 */
// Simulation horizon bounds (in years): the interesting comparison window is around
// the loan duration, so the horizon is adapted to it and stays well below the old
// hardcoded 200 years (which made the chart show years far beyond what is useful)
export const MIN_SIMULATION_YEARS = 30;
export const MAX_SIMULATION_YEARS = 50;
// Hard cap for the pivot search: when no crossing is found within the base horizon
// (e.g. when the buyer never resells the property, the crossing can be much later than
// 30 years), the horizon is progressively extended up to this cap so that the
// crossing is still found and drawn on the graph
export const MAX_PIVOT_HORIZON_YEARS = 100;

/**
 * Finds the pivot point, extending the search horizon when no crossing is found within
 * the base horizon. Without the resale deduction (buyer keeps the property), the
 * cumulative purchase cost keeps growing with taxes while rent grows geometrically, so
 * the crossing can lie far beyond the base horizon (e.g. ~47 years with default
 * values instead of the 30-year cap). The horizon is doubled (up to
 * MAX_PIVOT_HORIZON_YEARS) until a crossing is found or the cap is reached.
 * @param {Object} pivotParams - Same parameters as findPivotPoint (maxDurationYears = base horizon)
 * @returns {Object} Pivot point { years, months, totalMonths }
 */
export function findPivotPointAdaptive(pivotParams) {
    let horizonYears = pivotParams.maxDurationYears;
    let pivot = findPivotPoint({ ...pivotParams, maxDurationYears: horizonYears });
    // totalMonths == horizon*12 means no crossing was found within the horizon
    while (pivot.totalMonths >= horizonYears * 12 && horizonYears < MAX_PIVOT_HORIZON_YEARS) {
        horizonYears = Math.min(horizonYears * 2, MAX_PIVOT_HORIZON_YEARS);
        pivot = findPivotPoint({ ...pivotParams, maxDurationYears: horizonYears });
    }
    return pivot;
}

export function getReportFormValues() {
    const loanDuration = parseInt(document.getElementById('loanDuration').value);
    const noResaleElement = document.getElementById('no-resale');
    const repayLoanOnResaleElement = document.getElementById('repay-loan-on-resale');
    const coOwnershipRateElement = document.getElementById('coOwnershipRate');
    const noResale = noResaleElement ? noResaleElement.checked : false;
    const repayLoanOnResale = Boolean(
        !noResale && repayLoanOnResaleElement && repayLoanOnResaleElement.checked
    );
    return {
        price: parseFloat(document.getElementById('price').value),
        notary: parseFloat(document.getElementById('notary').value) / 100,
        appreciationRate: parseFloat(document.getElementById('appreciation-rate').value) / 100,
        agencyCommission: parseFloat(document.getElementById('agency-commission').value) / 100,
        contribution: parseFloat(document.getElementById('contribution').value),
        workCost: parseFloat(document.getElementById('workCost').value),
        interestRate: parseFloat(document.getElementById('interest-rate').value) / 100,
        loanDuration,
        deferralMonths: parseInt(document.getElementById('deferralMonths').value) || 0,
        insuranceRate: parseInt(document.getElementById('insurance-rate').value) / 100,
        fictitiousRent: parseFloat(document.getElementById('fictitiousRent').value),
        buyHousingTax: parseFloat(document.getElementById('buyHousingTax').value),
        rentingHousingTax: parseFloat(document.getElementById('rentingHousingTax').value),
        rentingPropertyTaxRate: parseFloat(document.getElementById('rentingPropertyTaxRate').value) / 100,
        propertyTax: parseFloat(document.getElementById('propertyTax').value),
        propertyTaxRate: parseFloat(document.getElementById('propertyTaxRate').value) / 100,
        fictitiousRentRate: parseFloat(document.getElementById('fictitiousRentRate').value) / 100,
        coOwnershipFees: parseFloat(document.getElementById('coOwnership').value),
        coOwnershipRate: coOwnershipRateElement ? parseFloat(coOwnershipRateElement.value) / 100 : 0,
        fileFees: parseFloat(document.getElementById('file-fees').value),
        // Buyer's choice: when checked, the property is never resold (resale value not deducted)
        noResale,
        // Repayment is ignored unless the property is actually resold.
        repayLoanOnResale,
        // Adaptive horizon: between MIN and MAX simulation years, around the loan duration
        maxDuration: Math.max(MIN_SIMULATION_YEARS, Math.min(MAX_SIMULATION_YEARS, (loanDuration || 0) + 10))
    };
}

/**
 * Calculates purchase totals (notary fees, agency fees, renovation works, etc.).
 */
export function calculatePurchaseTotals(price, notary, agencyCommission, fileFees, contribution, workCost = 0) {
    const notaryFees = price * notary;
    const agencyCommissionFees = price * agencyCommission;
    const purchaseTotal = price + notaryFees + agencyCommissionFees + fileFees + workCost;
    const borrowedAmount = purchaseTotal - contribution;
    return { notaryFees, agencyCommissionFees, purchaseTotal, borrowedAmount };
}

/**
 * Adds the purchase table to the PDF.
 */
export function addPurchaseTable(doc, translations, margin, tableSpacing, price, notaryFees, appreciationRate, agencyCommissionFees, workCost, purchaseTotal, coOwnershipFees, buyHousingTax, fileFees, propertyTax, propertyTaxRate, cumulMonthlyIncomes = 0, noResale = false, coOwnershipRate = 0, repayLoanOnResale = false) {
    doc.setFontSize(10);
    const body = [
        [translations.reportPrice, `${price.toFixed(2)} €`],
        [translations.reportNotaryFees, `${notaryFees.toFixed(2)} €`],
        [translations.reportAgencyCommission, `${agencyCommissionFees.toFixed(2)} €`],
        [translations.reportfileFees, `${fileFees.toFixed(2)} €`],
        [translations.reportWorkCost, `${workCost.toFixed(2)} €`],
        [translations.reportPurchaseTotal, `${purchaseTotal.toFixed(2)} €`],
        [translations.reportPropertyTax, `${propertyTax.toFixed(0)} €`],
        [translations.reportPropertyTaxRate, `${(propertyTaxRate * 100).toFixed(2)} %`],
        [translations.reportBuyHousingTax, `${buyHousingTax.toFixed(0)} €`],
        [translations.reportCoOwnership, `${coOwnershipFees.toFixed(2)} €`],
        [translations.reportCoOwnershipRate, `${(coOwnershipRate * 100).toFixed(2)} %`],
        [translations.reportAppreciationRate, `${(appreciationRate * 100).toFixed(2)} %`]
    ];
    // Additional incomes during purchase are part of the "buy" scenario
    if (cumulMonthlyIncomes > 0) {
        body.push([translations.reportMonthlyAgregatedIncome, `${cumulMonthlyIncomes.toFixed(2)} €`]);
    }
    body.push([translations.reportResale, noResale ? (translations.no || 'Non') : (translations.yes || 'Oui')]);
    if (!noResale) {
        body.push([
            translations.reportRepayLoanOnResale || translations.choiceRepayLoanLabel || 'Loan repayment on resale',
            repayLoanOnResale ? (translations.yes || 'Yes') : (translations.no || 'No')
        ]);
    }
    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
        head: [[translations.reportPurchase, translations.reportValue]],
        body,
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the loan table to the PDF.
 */
export function addLoanTable(doc, translations, margin, tableSpacing, contribution, borrowedAmount, interestRate, insuranceRate, APR, deferralMonths, monthlyPayment, totalInterestCost, totalInsuranceCost, loanTotalCost) {
    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
        head: [[translations.reportLoan, translations.reportValue]],
        body: [
            [translations.contribution, `${contribution.toFixed(0)} €`],
            [translations.reportBorrowedAmount, `${borrowedAmount.toFixed(0)} €`],
            [translations.reportInterestRate, `${(interestRate * 100).toFixed(2)} %`],
            [translations.reportInsuranceRate, `${(insuranceRate * 100).toFixed(2)} %`],
            [translations.reportAPR, `${APR.toFixed(2)} %`],
            [translations.reportDeferralMonths, `${deferralMonths}`],
            [translations.reportMonthlyPayment, `${monthlyPayment.toFixed(0)} €`],
            [translations.reportTotalInterests, `${totalInterestCost.toFixed(0)} €`],
            [translations.reportTotalInsurance, `${totalInsuranceCost.toFixed(0)} €`],
            [translations.reportLoanTotalCost, `${loanTotalCost.toFixed(0)} €`]
        ],
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the renting table to the PDF.
 */
export function addRentingTable(doc, translations, margin, tableSpacing, fictitiousRent, fictitiousRentRate, rentingHousingTax) {
    // The additional incomes during purchase only apply to the buy scenario: they are
    // shown in the purchase table (addPurchaseTable), not here
    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
        head: [[translations.reportRenting, translations.reportValue]],
        body: [
            [translations.reportFictitiousMonthlyRent, `${fictitiousRent.toFixed(0)} €`],
            [translations.reportFictitiousRentEvolutionRate, `${(fictitiousRentRate * 100).toFixed(2)} %`],
            [translations.reportRentingHousingTax, `${rentingHousingTax.toFixed(0)} €`]
        ],
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the "simulation choices" table to the PDF: the decisions the simulation is
 * based on (resale or not, loan repayment on resale, additional incomes during
 * purchase, total deferral), so a printed report is self-explanatory for a bank or a broker.
 */
export function addChoicesTable(doc, translations, margin, tableSpacing, noResale, cumulMonthlyIncomes, deferralMonths, incomeDetails = [], repayLoanOnResale = false) {
    doc.setFontSize(10);
    const incomeDeferralsText = formatIncomeDeferralDetails(incomeDetails, translations);
    const incomeChoiceValue = cumulMonthlyIncomes > 0
        ? `${cumulMonthlyIncomes.toFixed(2)} €/${translations.month || 'mois'}${incomeDeferralsText ? `\n${incomeDeferralsText}` : ''}`
        : (translations.choiceNoIncomes || 'Aucun');
    const body = [
        [translations.choiceResaleLabel, noResale ? (translations.choiceResaleNoDesc || 'Non') : (translations.choiceResaleYesDesc || 'Oui')],
        [translations.choiceIncomesLabel, incomeChoiceValue],
        [translations.choiceDeferralLabel, `${Math.max(0, Math.round(deferralMonths || 0))} ${translations.months || 'mois'}`]
    ];
    if (!noResale) {
        body.splice(1, 0, [
            translations.choiceRepayLoanLabel || 'Loan repayment on resale',
            repayLoanOnResale
                ? (translations.choiceRepayLoanYesDesc || 'Yes — the outstanding balance is paid from the resale proceeds')
                : (translations.choiceRepayLoanNoDesc || 'No — the outstanding balance is not paid from the resale proceeds')
        ]);
    }
    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
        head: [[translations.reportChoices, translations.reportValue]],
        body,
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the repayment year to the PDF.
 */
export function addRepaymentYear(doc, translations, margin, tableSpacing, repaymentYear, pivot = null) {
    let displayText = repaymentYear;
    // If pivot with monthly precision is provided, use it
    if (pivot && pivot.years !== undefined) {
        const yearText = pivot.years === 1 ? (translations.year || 'year') : (translations.years || 'years');
        if (pivot.months > 0) {
            const andText = translations.and || 'and';
            const monthText = pivot.months === 1 ? (translations.month || 'month') : (translations.months || 'months');
            displayText = `${pivot.years} ${yearText} ${andText} ${pivot.months} ${monthText}`;
        } else {
            displayText = `${pivot.years} ${yearText}`;
        }
    }
    
    doc.text(
        `${translations.reportRepaymentYear}: ${displayText}`,
        margin,
        doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing
    );
}

/**
 * Adds the monthly breakdown table to the PDF.
 */
export function addMonthlyBreakdownTable(doc, translations, margin, tableSpacing, borrowedAmount, interestRate, insuranceRate, loanDuration) {
    const monthlyData = [];

    for (let m = 0; m < loanDuration * 12; m++) {
        const bd = calculateMonthlyPaymentBreakdown(borrowedAmount, interestRate, loanDuration, insuranceRate, m);
        monthlyData.push({ month: m + 1, loan: bd.principal, interests: bd.interest, insurance: bd.insurance });
    }

    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 2 * tableSpacing : margin + tableSpacing,
        head: [[translations.reportResultTableOrderNumber, translations.reportResultTableLoan, translations.reportResultTableInterests, translations.reportResultTableInsurance]],
        body: monthlyData.map(data => [
            data.month,
            `${data.loan.toFixed(2)} €`,
            `${data.interests.toFixed(2)} €`,
            `${data.insurance.toFixed(2)} €`
        ]),
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the yearly totals table to the PDF.
 */
export function addYearlyTotalsTable(doc, translations, margin, tableSpacing, borrowedAmount, interestRate, insuranceRate, loanDuration) {
    const monthlyData = [];
    for (let m = 0; m < loanDuration * 12; m++) {
        const bd = calculateMonthlyPaymentBreakdown(borrowedAmount, interestRate, loanDuration, insuranceRate, m);
        monthlyData.push({ month: m + 1, loan: bd.principal, interests: bd.interest, insurance: bd.insurance });
    }

    const yearlyData = [];
    let currentYear = 1;
    let yearTotal = { loan: 0, interests: 0, insurance: 0 };
    for (let i = 0; i < monthlyData.length; i++) {
        const data = monthlyData[i];
        yearTotal.loan += data.loan;
        yearTotal.interests += data.interests;
        yearTotal.insurance += data.insurance;
        if ((i + 1) % 12 === 0 || i === monthlyData.length - 1) {
            yearlyData.push({
                year: currentYear,
                loan: yearTotal.loan,
                interests: yearTotal.interests,
                insurance: yearTotal.insurance,
                total: yearTotal.loan + yearTotal.interests + yearTotal.insurance
            });
            currentYear++;
            yearTotal = { loan: 0, interests: 0, insurance: 0 };
        }
    }

    doc.autoTable({
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing,
        head: [[translations.reportResultTableYear, translations.reportResultTableLoan, translations.reportResultTableTotalInterests, translations.reportResultTableTotalInsurance, translations.reportResultTableTotal]],
        body: yearlyData.map(data => [
            data.year,
            `${data.loan.toFixed(2)} €`,
            `${data.interests.toFixed(2)} €`,
            `${data.insurance.toFixed(2)} €`,
            `${data.total.toFixed(2)} €`
        ]),
        styles: { fontSize: 10, cellPadding: 0.5, overflow: 'linebreak', halign: 'left', valign: 'middle', lineWidth: 0.1 },
        headStyles: { fontStyle: 'bold' }
    });
}

/**
 * Adds the chart to the PDF.
 */
export function addChartToPDF(doc, margin, availableWidth, tableSpacing) {
    const chart = document.getElementById('myChart');
    const chartImageData = chart.toDataURL('image/png');
    const imageWidth = availableWidth;
    const imageHeight = (chart.height * imageWidth) / chart.width;
    let imageY = doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing;
    if (imageY + imageHeight > doc.internal.pageSize.getHeight() - margin) {
        doc.addPage();
        imageY = margin;
    }
    doc.addImage(chartImageData, 'PNG', margin, imageY, imageWidth, imageHeight);
}

/**
 * Adds a vector chart to the PDF with the given data.
 * This creates a clean, non-pixelated chart that takes half the page height.
 * Falls back to PNG image if vector drawing is not supported.
 * The purchase curve is drawn with its real (unclamped) values: segments where the
 * cumulative purchase cost is negative are drawn below the zero axis, dashed.
 */
export function addVectorChartToPDF(doc, margin, availableWidth, tableSpacing, cumulRent, cumulativePurchase, maxDuration, pivot, translations, cumulativePurchaseRaw = null) {
    // Check if doc has the required vector drawing methods
    const hasVectorSupport = doc && 
        typeof doc.setDrawColor === 'function' &&
        typeof doc.setFillColor === 'function' &&
        typeof doc.line === 'function' &&
        typeof doc.rect === 'function' &&
        typeof doc.text === 'function' &&
        typeof doc.moveTo === 'function' &&
        typeof doc.lineTo === 'function' &&
        typeof doc.stroke === 'function' &&
        typeof doc.fill === 'function' &&
        typeof doc.setLineWidth === 'function' &&
        typeof doc.setFontSize === 'function';
    
    // If no vector support, fall back to PNG image
    if (!hasVectorSupport) {
        addChartToPDF(doc, margin, availableWidth, tableSpacing);
        return;
    }
    
    // Calculate chart dimensions (half of page height)
    const pageHeight = doc.internal.pageSize.getHeight();
    const chartHeight = (pageHeight - 2 * margin) / 2;
    let chartY = doc.lastAutoTable ? doc.lastAutoTable.finalY + tableSpacing : margin + tableSpacing;
    
    // Check if we need a new page
    if (chartY + chartHeight > pageHeight - margin) {
        doc.addPage();
        chartY = margin;
    }
    
    // Set up colors (hex format for jsPDF v4), matching the interface chart:
    // blue for renting, red for buying (same hues as --graph-rent-color-light /
    // --graph-purchase-color-light in css/styles.css)
    const rentColor = '#2584e9';      // Blue
    const purchaseColor = '#f03f3f';  // Red
    const textColor = '#000000';
    const gridColor = '#C8C8C8';
    const whiteColor = '#FFFFFF';
    const blackColor = '#000000';
    const pivotLineColor = '#000000';
    
    // Calculate value ranges - the Y-axis extends below 0 so that negative
    // purchase cumulative values (unclamped) remain visible
    const allValues = [...cumulRent, ...cumulativePurchase];
    const dataMin = Math.min(...allValues, 0);
    const dataMax = Math.max(...allValues, 0);
    const minValue = dataMin < 0 ? dataMin * 1.05 : 0; // 5% padding below the minimum
    const maxValue = dataMax > 0 ? dataMax * 1.05 : 0; // 5% padding above the maximum
    const valueRange = maxValue - minValue;

    // Helper functions for coordinate conversion
    const valueToY = (value) => {
        if (valueRange === 0) return chartY + chartHeight / 2;
        // minValue at the bottom (chartY + chartHeight), maxValue at the top (chartY)
        return chartY + chartHeight - ((value - minValue) / valueRange * chartHeight);
    };
    const yearToX = (year) => {
        if (maxDuration <= 1) return margin + availableWidth / 2;
        return margin + (availableWidth * (year - 1) / (maxDuration - 1));
    };
    
    // Helper function to format currency with spaces as thousand separator
    const formatCurrency = (value) => {
        const rounded = Math.round(value);
        return new Intl.NumberFormat('fr-FR', {
            style: 'currency',
            currency: 'EUR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(rounded).replace(/\u202F|\u00A0|\u2009|\u205F/g, ' ');
    };
    
    // Draw chart border only - no fill to show paper color through
    doc.setDrawColor(gridColor);
    doc.setLineWidth(0.5);
    doc.rect(margin, chartY, availableWidth, chartHeight, 'S');
    
    // Draw grid lines (horizontal) with nice rounded values
    doc.setDrawColor(gridColor);
    doc.setLineWidth(0.2);
    
    // Always show 5 horizontal grid lines with nicely rounded currency values
    for (let i = 0; i <= 5; i++) {
        const yPos = chartY + (chartHeight * i / 5);
        doc.line(margin, yPos, margin + availableWidth, yPos);
        
        // Calculate the value at this grid line
        const value = maxValue - (valueRange * i / 5);
        
        // Round to nearest nice value (5000, 10000, 25000, 50000, etc.)
        let roundedValue;
        if (value >= 1000000) {
            roundedValue = Math.round(value / 100000) * 100000;
        } else if (value >= 500000) {
            roundedValue = Math.round(value / 50000) * 50000;
        } else if (value >= 100000) {
            roundedValue = Math.round(value / 25000) * 25000;
        } else if (value >= 50000) {
            roundedValue = Math.round(value / 10000) * 10000;
        } else {
            roundedValue = Math.round(value / 5000) * 5000;
        }
        
        // Add value label on the left
        doc.setTextColor(textColor);
        doc.setFontSize(7);
        const valueText = formatCurrency(roundedValue);
        const textWidth = doc.getTextWidth(valueText);
        doc.text(valueText, margin - textWidth - 2, yPos + 1);
    }
    
    // Draw axes (the horizontal axis is the zero line, which may be above the
    // bottom of the chart when negative values are displayed)
    doc.setDrawColor(textColor);
    doc.setLineWidth(0.5);
    doc.line(margin, chartY, margin, chartY + chartHeight);        // Y-axis
    doc.line(margin, valueToY(0), margin + availableWidth, valueToY(0)); // X-axis (zero line)
    
    // Draw X-axis labels (years)
    doc.setFontSize(8);
    const labelStep = Math.max(1, Math.ceil(maxDuration / 5));
    for (let year = 1; year <= maxDuration; year += labelStep) {
        const xPos = yearToX(year);
        const label = `${translations.year || 'Year'} ${year}`;
        const textWidth = doc.getTextWidth(label);
        doc.text(label, xPos - textWidth / 2, chartY + chartHeight + 4);
    }
    
    // Draw purchase curve (blue) - thin lines, no fill to avoid overlay issues
    doc.setDrawColor(purchaseColor);
    doc.setLineWidth(0.5);
    
    if (cumulativePurchase.length > 0) {
        // Draw segment by segment so that segments whose value is negative are
        // drawn dashed, below the zero axis (the purchase cumulative is not clamped)
        for (let year = 2; year <= maxDuration; year++) {
            const raw = cumulativePurchaseRaw ? cumulativePurchaseRaw[year - 1] : cumulativePurchase[year - 1];
            if (typeof doc.setLineDash === 'function') {
                doc.setLineDash(typeof raw === 'number' && raw < 0 ? [2, 2] : []);
            }
            doc.line(yearToX(year - 1), valueToY(cumulativePurchase[year - 2]), yearToX(year), valueToY(cumulativePurchase[year - 1]));
        }
        if (typeof doc.setLineDash === 'function') {
            doc.setLineDash([]);
        }

        // Add legend: buying on top, renting under it
        doc.setFontSize(9);
        doc.setTextColor(purchaseColor);
        doc.text(translations.reportCumulPurchaseLosses || 'Purchase', margin + availableWidth - 80, chartY + 8);
    }
    
    // Draw rent curve (red) - thin lines, no fill to avoid overlay issues
    doc.setDrawColor(rentColor);
    doc.setLineWidth(0.5);
    
    if (cumulRent.length > 0) {
        const startX = yearToX(1);
        const startY = valueToY(cumulRent[0]);
        doc.moveTo(startX, startY);
        for (let year = 2; year <= maxDuration; year++) {
            doc.lineTo(yearToX(year), valueToY(cumulRent[year - 1]));
        }
        doc.stroke();
        
        // Add legend: renting under the buying entry
        doc.setFontSize(9);
        doc.setTextColor(rentColor);
        doc.text(translations.reportRentalCumulativeExpenses || 'Rent', margin + availableWidth - 80, chartY + 16);
    }
    
    // Draw pivot point vertical line - precise to the month
    if (pivot && pivot.years !== undefined) {
        // Calculate exact position including months (pivot.totalMonths is the exact crossing point)
        const pivotYearExact = pivot.totalMonths / 12;
        const pivotX = yearToX(pivotYearExact);
        
        doc.setDrawColor(pivotLineColor);
        doc.setLineWidth(0.5);
        if (typeof doc.setLineDash === 'function') {
            doc.setLineDash([2, 2]);
        }
        doc.line(pivotX, chartY, pivotX, chartY + chartHeight);
        
        // Add label with year and month
        doc.setFontSize(7);
        doc.setTextColor(blackColor);
        if (typeof doc.setLineDash === 'function') {
            doc.setLineDash([]);
        }
        const yearLabel = pivot.years || 0;
        const monthLabel = pivot.months || 0;
        const label = `${yearLabel} ${translations.year || 'Year'} ${monthLabel} ${translations.months || translations.month || 'Month'}`;
        const textWidth = doc.getTextWidth(label);
        doc.text(label, pivotX - textWidth / 2, chartY + chartHeight + 8);
    }
    
    // Add horizontal line at crossing point and value on Y-axis
    if (pivot && typeof pivot.totalMonths === 'number' && Array.isArray(cumulRent) && cumulRent.length > pivot.totalMonths) {
        try {
            const pivotYearExact = pivot.totalMonths / 12;
            const crossingValue = cumulRent[pivot.totalMonths];
            const crossingY = valueToY(crossingValue);
            const pivotX = yearToX(pivotYearExact);
            
            // Only draw if crossingY is within visible chart area
            if (!isNaN(crossingY) && crossingY >= chartY && crossingY <= chartY + chartHeight) {
                // Draw horizontal line across the entire chart at crossing Y
                doc.setDrawColor('#999999'); // Medium gray, visible on both light and dark backgrounds
                doc.setLineWidth(0.5);
                doc.line(margin, crossingY, margin + availableWidth, crossingY);
                
                // Add crossing value on the Y-axis (left side) like other values
                const valueText = formatCurrency(crossingValue);
                const textWidth = doc.getTextWidth(valueText);
                doc.setTextColor(textColor);
                doc.setFontSize(7);
                doc.text(valueText, margin - textWidth - 2, crossingY + 1);
            }
        } catch (e) {
            console.error('Error drawing crossing line:', e);
        }
    }
}

/**
 * Adds a header to the PDF.
 */
export function addPDFHeader(doc, translations, margin) {
    doc.setFontSize(12);
    doc.setTextColor(40, 40, 40);
    doc.text(translations.reportTitle, margin, margin);
    // Generation date: useful when the report is printed for a bank or a broker
    doc.setFontSize(8);
    const dateLocale = translations.currencyFormat || 'fr-FR';
    doc.text(`${translations.reportGeneratedOn || 'Simulation éditée le'} ${new Date().toLocaleDateString(dateLocale)}`, margin, margin + 6);
}

/**
 * Creates a section title.
 */
export function createSectionTitle(text) {
    const title = document.createElement('h2');
    title.textContent = text;
    return title;
}

/**
 * Creates a collapsible results section with a table.
 */
export function createCollapsibleResultsSection(title, rows) {
    const section = document.createElement('div');
    section.className = 'results-section';

    const toggle = document.createElement('button');
    toggle.className = 'results-section-toggle expanded';
    toggle.textContent = title;
    toggle.addEventListener('click', () => {
        content.classList.toggle('collapsed');
        toggle.classList.toggle('expanded');
    });

    const content = document.createElement('div');
    content.className = 'results-section-content';

    const table = document.createElement('table');
    table.className = 'results-table';

    const tbody = document.createElement('tbody');
    rows.forEach(row => {
        const tr = document.createElement('tr');
        const tdLabel = document.createElement('td');
        tdLabel.textContent = row.label;
        const tdValue = document.createElement('td');
        tdValue.innerHTML = row.value;
        tr.appendChild(tdLabel);
        tr.appendChild(tdValue);
        tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    content.appendChild(table);
    section.appendChild(toggle);
    section.appendChild(content);
    return section;
}
