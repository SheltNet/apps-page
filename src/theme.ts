import {byId, isHexDark, isTelegram} from './utils';
import type {AppButtonStyle} from "./models.ts";

export type Theme = 'light' | 'dark';
export type ThemeMode = 'auto' | 'light' | 'dark';

let themeMode: ThemeMode = (localStorage.getItem('themeMode') as ThemeMode) || 'auto';
let currentTheme: Theme = 'light';

function tgAutoScheme(): Theme | null {
    if (!isTelegram()) return null;
    const tg = window.Telegram!.WebApp!;
    if (tg.colorScheme) return tg.colorScheme;
    const p = tg.themeParams || {};
    const bg = (p as any).bg_color || (p as any).secondary_bg_color || (p as any).button_color;
    if (bg) return isHexDark(bg) ? 'dark' : 'light';
    return null;
}

export function computeAutoTheme(): Theme {
    if (isTelegram()) {
        const s = tgAutoScheme();
        if (s) return s;
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setTheme(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme);
    currentTheme = theme;
    const meta = byId<HTMLMetaElement>('metaTheme');
    if (meta) {
        meta.content = getComputedStyle(document.documentElement)
            .getPropertyValue('--md-sys-color-surface').trim() || '#1f1f1f';
    }
}

(function earlyBoot() {
    const initial = themeMode === 'auto' ? computeAutoTheme() : (themeMode as Theme);
    document.documentElement.setAttribute('data-theme', initial);
    currentTheme = initial;
})();

export function getThemeMode(): ThemeMode {
    return themeMode;
}

export function setThemeMode(mode: ThemeMode) {
    themeMode = mode;
    localStorage.setItem('themeMode', themeMode);
    applyThemeFromMode();
}

export function getCurrentTheme(): Theme {
    return currentTheme;
}

export function applyThemeFromMode() {
    if (themeMode === 'auto') setTheme(computeAutoTheme());
    else setTheme(themeMode);
    updateThemeToggleIcon();
}

export function initTelegramBinding() {
    if (!isTelegram()) return;
    const tg = window.Telegram!.WebApp!;
    try {
        tg.ready();
        tg.expand?.();
    } catch {
    }
    tg.onEvent?.('themeChanged', () => {
        if (themeMode === 'auto') {
            setTheme(computeAutoTheme());
            updateThemeToggleIcon();
        }
    });
}

let prefersDarkMql: MediaQueryList | null = null;

export function setupSystemWatcher() {
    if (!window.matchMedia) return;
    prefersDarkMql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
        if (!isTelegram() && themeMode === 'auto') {
            setTheme(e.matches ? 'dark' : 'light');
            updateThemeToggleIcon();
        }
    };
    (prefersDarkMql as any).addEventListener?.('change', handler);
    prefersDarkMql.addListener?.(handler);
}

export function updateThemeToggleIcon() {
    const btn = byId('themeToggle');
    if (!btn) return;
    const icons: Record<ThemeMode, string> = {
        auto: 'brightness_auto', light: 'wb_sunny', dark: 'brightness_2',
    };
    const ic = btn.querySelector('md-icon');
    if (ic) ic.textContent = icons[themeMode] || 'brightness_auto';
    btn.title = `Theme: ${themeMode}`;
    btn.setAttribute('aria-label', btn.title);
}

export function hookThemeToggle() {
    const btn = byId('themeToggle');
    if (!btn) return;

    if (isTelegram()) {
        btn.remove();
        return;
    }

    updateThemeToggleIcon();
    btn.addEventListener('click', () => {
        const next: ThemeMode = themeMode === 'auto' ? 'light' : (themeMode === 'light' ? 'dark' : 'auto');
        setThemeMode(next);
    });
}

export function getAppButtonStyle(style?: AppButtonStyle): string {
    if (!style) style = 'tonal';

    let element = 'md-tonal-button';

    switch (style) {
        case 'filled':
            element = 'md-filled-button';
            break;
        case 'tonal':
            element = 'md-filled-tonal-button';
            break;
        case "elevated":
            element = 'md-elevated-button';
            break;
        case 'outlined':
            element = 'md-outlined-button';
            break;
    }

    return element;
}