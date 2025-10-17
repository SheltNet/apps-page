import {isTMA, postEvent} from "@telegram-apps/sdk";

export type Nullable<T> = T | null;

export let telegramUser: any = null;

export function setTelegramUser(user: any) {
    telegramUser = user;
}

export function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

export const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as Nullable<T>;

export const qsa = <T extends Element = Element>(sel: string, root: ParentNode = document) =>
    Array.from(root.querySelectorAll<T>(sel));

export function escapeHtml(value: unknown): string {
    return String(value).replace(/[&<>"']/g, (ch) => ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;');
}

export function isTelegram(): boolean {
    try {
        return isTMA();
    } catch (e) {
        return false;
    }
}

export function openLink(url: string) {
    console.log('openLink', url);
    if (isTelegram()) {
        postEvent('web_app_open_link', {url: url})
    } else {
        window.open(url, '_blank', 'noopener');
    }
}

export function openTelegramLink(url: string) {
    console.log('openTelegramLink', url);
    if (isTelegram()) {
        postEvent('web_app_open_tg_link', {path_full: url})
    } else {
        window.open(url, '_blank', 'noopener');
    }
}

export function toast(msg = 'Copied!') {
    const el = byId('toast');
    if (!el) return;

    el.textContent = msg;
    el.classList.add('visible')

    setTimeout(() => {
        el.classList.remove('visible');
    }, 2000);
}

// ---- color helpers for Telegram theme inference
// export function hexToRgb(hex?: string) {
//     if (!hex) return null;
//     let h = hex.replace('#', '');
//     if (h.length === 3) h = h.split('').map((c) => c + c).join('');
//     if (h.length !== 6) return null;
//     const n = parseInt(h, 16);
//     if (Number.isNaN(n)) return null;
//     return {r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255};
// }
//
// export function isHexDark(hex?: string) {
//     const rgb = hexToRgb(hex);
//     if (!rgb) return null;
//     const L = 0.2126 * (rgb.r / 255) + 0.7152 * (rgb.g / 255) + 0.0722 * (rgb.b / 255);
//     return L < 0.5;
// }

export function getCssVar(key: string): string {
    const rootElement = document.documentElement;
    const computedStyles = getComputedStyle(rootElement);
    return computedStyles.getPropertyValue(`--${key}`);
}

export function getMaterialColor(key: string): string {
    const rootElement = document.documentElement;
    const computedStyles = getComputedStyle(rootElement);
    return computedStyles.getPropertyValue(`--md-sys-color-${key}`);
}
