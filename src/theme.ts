import {byId, isTelegram} from './utils';
import type {AppButtonStyle} from "./models.ts";
import {on} from "@tma.js/sdk";

export type Theme = 'light' | 'dark';
export type ThemeMode = 'auto' | 'light' | 'dark';

let themeMode: ThemeMode = (localStorage.getItem('themeMode') as ThemeMode) || 'auto';
// let currentTheme: Theme = 'light';

export function computeAutoTheme(): Theme {
    // if (isTelegram()) {
    //     const s = tgAutoScheme();
    //     if (s) return s;
    // }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setTheme(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme);
    // currentTheme = theme;
    const meta = byId<HTMLMetaElement>('metaTheme');
    if (meta) {
        meta.content = getComputedStyle(document.documentElement)
            .getPropertyValue('--md-sys-color-surface').trim() || '#1f1f1f';
    }
}

(function earlyBoot() {
    const initial = themeMode === 'auto' ? computeAutoTheme() : (themeMode as Theme);
    document.documentElement.setAttribute('data-theme', initial);
    // currentTheme = initial;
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
    // TODO: 17-Oct-25, Danil Nikolaev: improve
    // if (isTelegram()) {
    //     setMaterialTheme(seed || window.Telegram?.WebApp?.themeParams?.["accent_text_color"] || '')
    //     if ((byId('qrDialog') as MdDialog)?.open) {
    //         if (state.panel?.subscriptionUrl) {
    //             void showQR(state.panel?.subscriptionUrl);
    //         }
    //     }
    // } else {
    if (themeMode === 'auto') setTheme(computeAutoTheme());
    else setTheme(themeMode);
    // }
    updateThemeToggleIcon();
}

export function initTelegramBinding() {
    if (!isTelegram()) return;

    on('theme_changed', payload => {
        console.log(payload);
        if (themeMode === 'auto') {
            applyThemeFromMode(/*payload.theme_params?.["accent_text_color"]*/);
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
    const btn = byId('themeBtn');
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
    const btn = byId('themeBtn');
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


// TODO: 17-Oct-25, Danil Nikolaev: improve

// const mq = window.matchMedia('(prefers-color-scheme: dark)');
// type Mode = 'light' | 'dark' | 'auto';
// let currentMode: Mode = 'auto';
// let lastSeed = '#4CAF50';

// function argbToRgbCss(argb: number): string {
//     const r = (argb >> 16) & 255;
//     const g = (argb >> 8) & 255;
//     const b = argb & 255;
//     return `rgb(${r} ${g} ${b})`;
// }
//
// function camelToKebab(s: string) {
//     return s.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
// }

// function applySchemeToCssVars(scheme: Scheme) {
//     const isDark = (scheme as any).isDark
//     const colorScheme = isDark ? 'dark' : 'light'
//
//     const entries = Object.entries(scheme.toJSON());
//     const root = document.documentElement;
//
//     for (const [role, argb] of entries) {
//         root.style.setProperty(`--md-sys-color-${camelToKebab(role)}`, argbToRgbCss(argb as number));
//         root.style.setProperty('data-theme', colorScheme)
//     }
//
//     root.style.colorScheme = colorScheme;
// }

// function computeScheme(seedHex: string, dark: boolean): Scheme {
//     const source = argbFromHex(seedHex);
//     const theme = themeFromSourceColor(source);
//     return dark ? theme.schemes.dark : theme.schemes.light;
// }

// function isSystemDark() {
//     // TODO: 17-Oct-25, Danil Nikolaev: improve
//     // return isTelegram() ? isHexDark(window.Telegram?.WebApp?.themeParams?.["bg_color"]) : mq.matches;
//     return mq.matches;
// }

// function pickDark(mode: Mode) {
//     return mode === 'dark' ? true : mode === 'light' ? false : isSystemDark();
// }

// export function setMaterialTheme(seedHex: string, mode: Mode = 'auto') {
//     // lastSeed = seedHex;
//     // currentMode = mode;
//     const isDark = pickDark(mode) || false;
//     const scheme = computeScheme(seedHex, isDark);
//     (scheme as any).isDark = isDark;
//     applySchemeToCssVars(scheme);
//     if (!isDark) {
//         // snapSurfacesToPureWhite();
//     }
// }

// function snapSurfacesToPureWhite() {
//     const set = (n: string, v: string) =>
//         document.documentElement.style.setProperty(n, v);
//
//     const white = 'rgb(255 255 255)';
//     set('--md-sys-color-surface', white);
//     set('--md-sys-color-background', white);
//     set('--md-sys-color-surface-bright', white);
//     set('--md-sys-color-surface-container-lowest', white);
//
//     // keep subtle hierarchy without visible “tint”
//     set('--md-sys-color-surface-container-low', 'rgb(250 250 250)');
//     set('--md-sys-color-surface-container', 'rgb(246 246 246)');
//     set('--md-sys-color-surface-container-high', 'rgb(242 242 242)');
//     set('--md-sys-color-surface-container-highest', 'rgb(238 238 238)');
//
//     // optional: if you dislike the slight primary tint some libs use
//     set('--md-sys-color-surface-tint', 'rgb(0 0 0)'); // effectively “no tint”
// }

// function tgAutoScheme(): Theme | null {
//     if (!isTelegram()) return null;
//     const tg = window.Telegram!.WebApp!;
//     if (tg.colorScheme) return tg.colorScheme;
//     const p = tg.themeParams || {};
//     const bg = (p as any).bg_color || (p as any).secondary_bg_color || (p as any).button_color;
//     if (bg) return isHexDark(bg) ? 'dark' : 'light';
//     return null;
// }