/**
 * Controls the optional help icons and tooltips displayed on form fields.
 * Help is disabled by default to keep the initial form compact.
 */
let formHelpEnabled = false;

export function isFormHelpEnabled() {
    return formHelpEnabled;
}

export function applyFormHelpVisibility() {
    document.body.classList.toggle('form-help-enabled', formHelpEnabled);
}

export function setFormHelpEnabled(enabled) {
    formHelpEnabled = Boolean(enabled);
    applyFormHelpVisibility();
}
