/**
 * @jest-environment jsdom
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';

const mockTranslations = {
    fr: {
        helpTitle: 'Aide',
        helpShowFieldTexts: 'Afficher les textes d’aide des champs du formulaire',
        helpFormulasHeading: 'Formules utilisées'
    },
    en: {
        helpTitle: 'Help',
        helpShowFieldTexts: 'Show form field help texts',
        helpFormulasHeading: 'Formulas used'
    }
};

jest.mock('../js/handle-language.js', () => ({
    loadTranslations: jest.fn(language => Promise.resolve(mockTranslations[language] || mockTranslations.fr))
}));

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const helpHtml = readFileSync(resolve(__dirname, '../help-content.html'), 'utf8');

describe('Help modal form-help toggle', () => {
    let formHelp;

    beforeAll(async () => {
        document.body.innerHTML = html;
        global.fetch = jest.fn(() => Promise.resolve({
            text: () => Promise.resolve(helpHtml)
        }));
        global.MathJax = { typesetPromise: jest.fn(() => Promise.resolve()) };
        window.MathJax = global.MathJax;

        formHelp = require('../js/form-help.js');
        require('../js/help-modal.js');
        document.dispatchEvent(new Event('DOMContentLoaded'));
        await new Promise(resolve => setTimeout(resolve, 0));
    });

    beforeEach(() => {
        formHelp.setFormHelpEnabled(false);
        document.getElementById('form-help-toggle').checked = false;
    });

    afterAll(() => {
        formHelp.setFormHelpEnabled(false);
        document.body.innerHTML = '';
    });

    test('is unchecked by default and controls form-help visibility', () => {
        const toggle = document.getElementById('form-help-toggle');
        expect(toggle).not.toBeNull();
        expect(toggle.checked).toBe(false);
        expect(formHelp.isFormHelpEnabled()).toBe(false);

        toggle.checked = true;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));
        expect(formHelp.isFormHelpEnabled()).toBe(true);
        expect(document.body.classList.contains('form-help-enabled')).toBe(true);

        toggle.checked = false;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));
        expect(formHelp.isFormHelpEnabled()).toBe(false);
        expect(document.body.classList.contains('form-help-enabled')).toBe(false);
    });

    test('preserves the enabled state and translates the toggle label', async () => {
        const toggle = document.getElementById('form-help-toggle');
        toggle.checked = true;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));

        const languageSelect = document.getElementById('language-select');
        languageSelect.value = 'en';
        languageSelect.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(formHelp.isFormHelpEnabled()).toBe(true);
        expect(toggle.checked).toBe(true);
        expect(document.querySelector('[data-i18n="helpShowFieldTexts"]').textContent)
            .toBe(mockTranslations.en.helpShowFieldTexts);
    });
});
