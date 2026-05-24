import {byId, getTelegramWebApp, isTelegram} from './utils';
import type {AppButtonStyle} from "./models.ts";

export type Theme = 'light' | 'dark';
export type ThemeMode = 'auto' | 'light' | 'dark';
export type ThemeSelection = 'system' | 'light' | 'dark';

const THEME_SWAP_MS = 140;

type AutoPrimaryColorState = {
    available: boolean;
    primary?: string;
    on?: string;
    labelKey: 'primary-auto-system' | 'primary-auto-telegram';
};

let themeMode: ThemeMode = readStoredThemeMode();
let themeSwapHideTimer = 0;
let themeSwapFrame = 0;
let themeSwapOverlay: HTMLDivElement | null = null;

export function computeAutoTheme(): Theme {
    const telegramScheme = getTelegramWebApp()?.colorScheme;
    if (isTelegram() && (telegramScheme === 'light' || telegramScheme === 'dark')) return telegramScheme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getThemeMode(): ThemeMode {
    return themeMode;
}

export function getThemeSelection(): ThemeSelection {
    return themeMode === 'auto' ? 'system' : themeMode;
}

export function setThemeSelection(selection: ThemeSelection) {
    setThemeMode(selection === 'system' ? 'auto' : selection);
}

export function setTheme(theme: Theme) {
    const root = document.documentElement;
    const current = root.getAttribute('data-theme') as Theme | null;

    if (current === theme) {
        applyPrimaryColor();
        syncBrowserChrome(theme);
        return;
    }

    const ready = root.getAttribute('data-app-ready') === 'true';
    if (ready && supportsViewTransitions() && !prefersReducedMotion()) {
        const transition = document.startViewTransition(() => {
            applyThemeState(theme);
        });
        void transition.finished.catch(() => {});
        return;
    }

    if (ready) beginThemeSwap();
    applyThemeState(theme);
    if (ready) endThemeSwap();
}

export function applyPrimaryColor() {
    const root = document.documentElement;
    root.setAttribute('data-primary', 'auto');
    root.style.removeProperty('--app-primary');
    root.style.removeProperty('--app-primary-on');

    const autoPrimary = resolveAutoPrimaryColor();
    if (autoPrimary.available && autoPrimary.primary && autoPrimary.on) {
        root.style.setProperty('--app-primary', autoPrimary.primary);
        root.style.setProperty('--app-primary-on', autoPrimary.on);
        return;
    }

    applyMaterialPurpleFallback(root);
}

function applyMaterialPurpleFallback(root: HTMLElement) {
    root.style.setProperty('--app-primary', 'var(--md-sys-color-primary)');
    root.style.setProperty('--app-primary-on', 'var(--md-sys-color-on-primary)');
}

(function earlyBoot() {
    const initial = themeMode === 'auto' ? computeAutoTheme() : (themeMode as Theme);
    document.documentElement.setAttribute('data-theme', initial);
    document.documentElement.setAttribute('data-primary', 'auto');
})();

// export function getThemeMode(): ThemeMode {
//     return themeMode;
// }

export function setThemeMode(mode: ThemeMode) {
    themeMode = mode;
    localStorage.setItem('themeMode', themeMode);
    applyThemeFromMode();
}

// export function getCurrentTheme(): Theme {
//     return currentTheme;
// }

export function applyThemeFromMode(/*seed?: string*/) {
    if (themeMode === 'auto') setTheme(computeAutoTheme());
    else setTheme(themeMode);
    updateThemeToggleIcon();
}

export function initTelegramBinding() {
    if (!isTelegram()) return;

    getTelegramWebApp()?.onEvent?.('themeChanged', () => {
        applyPrimaryColor();
        if (themeMode === 'auto') {
            applyThemeFromMode();
            updateThemeToggleIcon();
        }
    });
}

export function setupSystemWatcher() {
    if (!window.matchMedia) return;
    const prefersDarkMql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
        if (!isTelegram() && themeMode === 'auto') {
            setTheme(e.matches ? 'dark' : 'light');
            updateThemeToggleIcon();
        }
    };
    prefersDarkMql.addEventListener?.('change', handler);
}

export function updateThemeToggleIcon() {
    const btn = byId('themeBtn');
    if (!btn) return;
    const icons: Record<ThemeMode, string> = {
        auto: 'brightness_auto', light: 'wb_sunny', dark: 'brightness_2',
    };
    const ic = btn.querySelector('.material-symbols-rounded');
    if (ic) ic.textContent = icons[themeMode] || 'brightness_auto';
    btn.dataset.themeMode = getThemeSelection();
}

function readTelegramPrimaryColor(): string | null {
    try {
        const value = getTelegramWebApp()?.themeParams?.accent_text_color;
        return isHexColor(value) ? value : null;
    } catch {
        return null;
    }
}

function resolveAutoPrimaryColor(): AutoPrimaryColorState {
    if (isTelegram()) {
        try {
            const telegramPrimary = readTelegramPrimaryColor();
            if (telegramPrimary) {
                return {
                    available: true,
                    primary: telegramPrimary,
                    on: isLightHex(telegramPrimary) ? '#1c1b1f' : '#ffffff',
                    labelKey: 'primary-auto-telegram',
                };
            }
        } catch {
            // fall through to unavailable state
        }

        return {
            available: false,
            labelKey: 'primary-auto-telegram',
        };
    }

    try {
        if (CSS.supports?.('color', 'AccentColor')) {
            return {
                available: true,
                primary: 'AccentColor',
                on: 'AccentColorText',
                labelKey: 'primary-auto-system',
            };
        }
    } catch {
        // fall through to unavailable state
    }

    return {
        available: false,
        labelKey: 'primary-auto-system',
    };
}

export function isAutoPrimaryColorAvailable(): boolean {
    return resolveAutoPrimaryColor().available;
}

function isHexColor(value: unknown): value is string {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function isLightHex(hex: string): boolean {
    const value = Number.parseInt(hex.slice(1), 16);
    const r = (value >> 16) & 255;
    const g = (value >> 8) & 255;
    const b = value & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 150;
}

export function hookThemeToggle() {
    const btn = byId('themeBtn');
    if (!btn) return;

    updateThemeToggleIcon();
}

function readStoredThemeMode(): ThemeMode {
    const saved = localStorage.getItem('themeMode');
    if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
    if (saved === 'system') return 'auto';
    return 'auto';
}

function prefersReducedMotion(): boolean {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export function getAppButtonStyle(style?: AppButtonStyle): string {
    if (!style) style = 'tonal';

    let className = 'btn btn-tonal';

    switch (style) {
        case 'filled':
            className = 'btn btn-filled';
            break;
        case 'tonal':
            className = 'btn btn-tonal';
            break;
        case "elevated":
            className = 'btn btn-elevated';
            break;
        case 'outlined':
            className = 'btn btn-outlined';
            break;
    }

    return className;
}

function applyThemeState(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme);
    applyPrimaryColor();
    syncBrowserChrome(theme);
}

function beginThemeSwap() {
    const overlay = ensureThemeSwapOverlay();
    if (!overlay) return;

    if (themeSwapFrame) {
        cancelAnimationFrame(themeSwapFrame);
        themeSwapFrame = 0;
    }
    if (themeSwapHideTimer) {
        window.clearTimeout(themeSwapHideTimer);
        themeSwapHideTimer = 0;
    }

    const root = document.documentElement;
    root.classList.add('is-theme-switching');
    const bg = getComputedStyle(root).getPropertyValue('--app-page-bg').trim();
    overlay.style.background = bg || 'transparent';
    overlay.style.transition = 'none';
    overlay.style.opacity = '1';
    overlay.hidden = false;
    overlay.getBoundingClientRect();
}

function syncBrowserChrome(theme: Theme) {
    const themeColor = theme === 'dark' ? '#1c1b1f' : '#fffbfe';
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    metas.forEach((meta) => {
        meta.content = themeColor;
    });

    const statusBar = byId<HTMLMetaElement>('metaStatusBar');
    if (statusBar) {
        statusBar.content = theme === 'dark' ? 'black-translucent' : 'default';
    }

    const androidNav = document.querySelector<HTMLMetaElement>('meta[name="msapplication-navbutton-color"]');
    if (androidNav) {
        androidNav.content = themeColor;
    }
}

function endThemeSwap() {
    if (themeSwapHideTimer) {
        window.clearTimeout(themeSwapHideTimer);
        themeSwapHideTimer = 0;
    }

    if (themeSwapFrame) {
        cancelAnimationFrame(themeSwapFrame);
        themeSwapFrame = 0;
    }

    const overlay = themeSwapOverlay;
    const root = document.documentElement;
    if (!overlay) {
        root.classList.remove('is-theme-switching');
        return;
    }

    themeSwapFrame = requestAnimationFrame(() => {
        overlay.style.transition = `opacity ${THEME_SWAP_MS}ms var(--ease-spring)`;
        overlay.style.opacity = '0';
        themeSwapHideTimer = window.setTimeout(() => {
            overlay.hidden = true;
            root.classList.remove('is-theme-switching');
            themeSwapHideTimer = 0;
        }, THEME_SWAP_MS + 40);
    });
}

function ensureThemeSwapOverlay(): HTMLDivElement | null {
    if (themeSwapOverlay?.isConnected) return themeSwapOverlay;
    if (!document.body) return null;

    const overlay = document.createElement('div');
    overlay.id = 'themeTransitionOverlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.hidden = true;
    document.body.appendChild(overlay);
    themeSwapOverlay = overlay;
    return overlay;
}

function supportsViewTransitions(): boolean {
    return typeof document.startViewTransition === 'function';
}
