import {byId, isTelegram} from "./utils.ts";
import {defaultLocale, renderApps, state, supportedLocales} from "./app.ts";

export function setupLanguage() {
    setupLanguageButton();
    setupLanguageDialog();
    hookContentLoader();
}

function setupLanguageButton() {
    const btn = byId('languageButton');
    if (!btn) return;

    if (isTelegram()) {
        btn.remove();
        return;
    }
}

function setupLanguageDialog() {
    const dlg = byId('languageDialog') as (HTMLElement & { open: boolean }) | null;
    if (!dlg) return;

    const form = byId('languageForm');
    if (!form) return;

    const radios = form.querySelectorAll('md-radio');
    if (!radios || !radios.length) return;

    radios.forEach(radio => {
        radio.addEventListener('change', () => {
            void setLocale(radio.value);
        });
    });
}

function hookContentLoader() {
    document.addEventListener('DOMContentLoaded', () => {
        const initialLocale =
            supportedOrDefault(browserLocales(true));
        void setLocale(initialLocale);
    });
}

function isSupported(locale: string) {
    return supportedLocales.indexOf(locale) > -1;
}

function supportedOrDefault(locales: string[]) {
    return locales.find(isSupported) || defaultLocale;
}

function browserLocales(languageCodeOnly: boolean = false) {
    return navigator.languages.map((locale) =>
        languageCodeOnly ? locale.split("-")[0] : locale,
    );
}

async function setLocale(newLocale: string) {
    // if (state.locale === newLocale) return;

    const newTranslations = await fetchTranslationsFor(newLocale);
    state.locale = newLocale;
    state.translations = newTranslations;
    translatePage();
    renderApps();
}

async function fetchTranslationsFor(newLocale: string): Promise<any> {
    const response = await fetch(`/lang/${newLocale}.json`);
    return await response.json();
}

function translatePage() {
    document
        .querySelectorAll("[data-i18n-key]")
        .forEach(translateElement);
}

function translateElement(element: any) {
    const key = element.getAttribute("data-i18n-key") || defaultLocale;
    element.innerText = state.translations[key];
}