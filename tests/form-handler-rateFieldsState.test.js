/**
 * @jest-environment jsdom
 */
import { updateRateFieldsState } from '../js/form-handler.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('updateRateFieldsState: rate inputs active only when their base value is not 0', () => {
    beforeEach(() => {
        const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
        document.body.innerHTML = html;
    });

    const groupOf = (id) => document.getElementById(id).closest('.form-group');

    test('default values: propertyTax=1000, fictitiousRent=1000, rentingHousingTax=0', () => {
        updateRateFieldsState();
        expect(document.getElementById('propertyTaxRate').disabled).toBe(false); // propertyTax = 1000
        expect(document.getElementById('fictitiousRentRate').disabled).toBe(false); // fictitiousRent = 1000
        expect(document.getElementById('rentingPropertyTaxRate').disabled).toBe(true); // rentingHousingTax = 0
        // the form-group is greyed AND hidden when the base value is 0
        expect(groupOf('propertyTaxRate').classList.contains('disabled')).toBe(false);
        expect(groupOf('propertyTaxRate').classList.contains('hidden')).toBe(false);
        expect(groupOf('fictitiousRentRate').classList.contains('hidden')).toBe(false);
        expect(groupOf('rentingPropertyTaxRate').classList.contains('disabled')).toBe(true);
        expect(groupOf('rentingPropertyTaxRate').classList.contains('hidden')).toBe(true);
    });

    test('propertyTaxRate is disabled and hidden when propertyTax is 0, shown otherwise', () => {
        document.getElementById('propertyTax').value = '0';
        updateRateFieldsState();
        expect(document.getElementById('propertyTaxRate').disabled).toBe(true);
        expect(groupOf('propertyTaxRate').classList.contains('disabled')).toBe(true);
        expect(groupOf('propertyTaxRate').classList.contains('hidden')).toBe(true);
        document.getElementById('propertyTax').value = '1500';
        updateRateFieldsState();
        expect(document.getElementById('propertyTaxRate').disabled).toBe(false);
        expect(groupOf('propertyTaxRate').classList.contains('disabled')).toBe(false);
        expect(groupOf('propertyTaxRate').classList.contains('hidden')).toBe(false);
    });

    test('coOwnershipRate is hidden when coOwnership is 0 and shown otherwise', () => {
        document.getElementById('coOwnership').value = '0';
        updateRateFieldsState();
        expect(document.getElementById('coOwnershipRate').disabled).toBe(true);
        expect(groupOf('coOwnershipRate').classList.contains('disabled')).toBe(true);
        expect(groupOf('coOwnershipRate').classList.contains('hidden')).toBe(true);

        document.getElementById('coOwnership').value = '1200';
        updateRateFieldsState();
        expect(document.getElementById('coOwnershipRate').disabled).toBe(false);
        expect(groupOf('coOwnershipRate').classList.contains('disabled')).toBe(false);
        expect(groupOf('coOwnershipRate').classList.contains('hidden')).toBe(false);

        // The requirement is non-zero, not strictly positive.
        document.getElementById('coOwnership').value = '-1200';
        updateRateFieldsState();
        expect(document.getElementById('coOwnershipRate').disabled).toBe(false);
        expect(groupOf('coOwnershipRate').classList.contains('hidden')).toBe(false);
    });

    test('fictitiousRentRate is hidden when fictitiousRent is 0', () => {
        document.getElementById('fictitiousRent').value = '0';
        updateRateFieldsState();
        expect(document.getElementById('fictitiousRentRate').disabled).toBe(true);
        expect(groupOf('fictitiousRentRate').classList.contains('hidden')).toBe(true);
        document.getElementById('fictitiousRent').value = '800';
        updateRateFieldsState();
        expect(document.getElementById('fictitiousRentRate').disabled).toBe(false);
        expect(groupOf('fictitiousRentRate').classList.contains('hidden')).toBe(false);
    });

    test('rentingPropertyTaxRate follows rentingHousingTax', () => {
        document.getElementById('rentingHousingTax').value = '300';
        updateRateFieldsState();
        expect(document.getElementById('rentingPropertyTaxRate').disabled).toBe(false);
        expect(groupOf('rentingPropertyTaxRate').classList.contains('hidden')).toBe(false);
        document.getElementById('rentingHousingTax').value = '0';
        updateRateFieldsState();
        expect(document.getElementById('rentingPropertyTaxRate').disabled).toBe(true);
        expect(groupOf('rentingPropertyTaxRate').classList.contains('hidden')).toBe(true);
    });

    test('empty or invalid base values hide the rate', () => {
        document.getElementById('propertyTax').value = '';
        updateRateFieldsState();
        expect(document.getElementById('propertyTaxRate').disabled).toBe(true);
        expect(groupOf('propertyTaxRate').classList.contains('hidden')).toBe(true);
    });

    describe('incomes section: share & deferral hidden until the row income is not 0', () => {
        test('default: income-0 is empty, so share-0 and deferral-0 are hidden and disabled', () => {
            updateRateFieldsState();
            expect(document.getElementById('income-share-0').disabled).toBe(true);
            expect(document.getElementById('income-share-0').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('deferral-0').disabled).toBe(true);
            expect(document.getElementById('deferral-0').classList.contains('hidden')).toBe(true);
            // the income amount itself stays visible
            expect(document.getElementById('income-0').disabled).toBe(false);
            expect(document.getElementById('income-0').classList.contains('hidden')).toBe(false);
        });

        test('share & deferral appear once the income amount is not 0', () => {
            document.getElementById('income-0').value = '1000';
            updateRateFieldsState();
            expect(document.getElementById('income-share-0').disabled).toBe(false);
            expect(document.getElementById('income-share-0').classList.contains('hidden')).toBe(false);
            expect(document.getElementById('deferral-0').disabled).toBe(false);
            expect(document.getElementById('deferral-0').classList.contains('hidden')).toBe(false);
            // back to 0 -> hidden again
            document.getElementById('income-0').value = '0';
            updateRateFieldsState();
            expect(document.getElementById('income-share-0').classList.contains('hidden')).toBe(true);
            expect(document.getElementById('deferral-0').classList.contains('hidden')).toBe(true);
        });

        test('each income row is evaluated independently', () => {
            const container = document.getElementById('incomes-container');
            container.insertAdjacentHTML('beforeend', `
                <div class="income-container">
                    <div class="income-inputs">
                        <input type="number" name="income-1" value="500" />
                        <input type="number" name="income-share-1" value="50" />
                        <input type="number" name="deferral-1" value="6" />
                    </div>
                </div>
            `);
            updateRateFieldsState();
            // row 0: income empty -> hidden; row 1: income 500 -> visible
            expect(document.querySelector('input[name="income-share-0"]').classList.contains('hidden')).toBe(true);
            expect(document.querySelector('input[name="deferral-0"]').classList.contains('hidden')).toBe(true);
            expect(document.querySelector('input[name="income-share-1"]').classList.contains('hidden')).toBe(false);
            expect(document.querySelector('input[name="deferral-1"]').classList.contains('hidden')).toBe(false);
        });
    });
});
