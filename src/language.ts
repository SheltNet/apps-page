import {byId, isTelegram, telegramUser} from "./utils.ts";
import {state} from "./app.ts";
import type {MdDialog} from "@material/web/all";

let onLocaleChanged: () => void;

export function addOnLocaleChangedListener(listener: () => void) {
    onLocaleChanged = listener;
}

export function setupLanguage() {
    setupLanguageButton();
    setupLanguageDialog();
}

function setupLanguageButton() {
    const btn = byId('langBtn');
    if (!btn) return;

    if (isTelegram() && telegramUser?.language_code) {
        btn.remove();
        return;
    }
}

function setupLanguageDialog() {
    const dlg = byId('languageDialog') as MdDialog;
    if (!dlg) return;

    const form = byId('languageForm');
    if (!form) return;

    const radios = form.querySelectorAll('md-radio');
    if (!radios || !radios.length) return;

    const localLanguage = localStorage.getItem('language') || state.locale;

    radios.forEach(radio => {
        radio.checked = radio.value === localLanguage;

        radio.addEventListener('change', () => {
            localStorage.setItem('language', radio.value);
            void setLocale(radio.value);
        });
    });
}

export async function hookContentLoader(): Promise<void> {
    await getAndApplyDefaultLocale();
}

export async function getAndApplyDefaultLocale() {
    const initialLocale = (isTelegram() ? telegramUser?.language_code : null) ||
        supportedOrDefault(browserLocales(true));
    await setLocale(initialLocale);
    setupLanguage();
}

function isSupported(locale: string) {
    return state.supportedLocales.includes(locale);
}

function supportedOrDefault(locales: string[]) {
    const saved = localStorage.getItem('language');
    if (saved && isSupported(saved)) return saved;

    return locales.find(isSupported) || state.defaultLocale;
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
    onLocaleChanged?.();
}

async function fetchTranslationsFor(newLocale: string): Promise<Record<string, string>> {
    try {
        const response = await fetch(`/lang/${newLocale}.json`);
        if (response.ok) return await response.json();
    } catch {
        // fall through to default locale
    }

    if (newLocale !== state.defaultLocale) {
        try {
            const fallback = await fetch(`/lang/${state.defaultLocale}.json`);
            if (fallback.ok) return await fallback.json();
        } catch {
            // ignore and return empty map
        }
    }

    return {};
}

function translatePage() {
    document
        .querySelectorAll("[data-i18n-key]")
        .forEach(translateElement);
}

function translateElement(element: any) {
    const key = element.getAttribute("data-i18n-key") || state.defaultLocale;
    const fallback = element.textContent || key;
    element.innerText = state.translations[key] ?? fallback;
}
