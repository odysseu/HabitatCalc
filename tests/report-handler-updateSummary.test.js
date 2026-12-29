// Test file for updateSummary function
import { updateSummary } from '../js/report-handler.js';

// Mock DOM elements
document.body.innerHTML = `
  <div id="repaymentYearDisplay"></div>
  <div id="cumulativePurchaseDisplay"></div>
  <div id="yearlyAverageDisplay"></div>
  <div id="monthlyAverageDisplay"></div>
  <p id="summary-resale-repayment" hidden></p>
`;

describe('updateSummary', () => {
  test('updates the summary section with repayment year and cumulative purchase losses', () => {
    const repaymentYear = 5;
    const cumulativePurchase = 150000;

    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('repaymentYearDisplay').textContent).toBe('5');
    expect(document.getElementById('cumulativePurchaseDisplay').innerHTML).toBe('<strong>150000&nbsp;€</strong>');
  });

  test('handles zero values correctly', () => {
    const repaymentYear = 0;
    const cumulativePurchase = 0;

    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('repaymentYearDisplay').textContent).toBe('0');
    expect(document.getElementById('cumulativePurchaseDisplay').innerHTML).toBe('<strong>0&nbsp;€</strong>');
  });

  test('updates the summary section with the repayment year and cumulative purchase losses', () => {
    const repaymentYear = 10;
    const cumulativePurchase = 150000;
    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('repaymentYearDisplay').textContent).toBe('10');
    expect(document.getElementById('cumulativePurchaseDisplay').innerHTML).toBe('<strong>150000&nbsp;€</strong>');
  });

  test('handles zero values for cumulative purchase', () => {
    const repaymentYear = 5;
    const cumulativePurchase = 0;
    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('repaymentYearDisplay').textContent).toBe('5');
    expect(document.getElementById('cumulativePurchaseDisplay').innerHTML).toBe('<strong>0&nbsp;€</strong>');
  });
  test('calculates yearly average expense correctly', () => {
    const repaymentYear = 10;
    const cumulativePurchase = 150000;
    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('yearlyAverageDisplay').innerHTML).toContain('<strong>15000&nbsp;€</strong>');
  });

  test('calculates monthly average expense correctly', () => {
    const repaymentYear = 10;
    const cumulativePurchase = 120000;
    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('monthlyAverageDisplay').innerHTML).toContain('<strong>1000&nbsp;€</strong>');
  });

  test('handles zero repayment year gracefully', () => {
    const repaymentYear = 0;
    const cumulativePurchase = 50000;
    updateSummary(repaymentYear, cumulativePurchase);

    expect(document.getElementById('yearlyAverageDisplay').innerHTML).toContain('<strong>0&nbsp;€</strong>');
    expect(document.getElementById('monthlyAverageDisplay').innerHTML).toContain('<strong>0&nbsp;€</strong>');
  });

  test('adapts the discourse when the cumulative purchase cost at the pivot is negative (gain)', () => {
    const part2 = document.createElement('span');
    part2.id = 'summary-part2';
    part2.textContent = 'ORIGINAL TEXT';
    document.body.appendChild(part2);

    // negative cumulative (e.g. large deferral: buying already more advantageous):
    // the summary text must switch to the "gain" wording
    updateSummary({ years: 10, months: 0, totalMonths: 120 }, -32360, { summaryPart2Gain: 'GAIN WORDING' });
    expect(document.getElementById('summary-part2').textContent).toBe('GAIN WORDING');
    expect(document.getElementById('cumulativePurchaseDisplay').innerHTML).toContain('-32360');

    // positive cumulative: the summary text is left untouched
    part2.textContent = 'ORIGINAL TEXT';
    updateSummary({ years: 17, months: 4, totalMonths: 208 }, 227084, { summaryPart2Gain: 'GAIN WORDING' });
    expect(document.getElementById('summary-part2').textContent).toBe('ORIGINAL TEXT');

    part2.remove();
  });

  test('shows the resale and loan repayment note only when that scenario applies', () => {
    const note = document.getElementById('summary-resale-repayment');
    const translations = {
      summaryResaleRepayment: 'At that point, the property is resold and the loan is repaid.'
    };

    updateSummary(5, 1000, translations, true);
    expect(note.hidden).toBe(false);
    expect(note.textContent).toBe(translations.summaryResaleRepayment);

    updateSummary(5, 1000, translations, false);
    expect(note.hidden).toBe(true);

    // Calls from older callers also hide a note left visible by a previous report.
    note.hidden = false;
    updateSummary(5, 1000, translations);
    expect(note.hidden).toBe(true);
  });
});
