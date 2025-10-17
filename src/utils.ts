import type {InitData} from "@telegram-apps/sdk";

export type Nullable<T> = T | null;

declare global {
    interface Window {
        Telegram?: {
            WebApp?: {
                initData?: InitData,
                ready(): void;
                expand?(): void;
                colorScheme?: 'light' | 'dark';
                themeParams?: Record<string, string>;
                isActive: boolean;
                isExpanded: boolean;
                viewportHeight: number;
                onEvent(event: 'themeChanged', cb: () => void): void;
                openLink?(url: string, opts?: any): void;
            };
        };
    }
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
    return typeof window !== 'undefined' && !!window.Telegram?.WebApp;
}

export function openLink(url: string) {
    if (isTelegram()) {
        try {
            window.Telegram!.WebApp!.openLink?.(url, {try_instant_view: false});
            return;
        } catch {
        }
    }
    window.open(url, '_blank', 'noopener');
}

export function toast(msg = 'Copied!') {
    const el = byId('toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(() => {
        el.style.display = 'none';
    }, 1400);
}

// ---- color helpers for Telegram theme inference
export function hexToRgb(hex?: string) {
    if (!hex) return null;
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6) return null;
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return null;
    return {r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255};
}

export function isHexDark(hex?: string) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const L = 0.2126 * (rgb.r / 255) + 0.7152 * (rgb.g / 255) + 0.0722 * (rgb.b / 255);
    return L < 0.5;
}

