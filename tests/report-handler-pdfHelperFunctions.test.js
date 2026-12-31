/**
 * @jest-environment jsdom
 */
import {
  addPurchaseTable,
  addLoanTable,
  addRentingTable,
  addChoicesTable,
  addRepaymentYear,
  addMonthlyBreakdownTable,
  addYearlyTotalsTable,
  addChartToPDF,
  addPDFHeader,
} from '../js/report-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('PDF Helper Functions', () => {
  let mockDoc;
beforeAll(() => {
    const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
    document.body.innerHTML = html;

    // // Mock Chart globally
    // global.Chart = class {
    //   constructor(ctx, config) {
    //     this.ctx = ctx;
    //     this.config = config;
    //   }
    //   destroy() {}
    // };

    // // Mock Hammer globally
    // global.Hammer = {
    //   Manager: class {
    //     constructor(element) {
    //       this.element = element;
    //       this.handlers = {};
    //     }
    //     add(input) {
    //       // Mock add method
    //     }
    //     on(event, handler) {
    //       if (!this.handlers[event]) {
    //         this.handlers[event] = [];
    //       }
    //       this.handlers[event].push(handler);
    //     }
    //   },
    //   Pinch: class {}
    // };
  });
  beforeEach(() => {
    mockDoc = {
      setFontSize: jest.fn(),
      setTextColor: jest.fn(),
      text: jest.fn(),
      autoTable: jest.fn(),
      addImage: jest.fn(),
      addPage: jest.fn(),
      internal: {
        pageSize: {
          getWidth: jest.fn().mockReturnValue(200),
          getHeight: jest.fn().mockReturnValue(300),
        },
      },
      lastAutoTable: { finalY: 50 },
    };
  });

  test('addPurchaseTable adds a purchase table to the PDF', () => {
    addPurchaseTable(
      mockDoc,
      {
        reportPurchase: 'Purchase',
        reportPrice: 'Price',
        reportNotaryFees: 'Notary Fees',
        reportAppreciationRate: 'Appreciation Rate',
        reportAgencyCommission: 'Agency Commission',
        reportWorkCost: 'Renovation Works',
        reportPurchaseTotal: 'Purchase Total',
        reportCoOwnership: 'Co-Ownership Fees',
        reportCoOwnershipRate: 'Co-Ownership Rate',
        reportBuyHousingTax: 'Buy Housing Tax',
        reportPropertyTax: 'Property Tax',
        reportProprietaryTax: 'Proprietary Tax',
        reportProprietaryTaxRate: 'Proprietary Tax Rate',
        reportfileFees: 'File Fees',
      },
      20,
      10,
      300000,
      24000,
      0.02,
      9000,
      10000,
      344000,
      1500,
      500,
      1000,
      1000,
      0,
      0,
      false,
      0.02
    );
    expect(mockDoc.autoTable).toHaveBeenCalled();
    expect(mockDoc.autoTable.mock.calls[0][0].body).toContainEqual(['Co-Ownership Rate', '2.00 %']);
  });

  test('addLoanTable adds a loan table to the PDF', () => {
    addLoanTable(
      mockDoc,
      {
        reportLoan: 'Loan',
        contribution: 'Contribution',
        reportBorrowedAmount: 'Borrowed Amount',
        reportInterestRate: 'Interest Rate',
        reportInsuranceRate: 'Insurance Rate',
        reportAPR: 'APR',
        reportDeferralMonths: 'Repayment deferral (months)',
        reportMonthlyPayment: 'Monthly Payment',
        reportTotalInterests: 'Total Interests',
        reportTotalInsurance: 'Total Insurance',
        reportLoanTotalCost: 'Loan Total Cost',
      },
      20,
      10,
      60000,
      274000,
      0.035,
      0.003,
      0.038,
      0,
      1160.46,
      1160.46 * 240 - 274000,
      274000 * 0.003 * 20,
      1160.46 * 240
    );
    expect(mockDoc.autoTable).toHaveBeenCalled();
  });

  test('addRentingTable adds a renting table to the PDF', () => {
    addRentingTable(
      mockDoc,
      {
        reportRenting: 'Renting',
        reportFictitiousMonthlyRent: 'Fictitious Monthly Rent',
        reportFictitiousRentEvolutionRate: 'Fictitious Rent Evolution Rate',
        reportRentingHousingTax: 'Renting Housing Tax',
        reportMonthlyAgregatedIncome: 'Monthly Aggregated Income',
      },
      20,
      10,
      1000,
      0.01,
      300,
      4000 / 12
    );
    expect(mockDoc.autoTable).toHaveBeenCalled();
  });

  test('addChoicesTable adds the simulation choices to the PDF', () => {
    addChoicesTable(
      mockDoc,
      {
        reportChoices: 'Simulation choices',
        reportValue: 'Value',
        choiceResaleLabel: 'Resale of the property at the end',
        choiceResaleYesDesc: 'Yes',
        choiceResaleNoDesc: 'No',
        choiceIncomesLabel: 'Additional incomes during purchase',
        choiceNoIncomes: 'None',
        choiceDeferralLabel: 'Total repayment deferral',
        choiceIncomesDetailPrefix: 'including',
        choiceIncomeDeferralAfter: 'after',
        month: 'month',
        months: 'months',
      },
      20,
      10,
      true,   // noResale
      4000,   // monthly incomes
      24,     // loan deferral months
      [
        { annualIncome: 12000, deferralMonths: 6 },
        { annualIncome: 24000, deferralMonths: 12 },
        { annualIncome: 12000, deferralMonths: 0 }
      ]
    );
    expect(mockDoc.autoTable).toHaveBeenCalled();
    const body = mockDoc.autoTable.mock.calls[0][0].body;
    expect(body).toHaveLength(3);
    expect(body[0]).toEqual(['Resale of the property at the end', 'No']);
    expect(body[1]).toEqual([
      'Additional incomes during purchase',
      '4000.00 €/month\nincluding 1000.00 € after 6 months, 2000.00 € after 12 months.'
    ]);
    expect(body[2]).toEqual(['Total repayment deferral', '24 months']);
  });

  test('addChoicesTable shows only the start date for one deferred income', () => {
    addChoicesTable(
      mockDoc,
      {
        reportChoices: 'Simulation choices',
        reportValue: 'Value',
        choiceResaleLabel: 'Resale of the property at the end',
        choiceResaleYesDesc: 'Yes',
        choiceResaleNoDesc: 'No',
        choiceIncomesLabel: 'Additional incomes during purchase',
        choiceNoIncomes: 'None',
        choiceDeferralLabel: 'Total repayment deferral',
        choiceIncomesDetailPrefix: 'including',
        choiceIncomeDeferralAfter: 'after',
        choiceIncomeDeferralFrom: 'from',
        month: 'month',
        months: 'months',
      },
      20,
      10,
      false,
      1000,
      0,
      [{ annualIncome: 12000, deferralMonths: 6 }]
    );

    const body = mockDoc.autoTable.mock.calls[0][0].body;
    const incomeRow = body.find(row => row[0] === 'Additional incomes during purchase');
    expect(incomeRow).toEqual([
      'Additional incomes during purchase',
      '1000.00 €/month\nfrom 6 months'
    ]);
    expect(incomeRow[1]).not.toContain('including');
  });

  test('addRepaymentYear adds the repayment year to the PDF', () => {
    addRepaymentYear(mockDoc, { reportRepaymentYear: 'Repayment Year' }, 20, 10, 10);
    expect(mockDoc.text).toHaveBeenCalled();
  });

  test('addMonthlyBreakdownTable adds a monthly breakdown table to the PDF', () => {
    jest.spyOn(require('../js/form-handler.js'), 'calculateMonthlyPayment').mockReturnValue(1160.46);
    addMonthlyBreakdownTable(mockDoc, {}, 20, 10, 274000, 0.035, 0.003, 20);
    expect(mockDoc.autoTable).toHaveBeenCalled();
  });

  test('addYearlyTotalsTable adds a yearly totals table to the PDF', () => {
    jest.spyOn(require('../js/form-handler.js'), 'calculateMonthlyPayment').mockReturnValue(1160.46);
    addYearlyTotalsTable(mockDoc, {}, 20, 10, 274000, 0.035, 0.003, 20);
    expect(mockDoc.autoTable).toHaveBeenCalled();
  });

  test('addChartToPDF adds a chart image to the PDF', () => {
    // const canvas = document.createElement('canvas');
    const canvas = document.getElementById('myChart');
    canvas.width = 800;
    canvas.height = 600;
    // Mock the toDataURL method
    canvas.toDataURL = jest.fn().mockReturnValue('data:image/png;base64,test');
    document.getElementById('myChart').replaceWith(canvas);
    addChartToPDF(mockDoc, 20, 160, 10);
    expect(mockDoc.addImage).toHaveBeenCalled();
  });

  test('addPDFHeader adds a header to the PDF', () => {
    addPDFHeader(mockDoc, { reportTitle: 'Report Title' }, 20);
    expect(mockDoc.text).toHaveBeenCalled();
  });
});
