/**
 * @jest-environment jsdom
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
    createQrCodeController,
    getQrDragThreshold,
    initializeQrCode,
    QR_DRAG_THRESHOLD
} from '../js/qr-code.js';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const expectedUrl = 'https://odysseu.github.io/HabitatCalc/';

function pointerEvent(type, options = {}) {
    const { pointerId, isPrimary, ...mouseOptions } = options;
    const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: 100,
        clientY: 100,
        ...mouseOptions
    });

    if (pointerId !== undefined) {
        Object.defineProperty(event, 'pointerId', { value: pointerId });
    }
    if (isPrimary !== undefined) {
        Object.defineProperty(event, 'isPrimary', { value: isPrimary });
    }
    return event;
}

function dispatchPointer(target, type, options = {}) {
    const event = pointerEvent(type, options);
    target.dispatchEvent(event);
    return event;
}

describe('QR code header interaction', () => {
    let header;
    let overlay;
    let handle;
    let controller;

    beforeAll(() => {
        document.body.innerHTML = html;
        header = document.querySelector('.sticky-header');
        overlay = document.getElementById('qr-code-overlay');
        handle = document.getElementById('qr-code-handle');
        controller = initializeQrCode();
    });

    beforeEach(() => {
        jest.useFakeTimers();
        controller.close();
        delete header.setPointerCapture;
        dispatchPointer(header, 'pointerdown');
        dispatchPointer(header, 'pointerup');
        jest.runOnlyPendingTimers();
        overlay.hidden = true;
        overlay.classList.remove('active');
        overlay.setAttribute('aria-hidden', 'true');
        handle.setAttribute('aria-expanded', 'false');
        header.classList.remove('is-dragging');
        header.style.transform = '';
        document.body.style.overflow = '';
    });

    afterEach(() => {
        controller.close();
        jest.runOnlyPendingTimers();
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    test('contains a hidden dialog with the local QR code and exact URL', () => {
        expect(overlay.hidden).toBe(true);
        expect(overlay.getAttribute('aria-hidden')).toBe('true');
        expect(overlay.getAttribute('role')).toBe('dialog');
        expect(handle.getAttribute('aria-expanded')).toBe('false');
        expect(document.getElementById('qr-code-image').getAttribute('src'))
            .toBe('logos/habitatcalc-qrcode.svg');
        expect(document.querySelector('.qr-code-url').textContent).toBe(expectedUrl);
        expect(document.querySelector('script[src="js/qr-code.js"]')).not.toBeNull();
    });

    test('does not initialize without all required elements', () => {
        expect(createQrCodeController(null, overlay, handle)).toBeNull();
        expect(createQrCodeController(header, null, handle)).toBeNull();
        expect(createQrCodeController(header, overlay, null)).toBeNull();
    });

    test('opens from the handle and preserves the previous body overflow', () => {
        document.body.style.overflow = 'auto';
        handle.click();

        expect(overlay.hidden).toBe(false);
        expect(overlay.classList.contains('active')).toBe(true);
        expect(overlay.getAttribute('aria-hidden')).toBe('false');
        expect(handle.getAttribute('aria-expanded')).toBe('true');
        expect(document.body.style.overflow).toBe('hidden');
        expect(document.activeElement).toBe(overlay);

        controller.open();
        controller.close();
        expect(document.body.style.overflow).toBe('auto');
        expect(document.activeElement).toBe(handle);
    });

    test('closes when any part of the overlay is clicked', () => {
        handle.click();
        document.querySelector('.qr-code-content').dispatchEvent(
            new MouseEvent('click', { bubbles: true })
        );

        expect(overlay.hidden).toBe(true);
        expect(overlay.classList.contains('active')).toBe(false);
        expect(overlay.getAttribute('aria-hidden')).toBe('true');
        expect(handle.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(handle);
    });

    test('supports Escape and keeps focus inside the open dialog', () => {
        const closedEscape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.dispatchEvent(closedEscape);
        expect(closedEscape.defaultPrevented).toBe(false);

        handle.click();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
        document.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(overlay);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
        expect(overlay.hidden).toBe(false);
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);
        expect(overlay.hidden).toBe(true);
    });

    test('uses 100px or one third of the header width, whichever is smaller', () => {
        const width = jest.spyOn(header, 'getBoundingClientRect').mockReturnValue({ width: 0 });
        expect(getQrDragThreshold(header)).toBe(100);
        width.mockReturnValue({ width: 240 });
        expect(getQrDragThreshold(header)).toBe(80);
        width.mockReturnValue({ width: 900 });
        expect(getQrDragThreshold(header)).toBe(100);
    });

    test('moves the header during a short drag, then springs back without opening', () => {
        dispatchPointer(header, 'pointerdown');
        const move = dispatchPointer(header, 'pointermove', { clientX: 140 });

        expect(move.defaultPrevented).toBe(true);
        expect(header.classList.contains('is-dragging')).toBe(true);
        expect(header.style.transform).toBe('translateX(40px)');

        dispatchPointer(header, 'pointerup', { clientX: 140 });
        expect(overlay.hidden).toBe(true);
        expect(header.classList.contains('is-dragging')).toBe(false);
        expect(header.style.transform).toBe('');

        const clickAfterDrag = new MouseEvent('click', { bubbles: true, cancelable: true });
        header.dispatchEvent(clickAfterDrag);
        expect(clickAfterDrag.defaultPrevented).toBe(true);
        handle.click();
        expect(overlay.hidden).toBe(false);
    });

    test('opens after a sufficient right drag from the handle and caps the visual movement', () => {
        header.setPointerCapture = jest.fn();
        const pointerOptions = { pointerId: 7 };
        dispatchPointer(handle, 'pointerdown', pointerOptions);
        dispatchPointer(header, 'pointermove', {
            ...pointerOptions,
            clientX: 100 + QR_DRAG_THRESHOLD + 50
        });

        expect(header.setPointerCapture).toHaveBeenCalledWith(7);
        expect(header.style.transform).toBe('translateX(120px)');
        dispatchPointer(header, 'pointerup', {
            ...pointerOptions,
            clientX: 100 + QR_DRAG_THRESHOLD + 50
        });

        expect(overlay.hidden).toBe(false);
        expect(header.style.transform).toBe('');

        overlay.click();
        expect(overlay.hidden).toBe(false);
        jest.runOnlyPendingTimers();
        overlay.click();
        expect(overlay.hidden).toBe(true);
    });

    test('opens at exactly 100px when dragging left', () => {
        dispatchPointer(header, 'pointerdown');
        dispatchPointer(header, 'pointermove', { clientX: 0 });
        expect(header.style.transform).toBe('translateX(-100px)');
        dispatchPointer(header, 'pointerup', { clientX: 0 });
        expect(overlay.hidden).toBe(false);
    });

    test('opens at exactly one third of a narrow header', () => {
        jest.spyOn(header, 'getBoundingClientRect').mockReturnValue({ width: 240 });
        dispatchPointer(header, 'pointerdown');
        dispatchPointer(header, 'pointermove', { clientX: 180 });
        dispatchPointer(header, 'pointerup', { clientX: 180 });
        expect(overlay.hidden).toBe(false);
    });

    test('ignores vertical, tiny, and mismatched pointer movements', () => {
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        dispatchPointer(header, 'pointerdown', { pointerId: 1 });
        dispatchPointer(header, 'pointermove', { pointerId: 2, clientX: 200 });
        dispatchPointer(header, 'pointerup', { pointerId: 2, clientX: 200 });
        dispatchPointer(header, 'pointermove', { pointerId: 1, clientX: 120, clientY: 200 });
        dispatchPointer(header, 'pointermove', { pointerId: 1, clientY: 80 });
        dispatchPointer(header, 'pointermove', { pointerId: 1, clientX: 106 });

        expect(header.classList.contains('is-dragging')).toBe(false);
        expect(header.style.transform).toBe('');
        dispatchPointer(header, 'pointerup', { pointerId: 1, clientX: 106 });
        expect(overlay.hidden).toBe(true);
    });

    test('supports reversing direction without opening below the threshold', () => {
        dispatchPointer(header, 'pointerdown');
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        dispatchPointer(header, 'pointermove', { clientX: 120 });
        expect(header.style.transform).toBe('translateX(20px)');
        dispatchPointer(header, 'pointermove', { clientX: 80 });
        expect(header.style.transform).toBe('translateX(-20px)');
        dispatchPointer(header, 'pointerup', { clientX: 80 });
        expect(overlay.hidden).toBe(true);
    });

    test('cancels a drag cleanly', () => {
        dispatchPointer(header, 'pointerdown', { pointerId: 3 });
        dispatchPointer(header, 'pointermove', { pointerId: 3, clientX: 200 });
        dispatchPointer(header, 'pointercancel', { pointerId: 4 });
        expect(header.classList.contains('is-dragging')).toBe(true);
        dispatchPointer(header, 'pointercancel', { pointerId: 3 });

        expect(header.classList.contains('is-dragging')).toBe(false);
        expect(header.style.transform).toBe('');
        expect(overlay.hidden).toBe(true);
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        header.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(false);
    });

    test('leaves header controls and non-primary pointers alone', () => {
        const homeLogo = document.getElementById('home-logo');
        dispatchPointer(homeLogo, 'pointerdown');
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        dispatchPointer(header, 'pointerup', { clientX: 200 });
        expect(overlay.hidden).toBe(true);

        dispatchPointer(header, 'pointerdown', { button: 2 });
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        dispatchPointer(header, 'pointerdown', { isPrimary: false });
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        expect(header.classList.contains('is-dragging')).toBe(false);

        handle.click();
        dispatchPointer(header, 'pointerdown');
        dispatchPointer(header, 'pointermove', { clientX: 200 });
        expect(header.classList.contains('is-dragging')).toBe(false);
        expect(overlay.hidden).toBe(false);
    });

    test('does nothing when closing an already closed dialog', () => {
        document.body.style.overflow = 'scroll';
        expect(() => controller.close()).not.toThrow();
        expect(document.body.style.overflow).toBe('scroll');
        expect(overlay.hidden).toBe(true);
    });
});
