import '@material/web/all.js';
import QRCode from 'qrcode';
import {byId, escapeHtml, openLink, qsa, toast} from './utils';

export const defaultLocale = 'en';
export const supportedLocales = ['en', 'ru'];

export interface AppButton {
    label?: Record<string, string>;
    url?: string;
    fill?: boolean;
    deepLink?: boolean;
    icon?: string;
}

export interface Step {
    title?: Record<string, string>;
    description?: Record<string, string>;
    buttons?: AppButton[];
}

export interface PlatformApp {
    id: string;
    name: string;
    isFeatured?: boolean;
    urlScheme?: string;
    isNeedBase64Encoding?: boolean;
    installationStep?: Step;
    additionalBeforeAddSubscriptionStep?: Step;
    addSubscriptionStep?: Step;
    additionalAfterAddSubscriptionStep?: Step;
    connectAndUseStep?: Step;
}

export interface Platform {
    name: string;
    icon: string;
    apps: PlatformApp[];
}

export interface Branding {
    name?: string;
    logo?: string;
    supportUrl?: string;
}

export interface RootConfig {
    config?: { branding?: Branding };
    platforms: Record<string, Platform>;
}

export interface PanelResponse {
    subscriptionUrl?: string;
}

export interface Panel {
    response?: PanelResponse;
}

interface AppState {
    config: RootConfig | null;
    platformKeys: string[];
    currentPlatform: string | null;
    panel: Panel | null;
    loading: boolean;
    locale: string;
    translations: any
}

export const state: AppState = {
    config: null,
    platformKeys: [],
    currentPlatform: null,
    panel: null,
    loading: true,
    locale: defaultLocale,
    translations: {}
};

export async function loadConfig(): Promise<RootConfig | null> {
    try {
        state.panel = {
            response: {
                subscriptionUrl: 'https://shelt.mlgt.ru/api/v1/sub/{}'
            }
        }

        const r = await fetch('/app-config.json', {cache: 'no-store'});
        if (r.ok) return await r.json();
    } catch (e) {
        console.error(e);
    }

    return null;
}

export function applyBranding(cfg: RootConfig | null) {
    const b = cfg?.config?.branding;
    if (!b) return;
    const title = byId('brand-title');
    if (title && b.name) title.textContent = b.name;
    const img = byId<HTMLImageElement>('brandLogo');
    if (img && b.logo) {
        img.src = b.logo;
        img.hidden = false;
    }
    const support = byId('supportBtn');
    if (support && b.supportUrl) {
        (support as HTMLElement).style.display = '';
        support.addEventListener('click', () => openLink(b.supportUrl!));
    }

    const langBtn = byId('languageButton');
    if (!langBtn) return;
    langBtn.addEventListener('click', () => showLanguageDialog());
}

export async function buildTabs(cfg: RootConfig | null) {
    const platformsWrapper = byId('platformsWrapper');
    if (!platformsWrapper) return;
    (platformsWrapper as HTMLElement).innerHTML = '';
    const platforms = document.createElement('md-chip-set')
    platforms.id = "platformTabs";
    platformsWrapper.appendChild(platforms);

    (platforms as HTMLElement).innerHTML = '';
    if (!cfg?.platforms) return;

    state.platformKeys = Object.keys(cfg.platforms);
    const saved = localStorage.getItem('platform') || '';
    const ua = navigator.userAgent.toLowerCase();
    const guess =
        ua.includes('android') ? 'android' :
            (ua.includes('iphone') || ua.includes('ipad')) ? 'ios' :
                ua.includes('mac') ? 'macos' :
                    ua.includes('win') ? 'windows' :
                        state.platformKeys[0];

    state.currentPlatform =
        state.platformKeys.includes(saved) ? saved :
            (state.platformKeys.includes(guess) ? guess : state.platformKeys[0]);

    state.platformKeys.forEach((k) => {
        const platform = document.createElement('md-filter-chip');
        const iconElement = document.createElement('md-icon');
        const icon = cfg.platforms[k].icon || null;
        iconElement.setAttribute('slot', 'selected-icon');
        iconElement.textContent = icon;
        platform.appendChild(iconElement);

        const label = cfg.platforms[k].name || k;
        platform.setAttribute('label', label);
        platform.textContent = label;

        if (k === state.currentPlatform) {
            platform.setAttribute('selected', '');
            if (icon) {
                const iconElement = document.createElement('md-icon');
                iconElement.setAttribute('slot', 'selected-icon');
                iconElement.textContent = icon;
                platform.removeChild(platform.firstChild!);
                platform.appendChild(iconElement);
            }
        }
        platform.addEventListener('click', () => {
            const icon = cfg.platforms[k].icon || null;

            if (state.currentPlatform === k) {
                platform.setAttribute('selected', '');
                if (icon) {
                    const iconElement = document.createElement('md-icon');
                    const icon = cfg.platforms[k].icon || '';
                    iconElement.setAttribute('slot', 'selected-icon');
                    iconElement.textContent = icon;
                    platform.removeChild(platform.firstChild!);
                    platform.appendChild(iconElement);
                }
                return;
            }

            if (icon) {
                const iconElement = document.createElement('md-icon');
                iconElement.setAttribute('slot', 'selected-icon');
                iconElement.textContent = icon;
                platform.removeChild(platform.firstChild!);
                platform.appendChild(iconElement);
            }

            state.currentPlatform = k;
            localStorage.setItem('platform', k);
            qsa('#platformTabs md-filter-chip').forEach((el) => el.removeAttribute('selected'));
            platform.setAttribute('selected', '');
            renderApps();
        });
        platforms.appendChild(platform);
    });
}

export function renderSkeletons() {
    const section = byId('appsSection');
    if (!section) return;

    byId('appsSkeletonOverlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'appsSkeletonOverlay';
    overlay.setAttribute('aria-hidden', 'true');

    let htmlValue = '';
    for (let i = 0; i < 3; i++) {
        htmlValue += `<div class="skeleton"></div>`;
    }
    overlay.innerHTML = htmlValue;

    section.appendChild(overlay);
}

export function clearSkeletons() {
    const overlay = byId('appsSkeletonOverlay');
    if (!overlay) return;
    overlay.remove();
}

function appIconById(id: string) {
    const map: Record<string, string> = {happ: 'vpn_key', flclash: 'bolt', 'clash-mi': 'electric_bolt'};
    return map[id] || 'apps';
}

export function renderApps() {
    const grid = byId('appsGrid');
    if (!grid) return;

    if (!state.config?.platforms) {
        grid.innerHTML = '<div class="muted">No config found.</div>';
        return;
    }

    const p = state.currentPlatform!;
    const stringPlatform = state.config.platforms[p].name;
    state.platformKeys
    const apps = state.config.platforms[p]?.apps ?? [];

    const doRender = () => {
        grid.innerHTML = '';
        if (!apps.length) {
            grid.innerHTML = `<div class="muted">No apps configured for ${escapeHtml(stringPlatform)}.</div>`;
            return;
        }

        apps.forEach((app) => {
            const card = document.createElement('md-elevated-card');
            card.className = 'app-card';

            const head = document.createElement('div');
            head.className = 'app-head';
            const iconBox = document.createElement('div');
            iconBox.className = 'app-icon';
            const icon = document.createElement('md-icon');
            icon.textContent = appIconById(app.id);
            iconBox.appendChild(icon);

            const name = document.createElement('div');
            name.className = 'app-name';
            name.textContent = app.name;
            head.appendChild(iconBox);
            head.appendChild(name);

            const actions = document.createElement('div');
            actions.className = 'app-actions';

            if (app.installationStep) {
                if (!app.installationStep.buttons) return;
                app.installationStep.buttons.forEach(b => {
                    const b1 = document.createElement(b.fill ? 'md-filled-button': 'md-filled-tonal-button');
                    b1.setAttribute('data-action', 'install');
                    b1.innerHTML = `<md-icon slot="icon">${b.icon || 'download'}</md-icon> ${b.label![state.locale]}`;
                    b1.addEventListener('click', () => openLink(b.url!));
                    actions.appendChild(b1);
                });
            }

            if (app.addSubscriptionStep?.buttons) {
                const b2 = document.createElement('md-filled-button');
                b2.setAttribute('data-action', 'add');
                b2.innerHTML = `<md-icon slot="icon">add_link</md-icon>Add subscription`;
                b2.addEventListener('click', () => {
                    const link = buildDeepLink(app);
                    openLink(link);
                });
                actions.appendChild(b2);
            }

            const b3 = document.createElement('md-outlined-button');
            b3.setAttribute('data-action', 'steps');
            b3.innerHTML = '<md-icon slot="icon">menu_book</md-icon>Steps';
            b3.addEventListener('click', () => openSteps(app));
            actions.appendChild(b3);

            card.appendChild(head);
            card.appendChild(actions);
            grid.appendChild(card);
        });
    };

    doRender();

    const news = Array.from(grid.children) as HTMLElement[];
    if (news.length && news.length == 1) {
        news.forEach((el, i) => {
            el.animate(
                [{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'translateY(0)'}],
                {duration: 220, delay: i * 18, easing: 'cubic-bezier(.2,0,0,1)'}
            );
        });
    }
}

export function openSteps(app: PlatformApp) {
    const dlg = byId('stepsDialog') as (HTMLElement & { open: boolean }) | null;
    const titleEl = byId('stepsTitle');
    const host = byId('stepsContent');
    if (!dlg || !titleEl || !host) return;

    titleEl.textContent = `${state.translations['dialog-steps-title']}: ${app.name}`;
    host.innerHTML = '';

    const blocks: Step[] = [];
    if (app.installationStep) blocks.push(app.installationStep);
    if (app.additionalBeforeAddSubscriptionStep) blocks.push(app.additionalBeforeAddSubscriptionStep);
    if (app.addSubscriptionStep) blocks.push(app.addSubscriptionStep);
    if (app.additionalAfterAddSubscriptionStep) blocks.push(app.additionalAfterAddSubscriptionStep);
    if (app.connectAndUseStep) blocks.push(app.connectAndUseStep);

    blocks.forEach((s) => {
        const div = document.createElement('div');
        div.className = 'step';
        const title = s.title ? s.title[state.locale] || null : null;
        const text = s.description ? s.description[state.locale] || '' : '';
        div.innerHTML = `${title ? `<h4>${escapeHtml(title)}</h4>` : ''}<p>${escapeHtml(text)}</p>`;
        if (s.buttons) {
            s.buttons.forEach(b => {
                const btn = document.createElement(b.fill ? 'md-filled-tonal-button' : 'md-filled-button');
                btn.innerHTML = `<md-icon slot="icon">open_in_new</md-icon>${escapeHtml(b.label ? b.label[state.locale] || 'Open' : 'Open')}`;
                btn.className = 'mt6';
                btn.addEventListener('click', () => {
                    if (b.deepLink) {
                        const link = buildDeepLink(app);
                        openLink(link);
                    } else if (b.url) {
                        openLink(b.url);
                    }
                });
                div.appendChild(btn);
            });
        }
        host.appendChild(div);
    });

    (dlg as any).open = true;
}

export function buildDeepLink(app: PlatformApp): string {
    const sub = state.panel?.response?.subscriptionUrl ?? '';
    // if (app.id === 'happ') {
    //     const crypto = state.panel?.response?;
    //     if (crypto) return crypto;
    // }
    const encoded = app.isNeedBase64Encoding
        ? btoa(unescape(encodeURIComponent(sub)))
        : encodeURIComponent(sub);
    return (app.urlScheme || '') + encoded;
}

export function renderLinks() {
    const main = state.panel?.response?.subscriptionUrl ?? '';
    byId('copyMainLinkBtn')?.addEventListener('click', async () => {
        if (navigator.clipboard && main) {
            await navigator.clipboard.writeText(main);
            toast('Copied');
        } else {
            toast('No link');
        }
    });
    byId('qrMainLinkBtn')?.addEventListener('click', () => {
        if (main) void showQR(main); else toast('No link');
    });
}

export async function showQR(text: string) {
    const dlg = byId('qrDialog') as (HTMLElement & { open: boolean }) | null;
    const canvas = byId<HTMLCanvasElement>('qrCanvas');
    if (!dlg || !canvas) return;
    (dlg as any).open = true;
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    try {
        await QRCode.toCanvas(canvas, text, {width: 256, margin: 1});
    } catch (e) {
        console.error(e);
        const m = document.createElement('div');
        m.className = 'muted';
        m.textContent = 'Failed to render QR';
        canvas.replaceWith(m);
    }
}

export async function showLanguageDialog(): Promise<void> {
    const dlg = byId('languageDialog') as (HTMLElement & { open: boolean }) | null;
    if (!dlg) return;
    (dlg as any).show();
}

export async function initApp() {
    renderSkeletons();
    state.config = await loadConfig();
    applyBranding(state.config);
    await buildTabs(state.config);
    renderApps();
    renderLinks();
    clearSkeletons();

    byId('stepsClose')?.addEventListener('click', () => {
        const dialog = byId('stepsDialog') as any;
        dialog?.close();
    });

    byId('qrClose')?.addEventListener('click', () => {
        const dialog = byId('qrDialog') as any;
        dialog?.close();
    });

    byId('languageClose')?.addEventListener('click', () => {
        const dialog = byId('languageDialog') as any;
        dialog?.close();
    });

    state.loading = false;
}

