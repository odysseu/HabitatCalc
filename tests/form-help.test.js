/**
 * @jest-environment jsdom
 */
import { applyFormHelpVisibility, isFormHelpEnabled, setFormHelpEnabled } from '../js/form-help.js';
import { updateContent } from '../js/handle-language.js';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const helpHtml = readFileSync(resolve(__dirname, '../help-content.html'), 'utf8');
const css = readFileSync(resolve(__dirname, '../css/styles.css'), 'utf8');
const translations = {
    fr: JSON.parse(readFileSync(resolve(__dirname, '../translations/fr.json'), 'utf8')),
    en: JSON.parse(readFileSync(resolve(__dirname, '../translations/en.json'), 'utf8'))
};

describe('Optional form-field help', () => {
    beforeEach(() => {
        document.body.innerHTML = html;
        document.head.innerHTML = '';
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
        setFormHelpEnabled(false);
    });

    afterEach(() => {
        setFormHelpEnabled(false);
    });

    function addHelpIcon() {
        const icon = document.createElement('span');
        icon.className = 'help-icon';
        icon.textContent = '?';
        document.body.appendChild(icon);
        return icon;
    }

    test('is disabled by default and hides help icons', () => {
        const icon = addHelpIcon();
        applyFormHelpVisibility();

        expect(isFormHelpEnabled()).toBe(false);
        expect(document.body.classList.contains('form-help-enabled')).toBe(false);
        expect(getComputedStyle(icon).display).toBe('none');
    });

    test('can be enabled and disabled without recreating help icons', () => {
        const icon = addHelpIcon();

        setFormHelpEnabled(true);
        expect(isFormHelpEnabled()).toBe(true);
        expect(document.body.classList.contains('form-help-enabled')).toBe(true);
        expect(getComputedStyle(icon).display).toBe('inline-block');

        setFormHelpEnabled(false);
        expect(isFormHelpEnabled()).toBe(false);
        expect(document.body.classList.contains('form-help-enabled')).toBe(false);
        expect(getComputedStyle(icon).display).toBe('none');
    });

    test('keeps the toggle state when translations inject new help icons', async () => {
        await updateContent(translations.fr);
        const label = document.querySelector('label[for="price"]');
        expect(label.querySelector('.help-text').textContent).toBe(translations.fr.helpPrice);
        expect(getComputedStyle(label.querySelector('.help-icon')).display).toBe('none');

        setFormHelpEnabled(true);
        await updateContent(translations.en);
        expect(document.body.classList.contains('form-help-enabled')).toBe(true);
        expect(label.querySelector('.help-text').textContent).toBe(translations.en.helpPrice);
        expect(getComputedStyle(label.querySelector('.help-icon')).display).toBe('inline-block');
    });

    test('has every referenced translation and an unchecked help toggle by default', () => {
        const helpContent = document.createElement('div');
        helpContent.innerHTML = helpHtml;
        const toggle = helpContent.querySelector('#form-help-toggle');
        expect(toggle).not.toBeNull();
        expect(toggle.checked).toBe(false);
        expect(toggle.hasAttribute('checked')).toBe(false);

        for (const language of ['fr', 'en']) {
            const requiredKeys = new Set();
            for (const root of [document, helpContent]) {
                root.querySelectorAll('[data-i18n], [data-i18n-help], [data-i18n-placeholder]').forEach(element => {
                    for (const attribute of ['data-i18n', 'data-i18n-help', 'data-i18n-placeholder']) {
                        const key = element.getAttribute(attribute);
                        if (key) requiredKeys.add(key);
                    }
                });
            }
            const missingKeys = [...requiredKeys].filter(key => !translations[language][key]);
            expect(missingKeys).toEqual([]);
        }
    });
});
