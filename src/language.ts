import {byId, isTelegram, telegramUser} from "./utils.ts";
import {state} from "./app.ts";

const DIALOG_ANIMATION_MS = 110;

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
}

function setupLanguageDialog() {
    const dlg = byId('languageDialog') as HTMLDialogElement;
    if (!dlg) return;

    const form = byId('languageForm');
    if (!form) return;

    const radios = form.querySelectorAll<HTMLInputElement>('input[name="language"]');
    if (!radios || !radios.length) return;

    const localLanguage = localStorage.getItem('language') || 'system';

    radios.forEach(radio => {
        radio.checked = radio.value === localLanguage;

        radio.addEventListener('change', () => {
            localStorage.setItem('language', radio.value);
            void setLocale(resolveLocalePreference(radio.value)).then(() => {
                closeDialog(dlg);
            });
        });
    });
}

function closeDialog(dialog: HTMLDialogElement): void {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    dialog.classList.add('is-closing');
    dialog.classList.remove('is-visible');
    window.setTimeout(() => {
        dialog.classList.remove('is-closing');
        dialog.close();
    }, DIALOG_ANIMATION_MS);
}

export async function hookContentLoader(): Promise<void> {
    await getAndApplyDefaultLocale();
}

export async function getAndApplyDefaultLocale() {
    await setLocale(resolveLocalePreference(localStorage.getItem('language') || 'system'));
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

function resolveLocalePreference(value: string) {
    if (value !== 'system') return value;

    const telegramLocale = isTelegram() ? telegramUser?.language_code : null;
    return supportedOrDefault(telegramLocale ? [telegramLocale, ...browserLocales(true)] : browserLocales(true));
}

function browserLocales(languageCodeOnly: boolean = false) {
    return navigator.languages.map((locale) =>
        languageCodeOnly ? locale.split("-")[0] : locale,
    );
}

async function setLocale(newLocale: string) {
    // if (state.locale === newLocale) return;

    const result = await fetchTranslationsFor(newLocale);
    state.locale = result.locale;
    state.translations = result.translations;
    document.documentElement.lang = result.locale;
    translatePage();
    onLocaleChanged?.();
}

async function fetchTranslationsFor(newLocale: string): Promise<{locale: string; translations: Record<string, string>}> {
    try {
        const response = await fetch(`/lang/${newLocale}.json`);
        if (response.ok) return {locale: newLocale, translations: await response.json()};
    } catch {
        // fall through to default locale
    }

    if (newLocale !== state.defaultLocale) {
        try {
            const fallback = await fetch(`/lang/${state.defaultLocale}.json`);
            if (fallback.ok) return {locale: state.defaultLocale, translations: await fallback.json()};
        } catch {
            // ignore and return empty map
        }
    }

    return {locale: newLocale, translations: {}};
}

function translatePage() {
    document
        .querySelectorAll<HTMLElement>("[data-i18n-key]")
        .forEach(translateElement);
}

function translateElement(element: HTMLElement) {
    const key = element.getAttribute("data-i18n-key") || state.defaultLocale;
    const fallback = element.textContent || key;
    element.textContent = state.translations[key] ?? fallback;
}
