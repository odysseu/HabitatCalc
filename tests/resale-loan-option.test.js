/**
 * @jest-environment jsdom
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { updateRateFieldsState } from '../js/form-handler.js';
import { addChoicesTable, getReportFormValues } from '../js/report-handler.js';

describe('Resale-only loan repayment option', () => {
    beforeEach(() => {
        const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
        document.body.innerHTML = html;
    });

    test('is enabled for a resale and disabled, hidden, and cleared when resale is disabled', () => {
        const noResale = document.getElementById('no-resale');
        const repayLoan = document.getElementById('repay-loan-on-resale');
        const group = repayLoan.closest('.form-group');

        updateRateFieldsState();
        expect(repayLoan.disabled).toBe(false);
        expect(group.classList.contains('hidden')).toBe(false);

        repayLoan.checked = true;
        noResale.checked = true;
        updateRateFieldsState();
        expect(repayLoan.disabled).toBe(true);
        expect(repayLoan.checked).toBe(false);
        expect(group.classList.contains('disabled')).toBe(true);
        expect(group.classList.contains('hidden')).toBe(true);

        noResale.checked = false;
        updateRateFieldsState();
        expect(repayLoan.disabled).toBe(false);
        expect(group.classList.contains('hidden')).toBe(false);
        expect(repayLoan.checked).toBe(false);
    });

    test('form values never enable repayment without a resale', () => {
        const noResale = document.getElementById('no-resale');
        const repayLoan = document.getElementById('repay-loan-on-resale');

        expect(getReportFormValues().repayLoanOnResale).toBe(false);
        repayLoan.checked = true;
        expect(getReportFormValues().repayLoanOnResale).toBe(true);

        // Even if a caller changes the checkbox without running the UI updater,
        // the calculation input must remain invalid for a no-resale scenario.
        noResale.checked = true;
        expect(getReportFormValues().repayLoanOnResale).toBe(false);
    });

    test('summary note is hidden initially and linked to its translation', () => {
        const note = document.getElementById('summary-resale-repayment');
        expect(note.hidden).toBe(true);
        expect(note.getAttribute('data-i18n')).toBe('summaryResaleRepayment');
        expect(note.textContent).toBe('À cette échéance, le bien est revendu et le prêt est remboursé.');
    });

    test('adds the repayment choice to the PDF choices table only for a resale', () => {
        const doc = {
            setFontSize: jest.fn(),
            autoTable: jest.fn(),
            lastAutoTable: { finalY: 50 }
        };
        const translations = {
            reportChoices: 'Simulation choices',
            reportValue: 'Value',
            choiceResaleLabel: 'Resale',
            choiceResaleYesDesc: 'Yes',
            choiceResaleNoDesc: 'No',
            choiceRepayLoanLabel: 'Loan repayment on resale',
            choiceRepayLoanYesDesc: 'Yes — balance paid',
            choiceRepayLoanNoDesc: 'No — balance not paid',
            choiceIncomesLabel: 'Incomes',
            choiceNoIncomes: 'None',
            choiceDeferralLabel: 'Deferral',
            months: 'months'
        };

        addChoicesTable(doc, translations, 20, 10, false, 0, 0, [], true);
        const resaleBody = doc.autoTable.mock.calls[0][0].body;
        expect(resaleBody).toHaveLength(4);
        expect(resaleBody[1]).toEqual(['Loan repayment on resale', 'Yes — balance paid']);

        doc.autoTable.mockClear();
        addChoicesTable(doc, translations, 20, 10, true, 0, 0, [], true);
        const noResaleBody = doc.autoTable.mock.calls[0][0].body;
        expect(noResaleBody).toHaveLength(3);
        expect(noResaleBody.some(row => row[0] === 'Loan repayment on resale')).toBe(false);
    });
});
