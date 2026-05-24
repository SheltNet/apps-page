export type Nullable<T> = T | null;

export interface TelegramUser {
    id?: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    language_code?: string;
}

export interface TelegramWebApp {
    initData?: string;
    initDataUnsafe?: { user?: TelegramUser | null };
    colorScheme?: 'light' | 'dark';
    themeParams?: { accent_text_color?: string };
    openLink?: (url: string) => void;
    openTelegramLink?: (url: string) => void;
    setupSwipeBehavior?: (options: { allow_vertical_swipe: boolean }) => void;
    onEvent?: (event: string, handler: () => void) => void;
}

export interface TelegramApi {
    WebApp?: TelegramWebApp;
}

export let telegramUser: TelegramUser | null = null;

export function setTelegramUser(user: TelegramUser | null) {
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
    return Boolean(getTelegramWebApp()?.initData);
}

export function openLink(url: string) {
    const webApp = getTelegramWebApp();
    if (isTelegram() && webApp?.openLink) {
        webApp.openLink(url);
    } else {
        window.open(url, '_blank', 'noopener');
    }
}

export function openTelegramLink(url: string) {
    const webApp = getTelegramWebApp();
    if (isTelegram() && webApp?.openTelegramLink) {
        webApp.openTelegramLink(url);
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

export async function copyTextToClipboard(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // fall back to legacy clipboard path
    }

    try {
        const tempInput = document.createElement('textarea');
        tempInput.value = text;
        tempInput.setAttribute('readonly', 'true');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.focus();
        tempInput.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(tempInput);
        return copied;
    } catch {
        return false;
    }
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

export function getTelegramWebApp(): TelegramWebApp | null {
    return (window as Window & { Telegram?: TelegramApi }).Telegram?.WebApp ?? null;
}

export function getExpireTimeFull(time: Date | string | number): string {
    return new Intl.DateTimeFormat(
        "ru-RU",
        {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
        }
    ).format(new Date(time));
}

/**
 * Универсальная русская плюрализация.
 *
 * @param n  число (может быть дробным/отрицательным)
 * @param one  форма для 1 (именит. ед.): "месяц"
 * @param few  форма для 2–4 (род. ед.): "месяца"
 * @param many форма для 0, 5–20, 11–14, 25–30... (род. мн.): "месяцев"
 */
export function pluralizeRu(
    n: number,
    one: string,
    few: string,
    many: string,
): string {
    const abs = Math.abs(n);

    if (!Number.isFinite(abs)) return many;

    if (!Number.isInteger(abs)) {
        return few;
    }

    const i = abs % 100;
    if (i >= 11 && i <= 14) return many;

    const last = abs % 10;
    if (last === 1) return one;
    if (last >= 2 && last <= 4) return few;
    return many;
}

export function makeRuPluralFormatter(
    one: string,
    few: string,
    many: string,
    withN: boolean
) {
    return (n: number) => `${withN ? `${n} ` : ""}${pluralizeRu(n, one, few, many)}`;
}

export const formatMonthsFull = makeRuPluralFormatter("месяц", "месяца", "месяцев", true);
export const formatDaysFull = makeRuPluralFormatter("день", "дня", "дней", true);
export const formatDays = makeRuPluralFormatter("день", "дня", "дней", false);

export enum SizeUnit { B, KB, MB, GB, TB, AUTO }

export interface HumanReadableOptions {
    si?: boolean;
    decimals?: number;
    space?: boolean;
    maxUnit?: SizeUnit;
}

export function humanReadable(
    value: number,
    {
        si = true,
        decimals = 2,
        space = true,
        maxUnit = SizeUnit.AUTO,
    }: HumanReadableOptions = {}
): string {
    const sep = space ? " " : "";

    if (value === 0) return `0${sep}Б`;

    const sign = value < 0 ? "-" : "";
    const b = Math.abs(value);
    const base = si ? 1000 : 1024;

    // const labels = si ? ["B", "KB", "MB", "GB", "TB"] : ["B", "KiB", "MiB", "GiB", "TiB"];
    const labels = si ? ["Б", "КБ", "МБ", "ГБ", "ТБ"] : ["B", "KiB", "MiB", "GiB", "TiB"];

    const computedExp = clamp(
        Math.floor(Math.log(b) / Math.log(base)),
        0,
        labels.length - 1
    );

    const capIndex =
        maxUnit === SizeUnit.AUTO
            ? labels.length - 1
            : clamp(maxUnit, 0, labels.length - 1);

    const exp = Math.min(computedExp, capIndex);

    const scaled = b / Math.pow(base, exp);

    const d = Math.max(0, decimals);
    const numberStr = formatNumber(scaled, d);

    return `${sign}${numberStr}${sep}${labels[exp]}`;
}

export function formatReadableBytes(value: number, locale: string): string {
    const units = locale.startsWith('ru')
        ? ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
        : ['B', 'KB', 'MB', 'GB', 'TB'];

    if (!Number.isFinite(value) || value <= 0) return `0 ${units[0]}`;

    const base = 1000;
    const exp = clamp(Math.floor(Math.log(value) / Math.log(base)), 0, units.length - 1);
    const scaled = value / Math.pow(base, exp);
    const rounded = scaled >= 10 || exp === 0 ? Math.round(scaled) : Math.round(scaled * 10) / 10;

    return `${rounded} ${units[exp]}`;
}

function clamp(n: number, min: number, max: number): number {
    return Math.min(Math.max(n, min), max);
}

function formatNumber(value: number, maxDecimals: number): string {
    if (maxDecimals <= 0) return Math.round(value).toString();
    const factor = Math.pow(10, maxDecimals);
    const rounded = Math.round(value * factor) / factor;
    let s = rounded.toString();
    if (!/[eE]/.test(s) && s.includes(".")) {
        s = s.replace(/\.?0+$/, "");
    }
    return s;
}

function toUtc(
    d: Date | string | number,
    opts?: { useStartOfDay?: boolean }
): number {
    const x = new Date(d);

    if (opts?.useStartOfDay) {
        return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
    } else {
        return Date.UTC(x.getUTCFullYear(),
            x.getUTCMonth(),
            x.getUTCDate(),
            x.getUTCHours(),
            x.getUTCMinutes(),
            x.getUTCSeconds(),
            x.getUTCMilliseconds());
    }
}

export function diffCalendarDays(
    a: Date | string | number,
    b: Date | string | number,
    opts?: { inclusive?: boolean, useStartOfDay?: boolean }
): number {
    const A = toUtc(a, {useStartOfDay: opts?.useStartOfDay});
    const B = toUtc(b, {useStartOfDay: opts?.useStartOfDay});
    const diff = Math.round((B - A) / 86_400_000);
    if (opts?.inclusive) {
        if (diff === 0) return 1;
        return diff > 0 ? diff + 1 : diff - 1;
    }
    return diff;
}

export function addMonthsClampedUTC(date: Date, months: number): Date {
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    const d = date.getUTCDate();

    const total = m + months;
    const targetY = y + Math.floor(total / 12);
    const targetM = ((total % 12) + 12) % 12;

    const lastDay = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
    const day = Math.min(d, lastDay);

    return new Date(
        Date.UTC(
            targetY,
            targetM,
            day,
            date.getUTCHours(),
            date.getUTCMinutes(),
            date.getUTCSeconds(),
            date.getUTCMilliseconds()
        )
    );
}

function mustDate(x: Date | string | number): Date {
    const d = new Date(x);
    if (Number.isNaN(d.getTime())) throw new Error("Invalid date: " + x);
    return d;
}

export function compareDates(
    a: Date | string | number,
    b: Date | string | number
): -1 | 0 | 1 {
    const A = mustDate(a).getTime();
    const B = mustDate(b).getTime();
    return A < B ? -1 : A > B ? 1 : 0;
}

export const isBefore = (a: Date | string | number, b: Date | string | number) =>
    compareDates(a, b) < 0;
export const isAfter = (a: Date | string | number, b: Date | string | number) =>
    compareDates(a, b) > 0;
export const isEqual = (a: Date | string | number, b: Date | string | number) =>
    compareDates(a, b) === 0;