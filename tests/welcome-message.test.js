import { readFileSync } from 'fs';
import { resolve } from 'path';

const readProjectFile = (path) => readFileSync(resolve(__dirname, '..', path), 'utf8');

describe('Welcome message resale scope', () => {
    test('the HTML fallback explains the hypothetical resale horizon', () => {
        const html = readProjectFile('index.html');
        expect(html).toContain("rentable d'acheter un bien plutôt que de le louer");
        expect(html).toContain("les courbes montrent les dépenses cumulées pour chaque cas.");
    });

    test.each([
        ['fr', "rentable d'acheter un bien plutôt que de le louer", "dépenses cumulées pour chaque cas"],
        ['en', 'when it becomes profitable to buy a property rather than rent it', 'cumulative spendings in each scenario']
    ])('the %s translation explains the same limitation', (language, resaleText, housingText) => {
        const translations = JSON.parse(readProjectFile(`translations/${language}.json`));
        expect(translations.welcomeMessage).toContain(resaleText);
        expect(translations.welcomeMessage).toContain(housingText);
    });
});
