export const QR_DRAG_THRESHOLD = 100;

const MAX_DRAG_DISTANCE = 120;
const DRAG_START_THRESHOLD = 6;
const INTERACTIVE_ELEMENTS = 'a, button, input, select, textarea, label, #home-logo';

/** Open after 100px, or one third of the header on narrower screens. */
export function getQrDragThreshold(header) {
    const width = header.getBoundingClientRect().width;
    return Math.min(QR_DRAG_THRESHOLD, width > 0 ? width / 3 : QR_DRAG_THRESHOLD);
}

/**
 * Adds the drag-to-open QR code interaction to the header.
 * The handle also works as a regular button for keyboard users.
 */
export function createQrCodeController(header, overlay, handle) {
    if (!header || !overlay || !handle) {
        return null;
    }

    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let dragDistance = 0;
    let dragMoved = false;
    let isOpen = false;
    let previousBodyOverflow = '';
    let ignoreOverlayClick = false;

    function resetDrag() {
        pointerId = null;
        dragging = false;
        dragDistance = 0;
        header.classList.remove('is-dragging');
        header.style.transform = '';
    }

    function openQrCode() {
        if (isOpen) {
            return;
        }

        resetDrag();
        isOpen = true;
        previousBodyOverflow = document.body.style.overflow;
        overlay.hidden = false;
        overlay.classList.add('active');
        overlay.setAttribute('aria-hidden', 'false');
        handle.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        overlay.focus({ preventScroll: true });
    }

    function closeQrCode() {
        if (!isOpen) {
            return;
        }

        isOpen = false;
        dragMoved = false;
        overlay.classList.remove('active');
        overlay.hidden = true;
        handle.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = previousBodyOverflow;
        handle.focus({ preventScroll: true });
        overlay.setAttribute('aria-hidden', 'true');
    }

    function onPointerDown(event) {
        dragMoved = false;
        resetDrag();

        if (event.button !== 0 || event.isPrimary === false || isOpen) {
            return;
        }

        const interactiveElement = event.target.closest(INTERACTIVE_ELEMENTS);
        if (interactiveElement && interactiveElement !== handle) {
            return;
        }

        pointerId = event.pointerId ?? 1;
        startX = event.clientX;
        startY = event.clientY;
    }

    function onPointerMove(event) {
        const currentPointerId = event.pointerId ?? 1;
        if (pointerId === null || currentPointerId !== pointerId) {
            return;
        }

        const deltaX = event.clientX - startX;
        const deltaY = event.clientY - startY;

        if (!dragging) {
            if (Math.abs(deltaX) <= DRAG_START_THRESHOLD || Math.abs(deltaX) <= Math.abs(deltaY)) {
                return;
            }

            dragging = true;
            dragMoved = true;
            header.classList.add('is-dragging');
            if (typeof header.setPointerCapture === 'function') {
                header.setPointerCapture(currentPointerId);
            }
        }

        event.preventDefault();
        dragDistance = Math.abs(deltaX);
        const offset = Math.max(-MAX_DRAG_DISTANCE, Math.min(MAX_DRAG_DISTANCE, deltaX));
        header.style.transform = `translateX(${offset}px)`;
    }

    function onPointerUp(event) {
        const currentPointerId = event.pointerId ?? 1;
        if (pointerId === null || currentPointerId !== pointerId) {
            return;
        }

        const shouldOpen = dragging && dragDistance >= getQrDragThreshold(header);
        if (shouldOpen) {
            // A drag can produce a click after pointerup. Do not let that click
            // immediately close the overlay that the drag just opened.
            ignoreOverlayClick = true;
            openQrCode();
            setTimeout(() => {
                ignoreOverlayClick = false;
            }, 0);
        } else {
            resetDrag();
        }
    }

    function onPointerCancel(event) {
        const currentPointerId = event.pointerId ?? 1;
        if (pointerId === null || currentPointerId !== pointerId) {
            return;
        }

        dragMoved = false;
        resetDrag();
    }

    function suppressDragClick(event) {
        if (!dragMoved) {
            return;
        }

        dragMoved = false;
        event.preventDefault();
        event.stopPropagation();
    }

    function onOverlayClick() {
        if (ignoreOverlayClick) {
            ignoreOverlayClick = false;
            return;
        }

        closeQrCode();
    }

    function onDocumentKeyDown(event) {
        if (!isOpen) {
            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            closeQrCode();
        } else if (event.key === 'Tab') {
            // The dialog intentionally has no other interactive controls.
            event.preventDefault();
            overlay.focus({ preventScroll: true });
        }
    }

    header.addEventListener('pointerdown', onPointerDown);
    header.addEventListener('pointermove', onPointerMove);
    header.addEventListener('pointerup', onPointerUp);
    header.addEventListener('pointercancel', onPointerCancel);
    header.addEventListener('click', suppressDragClick, true);
    handle.addEventListener('click', openQrCode);
    overlay.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onDocumentKeyDown);

    return { open: openQrCode, close: closeQrCode };
}

export function initializeQrCode() {
    return createQrCodeController(
        document.querySelector('.sticky-header'),
        document.getElementById('qr-code-overlay'),
        document.getElementById('qr-code-handle')
    );
}

// Module scripts are deferred, so the header and overlay already exist here.
initializeQrCode();
