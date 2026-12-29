/**
 * @jest-environment jsdom
 */
import { generateReport } from '../js/report-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('generateReport', () => {
  beforeAll(() => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    document.body.innerHTML = html;

    // Mock canvas getContext for jsdom
    const mockContext = {
      canvas: {
        width: 800,
        height: 600,
        parentNode: { clientWidth: 800, clientHeight: 600 }
      },
      clearRect: jest.fn(),
      getImageData: jest.fn(() => ({ data: new Array(4).fill(0) }))
    };
    HTMLCanvasElement.prototype.getContext = jest.fn(() => mockContext);

    // Mock Chart globally
    global.Chart = class {
      constructor(ctx, config) {
        this.ctx = ctx;
        this.config = config;
      }
      destroy() {}
    };

    // Mock Hammer globally
    global.Hammer = {
      Manager: class {
        constructor(element) {
          this.element = element;
          this.handlers = {};
        }
        add(input) {
          // Mock add method
        }
        on(event, handler) {
          if (!this.handlers[event]) {
            this.handlers[event] = [];
          }
          this.handlers[event].push(handler);
        }
      },
      Pinch: class {}
    };
  });

  test('generates a report with purchase, loan, and renting sections', async () => {
    // Mock dependencies
    jest.spyOn(require('../js/report-handler.js'), 'getReportFormValues').mockReturnValue({
      price: 300000,
      notary: 0.08,
      appreciationRate: 0.02,
      agencyCommission: 0,
      contribution: 60000,
      interestRate: 0.035,
      loanDuration: 20,
      insuranceRate: 0.003,
      fictitiousRent: 1000,
      buyHousingTax: 500,
      rentingHousingTax: 300,
      propertyTax: 1000,
      fictitiousRentRate: 0.01,
      coOwnershipFees: 1500,
      fileFees: 1000,
      noResale: false,
      maxDuration: 30,
    });

    jest.spyOn(require('../js/handle-language.js'), 'loadTranslations').mockResolvedValue({
      reportTitle: 'Report Title',
      reportPurchase: 'Purchase',
      reportPrice: 'Price',
      reportNotaryFees: 'Notary Fees',
      reportAppreciationRate: 'Appreciation Rate',
      reportAgencyCommission: 'Agency Commission',
      reportPurchaseTotal: 'Purchase Total',
      reportCoOwnership: 'Co-Ownership Fees',
      reportBuyHousingTax: 'Buy Housing Tax',
      reportLoan: 'Loan',
      contribution: 'Contribution',
      reportBorrowedAmount: 'Borrowed Amount',
      reportInsuranceRate: 'Insurance Rate',
      reportInterestRate: 'Interest Rate',
      reportAPR: 'APR',
      reportMonthlyPayment: 'Monthly Payment',
      reportTotalInterests: 'Total Interests',
      reportLoanTotalCost: 'Loan Total Cost',
      reportRenting: 'Renting',
      reportFictitiousMonthlyRent: 'Fictitious Monthly Rent',
      reportFictitiousRentEvolutionRate: 'Fictitious Rent Evolution Rate',
      reportRentingHousingTax: 'Renting Housing Tax',
      reportPropertyTax: 'Property Tax',
      reportMonthlyAgregatedIncome: 'Monthly Aggregated Income',
      reportResale: 'Resale of the property',
      yes: 'Yes',
      no: 'No',
      year: 'Year',
      graphTitle: 'Graph Title',
      currencyFormat: 'fr-FR',
    });

    jest.spyOn(require('../js/report-handler.js'), 'generateChart').mockResolvedValue();
    jest.spyOn(require('../js/report-handler.js'), 'setupPDFDownloadSection').mockImplementation();
    jest.spyOn(require('../js/form-handler.js'), 'calculateMonthlyPayment').mockReturnValue(1160.46);
    jest.spyOn(require('../js/form-handler.js'), 'extractIncomes').mockReturnValue(48000);
    jest.spyOn(require('../js/form-handler.js'), 'calculateAPR').mockReturnValue(0.038);
    jest.spyOn(require('../js/form-handler.js'), 'findPivotYear').mockReturnValue(10);
    jest.spyOn(require('../js/form-handler.js'), 'calculateRentLosses').mockReturnValue(Array(20).fill(12000));
    jest.spyOn(require('../js/form-handler.js'), 'calculatePurchaseLosses').mockReturnValue(Array(20).fill(15000));
    jest.spyOn(require('../js/report-handler.js'), 'calculatePurchaseTotals').mockReturnValue({
      borrowedAmount: 265000,
      notaryFees: 24000,
      agencyCommissionFees: 0,
      purchaseTotal: 334000,
    });

    await generateReport();

    const simulationContainer = document.getElementById('simulation');
    expect(simulationContainer.querySelectorAll('.results-section').length).toBeGreaterThan(0);
  });

  test('purchase section shows the additional income and the resale choice of the buy scenario', async () => {
    const incomeDetailsSpy = jest.spyOn(require('../js/form-handler.js'), 'extractIncomesDetails').mockReturnValue([
      { annualIncome: 12000, deferralMonths: 6 },
      { annualIncome: 24000, deferralMonths: 12 },
      { annualIncome: 12000, deferralMonths: 0 }
    ]);
    // Note: generateReport calls the module-local getReportFormValues, so the DOM is
    // the reliable way to drive the form values here: check "no resale" for real
    document.getElementById('no-resale').checked = true;

    jest.spyOn(require('../js/handle-language.js'), 'loadTranslations').mockResolvedValue({
      reportTitle: 'Report Title',
      reportPurchase: 'Purchase',
      reportPrice: 'Price',
      reportNotaryFees: 'Notary Fees',
      reportAppreciationRate: 'Appreciation Rate',
      reportAgencyCommission: 'Agency Commission',
      reportPurchaseTotal: 'Purchase Total',
      reportCoOwnership: 'Co-Ownership Fees',
      reportBuyHousingTax: 'Buy Housing Tax',
      reportLoan: 'Loan',
      contribution: 'Contribution',
      reportBorrowedAmount: 'Borrowed Amount',
      reportInsuranceRate: 'Insurance Rate',
      reportInterestRate: 'Interest Rate',
      reportAPR: 'APR',
      reportMonthlyPayment: 'Monthly Payment',
      reportTotalInterests: 'Total Interests',
      reportLoanTotalCost: 'Loan Total Cost',
      reportRenting: 'Renting',
      reportFictitiousMonthlyRent: 'Fictitious Monthly Rent',
      reportFictitiousRentEvolutionRate: 'Fictitious Rent Evolution Rate',
      reportRentingHousingTax: 'Renting Housing Tax',
      reportPropertyTax: 'Property Tax',
      reportMonthlyAgregatedIncome: 'Monthly Aggregated Income',
      reportResale: 'Resale of the property',
      yes: 'Yes',
      no: 'No',
      reportChoices: 'Simulation choices',
      choiceResaleLabel: 'Resale of the property at the end',
      choiceResaleYesDesc: 'Yes — resale value deducted',
      choiceResaleNoDesc: 'No — resale value not deducted',
      choiceIncomesLabel: 'Additional incomes during purchase',
      choiceNoIncomes: 'None',
      choiceDeferralLabel: 'Total repayment deferral',
      choiceIncomesDetailPrefix: 'including',
      choiceIncomeDeferralAfter: 'after',
      month: 'month',
      months: 'months',
      year: 'Year',
      graphTitle: 'Graph Title',
      currencyFormat: 'fr-FR',
    });

    jest.spyOn(require('../js/report-handler.js'), 'generateChart').mockResolvedValue();
    jest.spyOn(require('../js/report-handler.js'), 'setupPDFDownloadSection').mockImplementation();
    jest.spyOn(require('../js/form-handler.js'), 'calculateMonthlyPayment').mockReturnValue(1160.46);
    jest.spyOn(require('../js/form-handler.js'), 'extractIncomes').mockReturnValue(48000);
    jest.spyOn(require('../js/form-handler.js'), 'calculateAPR').mockReturnValue(0.038);
    jest.spyOn(require('../js/report-handler.js'), 'calculatePurchaseTotals').mockReturnValue({
      borrowedAmount: 265000,
      notaryFees: 24000,
      agencyCommissionFees: 0,
      purchaseTotal: 334000,
    });

    await generateReport();

    const simulationContainer = document.getElementById('simulation');
    const findSection = (title) =>
      Array.from(simulationContainer.querySelectorAll('.results-section'))
        .find(s => s.querySelector('.results-section-toggle').textContent === title);

    // The choices section comes first and states the decisions made
    const choicesSection = simulationContainer.querySelector('.results-section');
    expect(choicesSection.querySelector('.results-section-toggle').textContent).toBe('Simulation choices');
    expect(choicesSection.textContent).toContain('Resale of the property at the end');
    expect(choicesSection.textContent).toContain('No — resale value not deducted');
    expect(choicesSection.textContent).toContain('Additional incomes during purchase');
    expect(choicesSection.textContent).toContain('4000');
    expect(choicesSection.textContent).toContain('Total repayment deferral');
    expect(choicesSection.textContent).not.toContain('Deferral before receiving the additional incomes');
    expect(choicesSection.querySelectorAll('tr')).toHaveLength(3);
    const incomeRow = Array.from(choicesSection.querySelectorAll('tr'))
      .find(tr => tr.cells[0].textContent === 'Additional incomes during purchase');
    expect(incomeRow).toBeDefined();
    expect(incomeRow.cells[1].textContent).toContain('4000.00');
    expect(incomeRow.cells[1].textContent).toContain('including 1000.00 € after 6 months, 2000.00 € after 12 months.');
    expect(incomeRow.cells[1].querySelector('small')).not.toBeNull();

    const purchaseSection = findSection('Purchase');
    // The additional incomes during purchase are part of the buy scenario
    expect(purchaseSection.textContent).toContain('Monthly Aggregated Income');
    expect(purchaseSection.textContent).toContain('4000');
    // The "do not resell" choice is visible in the buy scenario
    const rows = Array.from(purchaseSection.querySelectorAll('tr'));
    const resaleRow = rows.find(tr => tr.cells[0].textContent === 'Resale of the property');
    expect(resaleRow).toBeDefined();
    expect(resaleRow.cells[1].textContent).toBe('No');
    // The additional incomes must NOT appear in the renting section anymore
    const rentingSection = findSection('Renting');
    expect(rentingSection.textContent).not.toContain('Monthly Aggregated Income');
    incomeDetailsSpy.mockRestore();
  });

  test('without resale and without incomes, the crossing beyond 30 years is still found', async () => {
    document.getElementById('no-resale').checked = true;
    jest.spyOn(require('../js/report-handler.js'), 'generateChart').mockResolvedValue();
    jest.spyOn(require('../js/report-handler.js'), 'setupPDFDownloadSection').mockImplementation();
    jest.spyOn(require('../js/form-handler.js'), 'extractIncomes').mockReturnValue(0);

    await generateReport();

    // default values + no resale: the crossing is at ~47 years, beyond the 30-year
    // base horizon; the adaptive horizon must still find it (summary year > 30)
    expect(parseInt(document.getElementById('repaymentYearDisplay').textContent, 10)).toBeGreaterThan(30);
    document.getElementById('no-resale').checked = false;
  });

  test('summary shows the resale with repayment note only when both choices apply', async () => {
    const noResale = document.getElementById('no-resale');
    const repayLoan = document.getElementById('repay-loan-on-resale');
    const note = document.getElementById('summary-resale-repayment');

    jest.spyOn(require('../js/report-handler.js'), 'generateChart').mockResolvedValue();
    jest.spyOn(require('../js/report-handler.js'), 'setupPDFDownloadSection').mockImplementation();
    jest.spyOn(require('../js/form-handler.js'), 'extractIncomes').mockReturnValue(0);
    jest.spyOn(require('../js/handle-language.js'), 'loadTranslations').mockResolvedValue({
      reportTitle: 'Report Title',
      summaryResaleRepayment: 'RESALE AND REPAYMENT NOTE',
      year: 'year',
      years: 'years',
      month: 'month',
      months: 'months',
      and: 'and',
      graphTitle: 'Graph Title'
    });

    noResale.checked = false;
    repayLoan.checked = true;
    await generateReport();
    expect(note.hidden).toBe(false);
    expect(note.textContent).toBe('RESALE AND REPAYMENT NOTE');

    repayLoan.checked = false;
    await generateReport();
    expect(note.hidden).toBe(true);

    // The report must also enforce the dependency if a stale checkbox value
    // is supplied programmatically without running the UI state updater.
    noResale.checked = true;
    repayLoan.checked = true;
    await generateReport();
    expect(note.hidden).toBe(true);

    noResale.checked = false;
    repayLoan.checked = false;
  });
});
