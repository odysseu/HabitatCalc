// description: This script handles the form submission, validation, and calculation of APR and other financial metrics.
// It includes both legacy annual-based functions (for backward compatibility) and new monthly-based functions for precise calculations.
import { loadTranslations, updateContent } from './handle-language.js';
import { generateReport } from './report-handler.js';

// ============================================
// PRIVATE UTILITY FUNCTIONS
// ============================================

/**
 * Calculates the sum of a geometric series: a + a*r + a*r^2 + ... + a*r^(n-1)
 * Used for calculating cumulative costs with evolution rates
 * @param {number} firstTerm - First term of the series
 * @param {number} ratio - Common ratio (evolution rate per period)
 * @param {number} numTerms - Number of terms
 * @returns {number} Sum of the geometric series
 */
function geometricSeriesSum(firstTerm, ratio, numTerms) {
    if (numTerms <= 0) return 0;
    if (Math.abs(ratio) < 1e-10) return firstTerm * numTerms;
    return firstTerm * (Math.pow(1 + ratio, numTerms) - 1) / ratio;
}

/**
 * Calculates the remaining loan balance after a certain number of payments
 * @param {number} borrowedAmount - Initial loan amount
 * @param {number} annualInterestRate - Annual interest rate (as decimal)
 * @param {number} totalMonths - Total loan duration in months
 * @param {number} monthsPaid - Number of months already paid
 * @returns {number} Remaining loan balance
 */
function calculateRemainingBalance(borrowedAmount, annualInterestRate, totalMonths, monthsPaid) {
    if (monthsPaid <= 0) return borrowedAmount;
    if (annualInterestRate === 0) {
        const monthlyPayment = borrowedAmount / totalMonths;
        return Math.max(0, borrowedAmount - monthlyPayment * monthsPaid);
    }
    const monthlyRate = annualInterestRate / 12;
    const monthlyPayment = (borrowedAmount * monthlyRate) /
        (1 - Math.pow(1 + monthlyRate, -totalMonths));
    return borrowedAmount * Math.pow(1 + monthlyRate, monthsPaid) -
           monthlyPayment * (Math.pow(1 + monthlyRate, monthsPaid) - 1) / monthlyRate;
}

// ============================================
// EXPORTED BASIC CALCULATION FUNCTIONS
// ============================================

/**
 * Calculates the borrowed amount after fees and contribution.
 * @param {number} price - Property price
 * @param {number} notaryRate - Notary fees rate (as decimal, e.g., 0.08 for 8%)
 * @param {number} agencyCommissionRate - Agency commission rate (as decimal)
 * @param {number} fileFees - Fixed file fees amount
 * @param {number} contribution - Personal contribution amount
 * @param {number} workCost - Renovation works cost (financed by the loan), defaults to 0
 * @returns {Object} Object containing borrowedAmount, notaryFees, and commissionFees
 */
export function calculateBorrowedAmount(price, notaryRate, agencyCommissionRate, fileFees, contribution, workCost = 0) {
    const notaryFees = price * notaryRate;
    const commissionFees = price * agencyCommissionRate;
    const borrowedAmount = Math.max(0, price + notaryFees + commissionFees + fileFees + workCost - contribution);
    return { borrowedAmount, notaryFees, commissionFees };
}

/**
 * Calculates the monthly loan payment (principal + interest only).
 * Does NOT include insurance - use calculateMonthlyInsurance for that.
 * @param {number} borrowedAmount - Loan amount
 * @param {number} loanDurationYears - Loan duration in years
 * @param {number} annualInterestRate - Annual interest rate (as decimal)
 * @returns {number} Monthly loan payment (principal + interest)
 */
export function calculateLoanMonthlyPayment(borrowedAmount, loanDurationYears, annualInterestRate) {
    if (borrowedAmount <= 0 || loanDurationYears <= 0) {
        console.warn('Invalid borrowed amount or loan duration:', borrowedAmount, loanDurationYears);
        return 0;
    }
    const totalMonths = loanDurationYears * 12;
    const monthlyRate = annualInterestRate / 12;
    if (annualInterestRate === 0) {
        return borrowedAmount / totalMonths;
    }
    return (borrowedAmount * monthlyRate) /
        (1 - Math.pow(1 + monthlyRate, -totalMonths));
}

/**
 * Calculates monthly insurance payment based on current remaining balance.
 * @param {number} remainingBalance - Current remaining loan balance
 * @param {number} annualInsuranceRate - Annual insurance rate (as decimal)
 * @returns {number} Monthly insurance payment
 */
export function calculateMonthlyInsurance(remainingBalance, annualInsuranceRate) {
    return remainingBalance * (annualInsuranceRate / 12);
}

/**
 * Calculates the complete monthly payment breakdown for a specific month.
 * @param {number} borrowedAmount - Initial loan amount
 * @param {number} annualInterestRate - Annual interest rate (as decimal)
 * @param {number} loanDurationYears - Loan duration in years
 * @param {number} annualInsuranceRate - Annual insurance rate (as decimal)
 * @param {number} monthIndex - Month index (0 = first month)
 * @param {number} deferralMonths - Number of months with no repayment at the start (total deferral: interest is capitalized), defaults to 0
 * @returns {Object} Payment breakdown with principal, interest, insurance, total, and remaining balance
 */
export function calculateMonthlyPaymentBreakdown(
    borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, monthIndex, deferralMonths = 0
) {
    const totalMonths = loanDurationYears * 12;
    const monthlyRate = annualInterestRate / 12;
    const deferral = Math.min(Math.max(0, Math.floor(deferralMonths)), totalMonths);
    // During a total deferral no payment is made and interest is capitalized into the balance
    const capitalizedAmount = borrowedAmount * Math.pow(1 + monthlyRate, deferral);
    const effectiveMonths = totalMonths - deferral;
    if (monthIndex < deferral) {
        // Deferral period: no payment, balance grows with compound interest
        const balance = borrowedAmount * Math.pow(1 + monthlyRate, monthIndex + 1);
        return { principal: 0, interest: 0, insurance: 0, total: 0, remainingBalance: balance };
    }
    const adjustedIndex = monthIndex - deferral;
    if (adjustedIndex >= effectiveMonths || capitalizedAmount <= 0) {
        return { principal: 0, interest: 0, insurance: 0, total: 0, remainingBalance: 0 };
    }
    // After the deferral, the payment is recalculated on the remaining duration
    const monthlyLoanPayment = calculateLoanMonthlyPayment(capitalizedAmount, effectiveMonths / 12, annualInterestRate);
    const remainingAtStart = calculateRemainingBalance(capitalizedAmount, annualInterestRate, effectiveMonths, adjustedIndex);
    const interest = remainingAtStart * monthlyRate;
    const principal = monthlyLoanPayment - interest;
    const insurance = calculateMonthlyInsurance(remainingAtStart, annualInsuranceRate);
    return {
        principal,
        interest,
        insurance,
        total: monthlyLoanPayment + insurance,
        remainingBalance: Math.max(0, remainingAtStart - principal)
    };
}

/**
 * Calculates the outstanding loan balance after a number of elapsed months.
 * `monthIndex` has the same meaning as in calculateCumulativePurchaseCosts:
 * zero is the loan inception and each increment represents one elapsed month.
 * The monthly breakdown is used so capitalized interest during a total deferral
 * is reflected in the balance as well.
 * @param {number} borrowedAmount - Initial loan amount
 * @param {number} annualInterestRate - Annual interest rate (as decimal)
 * @param {number} loanDurationYears - Total loan duration in years
 * @param {number} monthIndex - Number of elapsed months
 * @param {number} deferralMonths - Number of initial months with no repayment
 * @returns {number} Outstanding principal at the requested date
 */
export function calculateOutstandingLoanBalance(
    borrowedAmount, annualInterestRate, loanDurationYears, monthIndex, deferralMonths = 0
) {
    const totalMonths = Math.max(0, loanDurationYears * 12);
    const elapsedMonths = Math.min(Math.max(0, Math.floor(monthIndex)), totalMonths);
    if (borrowedAmount <= 0 || totalMonths <= 0 || elapsedMonths >= totalMonths) return 0;
    if (elapsedMonths === 0) return borrowedAmount;

    const breakdown = calculateMonthlyPaymentBreakdown(
        borrowedAmount, annualInterestRate, loanDurationYears, 0, elapsedMonths - 1, deferralMonths
    );
    return Math.max(0, breakdown.remainingBalance);
}

/**
 * Calculates cumulative purchase costs up to a specific month (monthly precision).
 * @param {Object} params - All calculation parameters
 * @param {number} monthIndex - Month index (0 to maxMonths-1)
 * @returns {number} Net cumulative purchase costs
 */
export function calculateCumulativePurchaseCosts(params, monthIndex) {
    const {
        price, notaryRate, agencyCommissionRate, fileFees, contribution,
        annualInterestRate, loanDurationYears, annualInsuranceRate,
        annualPropertyTax, annualPropertyTaxRate, buyHousingTax,
        coOwnershipFees = 0, annualCoOwnershipRate, coOwnershipRate,
        annualAppreciationRate, annualIncomes, incomes,
        workCost = 0, deferralMonths = 0, noResale = false, incomeDeferralMonths = 0,
        repayLoanOnResale = false
    } = params;
    // `annualCoOwnershipRate` is the calculation API name; `coOwnershipRate`
    // is also accepted for callers using the form field name directly.
    const coOwnershipEvolutionRate = annualCoOwnershipRate ?? coOwnershipRate ?? 0;

    const notaryFees = price * notaryRate;
    const agencyCommissionFees = price * agencyCommissionRate;
    const purchaseCost = price + notaryFees + agencyCommissionFees + fileFees + workCost;
    const borrowedAmount = Math.max(0, purchaseCost - contribution);
    const repayLoanAtResale = !noResale && repayLoanOnResale;
    // When the loan is settled at resale, only the cash actually paid upfront
    // belongs in the initial cost. The financed part is paid through monthly
    // payments and/or the final balance; including purchaseCost here as well
    // would count that principal twice.
    const initialCost = repayLoanAtResale
        ? purchaseCost - borrowedAmount
        : purchaseCost + contribution;
    const totalLoanMonths = loanDurationYears * 12;

    let cumulativeLoanPayments = 0;
    for (let m = 0; m < Math.min(monthIndex, totalLoanMonths); m++) {
        const breakdown = calculateMonthlyPaymentBreakdown(
            borrowedAmount, annualInterestRate, loanDurationYears, annualInsuranceRate, m, deferralMonths
        );
        cumulativeLoanPayments += breakdown.total;
    }

    const monthlyPropertyTax = annualPropertyTax / 12;
    const monthlyPropertyTaxRate = annualPropertyTaxRate / 12;
    const cumulativePropertyTax = geometricSeriesSum(monthlyPropertyTax, monthlyPropertyTaxRate, monthIndex);

    const cumulativeBuyHousingTax = (buyHousingTax / 12) * monthIndex;
    const monthlyCoOwnership = (coOwnershipFees || 0) / 12;
    const monthlyCoOwnershipRate = (coOwnershipEvolutionRate || 0) / 12;
    const cumulativeCoOwnership = geometricSeriesSum(monthlyCoOwnership, monthlyCoOwnershipRate, monthIndex);

    const monthlyAppreciationRate = annualAppreciationRate / 12;
    // Each monthIndex represents a hypothetical resale date. When requested,
    // the outstanding principal is settled from the sale proceeds, so only the
    // net resale value is deducted from the cumulative purchase cost.
    const propertyValue = noResale ? 0 : price * Math.pow(1 + monthlyAppreciationRate, monthIndex);
    const outstandingLoanBalance = repayLoanAtResale
        ? calculateOutstandingLoanBalance(
            borrowedAmount, annualInterestRate, loanDurationYears, monthIndex, deferralMonths
        )
        : 0;
    const netResaleValue = propertyValue - outstandingLoanBalance;

    // Additional incomes during purchase. The deferral is PER INCOME: when an
    // `incomes` array of { annualIncome, deferralMonths } is provided, each income
    // is only counted from the end of its own deferral; otherwise the legacy single
    // annualIncomes + incomeDeferralMonths pair is used.
    let cumulativeIncomes;
    if (Array.isArray(incomes)) {
        cumulativeIncomes = 0;
        for (const inc of incomes) {
            const deferral = Math.max(0, Math.floor(inc.deferralMonths || 0));
            const annual = (typeof inc.annualIncome === 'number' && isFinite(inc.annualIncome)) ? inc.annualIncome : 0;
            cumulativeIncomes += (annual / 12) * Math.max(0, monthIndex - deferral);
        }
    } else {
        const monthlyIncomes = annualIncomes / 12;
        const incomeDeferral = Math.max(0, Math.floor(incomeDeferralMonths));
        cumulativeIncomes = monthlyIncomes * Math.max(0, monthIndex - incomeDeferral);
    }

    return initialCost + cumulativeLoanPayments + cumulativePropertyTax +
           cumulativeBuyHousingTax + cumulativeCoOwnership - netResaleValue - cumulativeIncomes;
}

/**
 * Calculates cumulative rent costs up to a specific month (monthly precision).
 * @param {Object} params - Calculation parameters
 * @param {number} monthIndex - Month index (0 to maxMonths-1)
 * @returns {number} Net cumulative rent costs
 */
export function calculateCumulativeRentCosts(params, monthIndex) {
    // Note: the "additional incomes during purchase" (annualIncomes) are NOT deducted
    // here on purpose: they only exist in the buy scenario (e.g. renting a room in the
    // purchased property), so deducting them from the rent side as well would cancel
    // out and leave the pivot point unchanged. They are only deducted from the
    // cumulative purchase cost (see calculateCumulativePurchaseCosts).
    const { baseMonthlyRent, annualRentRate, monthlyRentingPropertyTax, rentingPropertyTaxRate } = params;

    const monthlyRentRate = annualRentRate / 12;
    const cumulativeRent = geometricSeriesSum(baseMonthlyRent, monthlyRentRate, monthIndex);

    const monthlyTaxRate = rentingPropertyTaxRate / 12;
    const cumulativeRentingTax = geometricSeriesSum(monthlyRentingPropertyTax, monthlyTaxRate, monthIndex);

    return cumulativeRent + cumulativeRentingTax;
}

/**
 * Approximates an upper bound ("année pivot maximum") beyond which no crossing is
 * possible anymore: after the loan is fully repaid, the monthly increment of the
 * cumulative rent grows geometrically at the rent rate, while the monthly increment
 * of the cumulative purchase cost is at most the property tax (geometric at the tax
 * evolution rate) plus the fixed monthly charges (housing tax, co-ownership).
 * Appreciation and incomes only decrease the purchase cumulative, so ignoring them
 * is conservative. If the rent rate exceeds the property-tax rate, the difference
 * (rent - purchase) is strictly increasing from the first month where the rent
 * increment dominates: once rent > purchase at or after that month, it stays so.
 * When co-ownership fees evolve, no finite bound is inferred and the full
 * requested horizon is scanned instead.
 * @param {Object} params - All calculation parameters
 * @returns {number} First month index from which rent > purchase is permanent once true (Infinity if no finite guarantee)
 */
function approximateMaxPivotMonth(params) {
    const coOwnershipRate = params.annualCoOwnershipRate ?? params.coOwnershipRate ?? 0;
    // The analytic bound below assumes fixed co-ownership fees. If they evolve,
    // scan the requested horizon instead of stopping at an invalid early bound.
    if (coOwnershipRate) return Infinity;

    const loanMonths = Math.max(0, (params.loanDurationYears || 0) * 12);
    const rentMonthlyRate = (params.annualRentRate || 0) / 12;
    const taxMonthlyRate = (params.annualPropertyTaxRate || 0) / 12;
    const baseRent = params.baseMonthlyRent || 0;
    const monthlyTax = (params.annualPropertyTax || 0) / 12;
    const fixedMonthlyCosts = ((params.buyHousingTax || 0) + (params.coOwnershipFees || 0)) / 12;
    // No finite guarantee if rent does not grow faster than the property tax
    if (rentMonthlyRate <= taxMonthlyRate || baseRent <= 0) return Infinity;
    // Smallest month >= loan end from which the rent increment permanently dominates
    // the maximal purchase increment (the ratio grows geometrically, so the first
    // month that satisfies the inequality is enough)
    const start = Math.max(1, loanMonths + 1);
    const maxIter = start + 12 * 1000; // cap at 1000 years of search
    for (let m = start; m < maxIter; m++) {
        const rentIncrement = baseRent * Math.pow(1 + rentMonthlyRate, m - 1);
        const taxIncrement = monthlyTax * Math.pow(1 + taxMonthlyRate, m - 1);
        if (rentIncrement - taxIncrement >= fixedMonthlyCosts) return m;
    }
    return Infinity;
}

/**
 * Finds the pivot point where buying becomes more advantageous than renting.
 * Returns object with years, months, and totalMonths for precise reporting.
 * The reported date is the LATEST date from which the cumulative purchase cost stays
 * below the cumulative rent cost: the last crossing where, at the previous month,
 * prevRent < prevPurchase && prevPurchase > 0 (renting still strictly cheaper and
 * cumulative purchase cost positive) and rent > purchase at the current month.
 * Counting starts at the deferral date itself (month 0, loan inception), NOT at the
 * end of the deferral: the net cumulative comparison is valid from day one, because
 * during a total deferral no payment is made but the interest is capitalized into the
 * higher post-deferral payments, so the cumulative purchase cost already reflects the
 * true cost at every month. A deferral can therefore make buying advantageous earlier.
 * The search is bounded by an analytic approximation of the maximum pivot year
 * (see approximateMaxPivotMonth): beyond it, once renting is more expensive it
 * stays more expensive, so no later crossing exists.
 * @param {Object} params - All calculation parameters
 * @param {number} params.maxDurationYears - Maximum duration to check (in years)
 * @param {number} [params.deferralMonths] - Months of total deferral at the start of the loan
 * @returns {Object} Pivot point: { years, months, totalMonths }
 */
export function findPivotPoint(params) {
    const maxMonths = params.maxDurationYears * 12;
    const maxPivotMonth = approximateMaxPivotMonth(params);

    // Counting starts at the deferral date (month 0 = loan inception)
    let prevPurchase = calculateCumulativePurchaseCosts(params, 0);
    let prevRent = calculateCumulativeRentCosts(params, 0);
    let lastCrossing = null;

    for (let month = 1; month <= maxMonths; month++) {
        const purchase = calculateCumulativePurchaseCosts(params, month);
        const rent = calculateCumulativeRentCosts(params, month);

        // Crossing into "buying more advantageous" with a positive cumulative
        // purchase cost: keep the LATEST one, buying stays better afterwards
        if (prevRent < prevPurchase && prevPurchase > 0 && rent > purchase) {
            lastCrossing = month - 1;
        }
        prevPurchase = purchase;
        prevRent = rent;

        // Beyond the analytic maximum pivot year, once rent > purchase no later
        // crossing is possible: stop scanning
        if (month >= maxPivotMonth && rent > purchase) break;
    }

    if (lastCrossing !== null) {
        return {
            years: Math.floor(lastCrossing / 12),
            months: lastCrossing % 12,
            totalMonths: lastCrossing
        };
    }

    // No crossing within the horizon: buying never becomes more advantageous
    return {
        years: Math.floor(maxMonths / 12),
        months: maxMonths % 12,
        totalMonths: maxMonths
    };
}

// ============================================
// LEGACY FUNCTIONS (Annual-based, CORRECTED)
// ============================================

/**
 * Resets the form and chart to their initial state.
 */
export async function resetForm() {
    document.getElementById('incomes-container').innerHTML =
        '<div class="income-container">' +
        '  <div class="income-inputs">' +
        '    <input type="number" id="income-0" name="income-0" placeholder="Revenu mensuel&nbsp;(€)" required>' +
        '    <input type="number" step="0.01" id="income-share-0" name="income-share-0" placeholder="Durée&nbsp;(% de l\'année)" required>' +
        '    <input type="number" step="1" min="0" id="deferral-0" name="deferral-0" placeholder="Différé&nbsp;(mois)" value="0" required>' +
        '  </div>' +
        '  <button class="change-income-button" type="button" id="add-income-button">+</button>' +
        '</div>';

    document.getElementById('form-calculator').reset();
    // A programmatic reset does not necessarily dispatch the form reset event
    // in every environment, so re-apply the conditional rate states here too.
    updateRateFieldsState();
    document.getElementById('simulation').innerHTML = '';
    let canvas = document.getElementById('myChart');
    if (!(canvas instanceof HTMLCanvasElement)) {
        console.warn('The element with id "myChart" is not a valid canvas. Creating a new canvas.');
        const newCanvas = document.createElement('canvas');
        newCanvas.id = 'myChart';
        document.getElementById('chart-container').appendChild(newCanvas);
        canvas = newCanvas;
    }
    const context = canvas.getContext('2d');
    if (context && typeof context.clearRect === 'function') {
        context.clearRect(0, 0, canvas.width, canvas.height);
    } else {
        console.warn('clearRect method is not available on the canvas context.');
    }
    const languageSelect = document.getElementById('language-select').value;
    const translation = await loadTranslations(languageSelect);
    updateContent(translation);
}

/**
 * Calculates the monthly payment (loan + insurance).
 * Note: Insurance is approximated based on initial borrowed amount for backward compatibility.
 * For precise monthly insurance, use calculateMonthlyPaymentBreakdown.
 * @param {number} borrowedAmount - Loan amount
 * @param {number} loanDuration - Loan duration in years
 * @param {number} interestRateAnnual - Annual interest rate (as decimal)
 * @param {number} insuranceRate - Annual insurance rate (as decimal)
 * @returns {number} Monthly payment (loan + insurance approximation)
 */
export function calculateMonthlyPayment(borrowedAmount, loanDuration, interestRateAnnual, insuranceRate) {
    if (borrowedAmount <= 0 || loanDuration <= 0) {
        console.warn('Invalid borrowed amount or loan duration:', borrowedAmount, loanDuration);
        return 0;
    }
    const loanPayment = calculateLoanMonthlyPayment(borrowedAmount, loanDuration, interestRateAnnual);
    // Approximation: insurance on initial balance (for backward compatibility)
    const insurancePayment = borrowedAmount * (insuranceRate / 12);
    return loanPayment + insurancePayment;
}

/**
 * Calculates the Annual Percentage Rate (APR) using the Newton-Raphson method.
 */
export function calculateAPR() {
    const { insuranceRate, interestRate, fileFees, price, notary, agencyCommission, contribution, loanDuration, workCost, deferralMonths } = getFormValues();
    const { borrowedAmount } = calculateBorrowedAmount(price, notary, agencyCommission, fileFees, contribution, workCost);
    if (borrowedAmount <= 0 || loanDuration <= 0) {
        console.warn('Invalid borrowed amount or loan duration:', borrowedAmount, loanDuration);
        return 0;
    }
    const totalMonths = loanDuration * 12;
    const deferral = Math.min(Math.max(0, Math.floor(deferralMonths)), totalMonths);
    const effectiveMonths = totalMonths - deferral;
    if (effectiveMonths <= 0) {
        return 0;
    }
    // With a total deferral, interest is capitalized then repaid over the remaining duration
    const monthlyRate = interestRate / 12;
    const capitalizedAmount = borrowedAmount * Math.pow(1 + monthlyRate, deferral);
    const monthlyPayment = calculateMonthlyPayment(capitalizedAmount, effectiveMonths / 12, interestRate, insuranceRate);
    let aprMonthly = interestRate / 12;
    const epsilon = 1e-7;
    const maxIter = 10000;
    for (let i = 0; i < maxIter; i++) {
        const y = calculateAPRFunction(aprMonthly, monthlyPayment, totalMonths, borrowedAmount, deferral);
        const yPrime = calculateAPRDerivative(aprMonthly, monthlyPayment, totalMonths, deferral);
        if (Math.abs(yPrime) < 1e-10) break;
        const next = aprMonthly - y / yPrime;
        if (Math.abs(next - aprMonthly) < epsilon) { aprMonthly = next; break; }
        aprMonthly = next;
    }
    const apr = aprMonthly * 12 * 100;
    return apr > 0 && isFinite(apr) ? apr : 0;
}

function calculateAPRFunction(r, monthlyPayment, totalMonths, borrowedAmount, deferralMonths = 0) {
    let sum = 0;
    for (let n = 1; n <= totalMonths; n++) {
        const payment = n <= deferralMonths ? 0 : monthlyPayment;
        sum += payment / Math.pow(1 + r, n);
    }
    return sum - borrowedAmount;
}
function calculateAPRDerivative(r, monthlyPayment, totalMonths, deferralMonths = 0) {
    let sum = 0;
    for (let n = 1; n <= totalMonths; n++) {
        if (n <= deferralMonths) continue;
        sum -= n * monthlyPayment / Math.pow(1 + r, n + 1);
    }
    return sum;
}

/**
 * Calculates the monthly payment (loan + insurance).
}

/**
 * Adds a new income input container.
 */
export function addIncome() {
    const container = document.getElementById('incomes-container');
    const incomeContainers = container.querySelectorAll('.income-container');
    const incomeCount = incomeContainers.length;
    const lastIncomeContainer = incomeContainers[0];
    const currentIncomeValue = lastIncomeContainer.querySelector('input[name^="income-"]').value.trim();
    const currentTimeShareValue = lastIncomeContainer.querySelector('input[name^="income-share-"]').value.trim();
    const deferralInput = lastIncomeContainer.querySelector('input[name^="deferral-"]');
    // an empty deferral means 0 (no deferral)
    const currentDeferralValue = deferralInput && deferralInput.value.trim() !== '' ? deferralInput.value.trim() : '0';
    if (!isValidNumber(currentIncomeValue) || !isValidPercentage(currentTimeShareValue) || !isValidNumber(currentDeferralValue)) {
        console.log("Invalid input detected:", { income: currentIncomeValue, duration: currentTimeShareValue, deferral: currentDeferralValue });
        return;
    }
    const newIncomeContainer = document.createElement('div');
    newIncomeContainer.className = 'income-container';
    const incomeInputsDiv = document.createElement('div');
    incomeInputsDiv.className = 'income-inputs';
    const inputIncome = document.createElement('input');
    inputIncome.type = 'number';
    inputIncome.id = `income-${incomeCount}`;
    inputIncome.name = `income-${incomeCount}`;
    inputIncome.placeholder = 'Revenu mensuel&nbsp;(€)';
    inputIncome.required = true;
    inputIncome.value = currentIncomeValue;
    const inputDuration = document.createElement('input');
    inputDuration.type = 'number';
    inputDuration.step = '0.01';
    inputDuration.id = `income-share-${incomeCount}`;
    inputDuration.name = `income-share-${incomeCount}`;
    inputDuration.placeholder = 'Durée&nbsp;(% de l\'année)';
    inputDuration.required = true;
    inputDuration.value = currentTimeShareValue;
    const inputDeferral = document.createElement('input');
    inputDeferral.type = 'number';
    inputDeferral.step = '1';
    inputDeferral.min = '0';
    inputDeferral.id = `deferral-${incomeCount}`;
    inputDeferral.name = `deferral-${incomeCount}`;
    inputDeferral.placeholder = 'Différé&nbsp;(mois)';
    inputDeferral.required = true;
    inputDeferral.value = currentDeferralValue;
    incomeInputsDiv.appendChild(inputIncome);
    incomeInputsDiv.appendChild(inputDuration);
    incomeInputsDiv.appendChild(inputDeferral);
    newIncomeContainer.appendChild(incomeInputsDiv);
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.id = `delete-income-button-${incomeCount}`;
    deleteButton.className = 'change-income-button';
    deleteButton.textContent = '-';
    deleteButton.onclick = () => deleteIncome(deleteButton);
    newIncomeContainer.appendChild(deleteButton);
    container.appendChild(newIncomeContainer);
    lastIncomeContainer.querySelector('input[name^="income-"]').value = "";
    lastIncomeContainer.querySelector('input[name^="income-share-"]').value = "";
    const lastDeferralInput = lastIncomeContainer.querySelector('input[name^="deferral-"]');
    if (lastDeferralInput) lastDeferralInput.value = "";
    // refresh the show/hide state of the share & deferral inputs of every income row
    updateRateFieldsState();
}

/**
 * Deletes an income input container.
 */
export function deleteIncome(button) {
    const incomeContainer = button.parentElement;
    incomeContainer.remove();
}

/**
 * Enables/disables the evolution-rate inputs depending on the base value they apply
 * to: a rate is inactive when its base amount is 0 or invalid (it would have no effect anyway).
 * - purchase section: propertyTaxRate applies to propertyTax and
 *   coOwnershipRate applies to coOwnership
 * - renting section: rentingPropertyTaxRate applies to rentingHousingTax,
 *   fictitiousRentRate applies to fictitiousRent
 */
export function updateRateFieldsState() {
    const pairs = [
        ['propertyTax', 'propertyTaxRate'],
        ['coOwnership', 'coOwnershipRate'],
        ['rentingHousingTax', 'rentingPropertyTaxRate'],
        ['fictitiousRent', 'fictitiousRentRate']
    ];
    for (const [baseId, rateId] of pairs) {
        const base = document.getElementById(baseId);
        const rate = document.getElementById(rateId);
        if (base && rate) {
            const baseValue = parseFloat(base.value);
            const inactive = !Number.isFinite(baseValue) || baseValue === 0;
            rate.disabled = inactive;
            // toggle the state on the whole form-group: greyed out AND hidden,
            // so the rate only shows once its base value makes sense (not 0)
            const group = rate.closest('.form-group');
            if (group) {
                group.classList.toggle('disabled', inactive);
                group.classList.toggle('hidden', inactive);
            }
        }
    }

    // Loan repayment on resale is meaningful only when the property is resold.
    // Clear a stale selection as well as disabling/hiding the dependent field.
    const noResaleToggle = document.getElementById('no-resale');
    const repayLoanToggle = document.getElementById('repay-loan-on-resale');
    if (repayLoanToggle) {
        const unavailable = !noResaleToggle || noResaleToggle.checked;
        repayLoanToggle.disabled = unavailable;
        if (unavailable) repayLoanToggle.checked = false;
        const group = repayLoanToggle.closest('.form-group');
        if (group) {
            group.classList.toggle('disabled', unavailable);
            group.classList.toggle('hidden', unavailable);
        }
    }

    // Incomes section: per income row, the duration (share) and the deferral inputs
    // are only relevant when that row's income amount is not 0 — hide them until then
    const incomesContainer = document.getElementById('incomes-container');
    if (incomesContainer) {
        incomesContainer.querySelectorAll('.income-container').forEach(container => {
            const incomeInput = container.querySelector('input[name^="income-"]');
            const inactive = !incomeInput || !(parseFloat(incomeInput.value) > 0);
            ['input[name^="income-share-"]', 'input[name^="deferral-"]'].forEach(sel => {
                const el = container.querySelector(sel);
                if (el) {
                    el.disabled = inactive;
                    el.classList.toggle('disabled', inactive);
                    el.classList.toggle('hidden', inactive);
                }
            });
        });
    }
}

/**
 * Extracts and sums all incomes, weighted by their duration.
 * Returns ANNUAL income.
 */
export function extractIncomes() {
    let cumulIncomes = 0;
    const incomesContainer = document.getElementById('incomes-container');
    const incomeContainers = incomesContainer.querySelectorAll('.income-container');
    incomeContainers.forEach(container => {
        const incomeInput = container.querySelector('input[name^="income"]');
        const incomeShareInput = container.querySelector('input[name^="income-share"]');
        const income = incomeInput ? parseFloat(incomeInput.value) || 0 : 0;
        const incomeShare = incomeShareInput ? parseFloat(incomeShareInput.value) || 0 : 0;
        cumulIncomes += income * (incomeShare / 100) * 12; // Annual income
    });
    return cumulIncomes;
}

/**
 * Extracts each income entry with its own deferral (in months) before it starts.
 * Returns an array of { annualIncome, deferralMonths }.
 * The deferral is PER INCOME: each additional income can start at a different time.
 */
export function extractIncomesDetails() {
    const details = [];
    const incomesContainer = document.getElementById('incomes-container');
    if (!incomesContainer) return details;
    const incomeContainers = incomesContainer.querySelectorAll('.income-container');
    incomeContainers.forEach(container => {
        const incomeInput = container.querySelector('input[name^="income-"]');
        const incomeShareInput = container.querySelector('input[name^="income-share-"]');
        const deferralInput = container.querySelector('input[name^="deferral-"]');
        const income = incomeInput ? parseFloat(incomeInput.value) || 0 : 0;
        const incomeShare = incomeShareInput ? parseFloat(incomeShareInput.value) || 0 : 0;
        const deferralMonths = deferralInput ? Math.max(0, parseInt(deferralInput.value) || 0) : 0;
        details.push({ annualIncome: income * (incomeShare / 100) * 12, deferralMonths });
    });
    return details;
}

// ============================================
// LEGACY FUNCTIONS - CORRECTED VERSIONS
// ============================================

/**
 * Calculates cumulative rent losses over time (ANNUAL precision).
 * CORRECTED: Now uses geometric series for rent evolution.
 * @param {number} monthlyRent - Monthly rent amount
 * @param {number} rentDuration - Duration in years
 * @param {number} annualRentRate - Annual rent evolution rate (as decimal)
 * @param {number} annualRentingHousingTax - Annual renting housing tax
 * @param {number} annualRentingPropertyTaxRate - Annual housing tax evolution rate
 * @returns {Array} Array of cumulative rent losses for each year
 */
export function calculateRentLosses(monthlyRent, rentDuration, annualRentRate, annualRentingHousingTax, annualRentingPropertyTaxRate = 0) {
    const rentLosses = [];
    for (let year = 1; year <= rentDuration; year++) {
        // Cumulative property tax (geometric series - annual compounding)
        const cumulRentingHousingTax = annualRentingPropertyTaxRate === 0
            ? annualRentingHousingTax * year
            : annualRentingHousingTax * (Math.pow(1 + annualRentingPropertyTaxRate, year) - 1) / annualRentingPropertyTaxRate;

        // Cumulative rent (geometric series - CORRECTED)
        // Formula: 12 * monthlyRent * ((1 + rate)^year - 1) / rate
        const cumulRent = annualRentRate === 0
            ? monthlyRent * 12 * year  // Constant rent
            : 12 * monthlyRent * (Math.pow(1 + annualRentRate, year) - 1) / annualRentRate;

        rentLosses.push(cumulRentingHousingTax + Math.round(cumulRent));
    }
    return rentLosses;
}

/**
 * Finds the pivot year where renting becomes more expensive than buying.
 * CORRECTED: Now uses geometric series for rent evolution and aligns with calculateRentLosses.
 * @param {number} price - Property price
 * @param {number} notaryFees - Notary fees (already calculated)
 * @param {number} agencyCommissionFees - Agency commission fees (already calculated)
 * @param {number} contribution - Personal contribution
 * @param {number} monthlyPayment - Monthly loan payment (including insurance)
 * @param {number} annualPropertyTax - Annual property tax
 * @param {number} annualBuyHousingTax - Annual buy housing tax
 * @param {number} annualRentingHousingTax - Annual renting housing tax
 * @param {number} annualAppreciationRate - Annual property appreciation rate
 * @param {number} maxDuration - Maximum duration in years
 * @param {number} loanDuration - Loan duration in years
 * @param {number} monthlyRent - Monthly rent
 * @param {number} annualRentRate - Annual rent evolution rate
 * @param {number} annualIncomes - Annual incomes
 * @param {number} annualCoOwnershipFees - Annual co-ownership fees
 * @param {number} fileFees - File fees
 * @param {number} annualPropertyTaxRate - Annual property tax evolution rate
 * @param {number} annualRentingPropertyTaxRate - Annual renting property tax evolution rate
 * @param {boolean} [noResale=false] - When true, the resale value is NOT deducted (buyer keeps the property)
 * @param {number} [incomeDeferralMonths=0] - Months after the purchase before the additional incomes start
 * @param {number} [annualCoOwnershipRate=0] - Annual co-ownership fee evolution rate (as decimal)
 * @returns {number} Pivot year (integer)
 */
export function findPivotYear(
    price, notaryFees, agencyCommissionFees, contribution,
    monthlyPayment, annualPropertyTax, annualBuyHousingTax, annualRentingHousingTax,
    annualAppreciationRate, maxDuration, loanDuration, monthlyRent, annualRentRate,
    annualIncomes, annualCoOwnershipFees, fileFees, annualPropertyTaxRate, annualRentingPropertyTaxRate = 0,
    noResale = false, incomeDeferralMonths = 0, annualCoOwnershipRate = 0
) {
    const initialCost = price + notaryFees + agencyCommissionFees + fileFees + contribution;

    for (let year = 1; year <= maxDuration; year++) {
        // Property value (not deducted when the buyer chooses not to resell)
        const resaleValue = noResale ? 0 : price * Math.pow(1 + annualAppreciationRate, year);

        // Cumulative loan payments
        const cumulMonthlyPayments = year <= loanDuration
            ? monthlyPayment * 12 * year
            : monthlyPayment * 12 * loanDuration;

        // Cumulative property tax (geometric series)
        const cumulPropertyTax = annualPropertyTaxRate === 0
            ? annualPropertyTax * year
            : annualPropertyTax * (Math.pow(1 + annualPropertyTaxRate, year) - 1) / annualPropertyTaxRate;

        // Cumulative buy housing tax
        const cumulBuyHousingTax = annualBuyHousingTax * year;

        // Cumulative co-ownership fees
        const cumulativeCoOwnershipFees = annualCoOwnershipRate === 0
            ? annualCoOwnershipFees * year
            : annualCoOwnershipFees * (Math.pow(1 + annualCoOwnershipRate, year) - 1) / annualCoOwnershipRate;

        // Net purchase losses (incomes only counted after the income deferral)
        const effectiveIncomeYears = Math.max(0, year - incomeDeferralMonths / 12);
        const netPurchaseLosses = initialCost + cumulMonthlyPayments + cumulPropertyTax +
                                    cumulBuyHousingTax + cumulativeCoOwnershipFees -
                                    resaleValue - (annualIncomes * effectiveIncomeYears);

        // Cumulative rent (geometric series - CORRECTED)
        const cumulRent = annualRentRate === 0
            ? monthlyRent * 12 * year
            : 12 * monthlyRent * (Math.pow(1 + annualRentRate, year) - 1) / annualRentRate;

        // Cumulative renting property tax (geometric series)
        const cumulRentingHousingTax = annualRentingPropertyTaxRate === 0
            ? annualRentingHousingTax * year
            : annualRentingHousingTax * (Math.pow(1 + annualRentingPropertyTaxRate, year) - 1) / annualRentingPropertyTaxRate;

        // Net rent losses: the additional incomes during purchase only apply to the
        // buy scenario, so they are NOT deducted from the rent side
        const netRentLosses = cumulRent + cumulRentingHousingTax;

        if (netRentLosses > netPurchaseLosses) {
            return year - 1;
        }
    }

    console.log('No crossing before ', maxDuration, ' years');
    return maxDuration;
}

/**
 * Calculates cumulative purchase losses over time (ANNUAL precision).
 * @param {number} price - Property price
 * @param {number} notaryFees - Notary fees (already calculated)
 * @param {number} agencyCommissionFees - Agency commission fees (already calculated)
 * @param {number} contribution - Personal contribution
 * @param {number} monthlyPayment - Monthly loan payment
 * @param {number} annualPropertyTax - Annual property tax
 * @param {number} annualBuyHousingTax - Annual buy housing tax
 * @param {number} annualAppreciationRate - Annual property appreciation rate
 * @param {number} maxDuration - Maximum duration in years
 * @param {number} loanDuration - Loan duration in years
 * @param {number} annualIncomes - Annual incomes
 * @param {number} annualCoOwnershipFees - Annual co-ownership fees
 * @param {number} fileFees - File fees
 * @param {number} annualPropertyTaxRate - Annual property tax evolution rate
 * @param {boolean} [noResale=false] - When true, the resale value is NOT deducted (buyer keeps the property)
 * @param {number} [incomeDeferralMonths=0] - Months after the purchase before the additional incomes start
 * @param {number} [annualCoOwnershipRate=0] - Annual co-ownership fee evolution rate (as decimal)
 * @returns {Array} Array of cumulative purchase losses for each year
 */
export function calculatePurchaseLosses(
    price, notaryFees, agencyCommissionFees, contribution,
    monthlyPayment, annualPropertyTax, annualBuyHousingTax, annualAppreciationRate,
    maxDuration, loanDuration, annualIncomes, annualCoOwnershipFees, fileFees,
    annualPropertyTaxRate, noResale = false, incomeDeferralMonths = 0, annualCoOwnershipRate = 0
) {
    const purchaseLosses = [];
    const initialCost = price + notaryFees + agencyCommissionFees + fileFees + contribution;

    for (let year = 1; year <= maxDuration; year++) {
        const resaleValue = noResale ? 0 : price * Math.pow(1 + annualAppreciationRate, year);
        const cumulMonthlyPayments = year <= loanDuration
            ? monthlyPayment * 12 * year
            : monthlyPayment * 12 * loanDuration;
        const cumulPropertyTax = annualPropertyTaxRate === 0
            ? annualPropertyTax * year
            : annualPropertyTax * (Math.pow(1 + annualPropertyTaxRate, year) - 1) / annualPropertyTaxRate;
        const cumulBuyHousingTax = annualBuyHousingTax * year;
        const cumulativeCoOwnershipFees = annualCoOwnershipRate === 0
            ? annualCoOwnershipFees * year
            : annualCoOwnershipFees * (Math.pow(1 + annualCoOwnershipRate, year) - 1) / annualCoOwnershipRate;

        const effectiveIncomeYears = Math.max(0, year - incomeDeferralMonths / 12);
        const netPurchaseLosses = initialCost + cumulMonthlyPayments + cumulPropertyTax +
                                cumulBuyHousingTax + cumulativeCoOwnershipFees -
                                resaleValue - (annualIncomes * effectiveIncomeYears);

        const roundedLosses = Math.round(netPurchaseLosses);
        purchaseLosses.push(Math.max(0, roundedLosses));
    }

    return purchaseLosses;
}

// ============================================
// FORM UTILITY FUNCTIONS
// ============================================

/**
 * Validates if a value is a non-negative number.
 */
function isValidNumber(value) {
    if (value === "" || value === null || value === undefined) return false;
    const num = parseFloat(value);
    return !isNaN(num) && isFinite(num) && num >= 0;
}

/**
 * Validates if a value is a valid percentage (0-100).
 */
function isValidPercentage(value) {
    if (value === "" || value === null || value === undefined) return false;
    const num = parseFloat(value);
    return !isNaN(num) && isFinite(num) && num >= 0 && num <= 100;
}

/**
 * Extracts and parses form values.
 * Uses safe access to handle missing elements (for tests).
 */
export function getFormValues() {
    const getValue = (id, divisor = 1) => {
        const element = document.getElementById(id);
        return element ? (parseFloat(element.value) / divisor) || 0 : 0;
    };
    return {
        insuranceRate: getValue('insurance-rate', 100),
        interestRate: getValue('interest-rate', 100),
        fileFees: getValue('file-fees'),
        price: getValue('price'),
        notary: getValue('notary', 100),
        agencyCommission: getValue('agency-commission', 100),
        contribution: getValue('contribution'),
        workCost: getValue('workCost'),
        loanDuration: getValue('loanDuration'),
        deferralMonths: getValue('deferralMonths'),
        rentingPropertyTaxRate: getValue('rentingPropertyTaxRate', 100),
    };
}
