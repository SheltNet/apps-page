import '@material/web/all.js';
import QRCode from 'qrcode';
import {byId, escapeHtml, isTelegram, openLink, qsa, toast} from './utils';
import {addOnLocaleChangedListener, hookContentLoader} from "./language.ts";
import {MdDialog} from "@material/web/all";
import type {AppState, PlatformApp, RootConfig, Step} from "./models.ts";
import {getAppButtonStyle, hookThemeToggle} from "./theme.ts";

export const defaultLocale = 'en';
export const supportedLocales = ['en', 'ru'];

export const state: AppState = {
    config: null,
    platformKeys: [],
    currentPlatform: null,
    panel: null,
    loading: true,
    locale: defaultLocale,
    translations: {},

    string(key: string): string | null {
        return this.translations[key];
    }
};

export async function loadConfig(): Promise<RootConfig | null> {
    try {
        // state.panel = {
        //     response: {
        //         subscriptionUrl: 'https://shelt.mlgt.ru/api/v1/sub/{}'
        //     }
        // }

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

    const brandActions = byId("brand-actions");
    if (!brandActions) return;

    if (!isTelegram() && !byId('themeBtn')) {
        const themeBtn = document.createElement('md-icon-button');
        themeBtn.classList.add('pressable');
        themeBtn.id = 'themeBtn';
        themeBtn.innerHTML = '<md-icon>brightness_auto</md-icon>';
        brandActions.appendChild(themeBtn);
    }

    if (!isTelegram() && !byId("langBtn")) {
        const langBtn = document.createElement('md-icon-button');
        langBtn.classList.add('pressable');
        langBtn.id = "langBtn";
        langBtn.innerHTML = '<md-icon>language</md-icon>';
        langBtn.addEventListener('click', () => void showLanguageDialog());
        brandActions.appendChild(langBtn);
    }

    if (!byId("supportBtn")) {
        const support = document.createElement('md-filled-tonal-button');
        support.classList.add('pressable');
        support.id = "supportBtn";
        support.hasIcon = true;
        support.innerHTML = `<md-icon slot="icon">support_agent</md-icon>${state.string('support')}`;
        support.addEventListener('click', () => openLink(b.supportUrl!));
        brandActions.appendChild(support);
    }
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
                iconElement.innerHTML = icon;
                platform.removeChild(platform.firstChild!);
                platform.appendChild(iconElement);
            }
        }
        platform.addEventListener('click', () => {
            const icon = cfg.platforms[k].icon || null;

            if (icon) {
                const iconElement = document.createElement('md-icon');
                iconElement.setAttribute('slot', 'selected-icon');
                iconElement.innerHTML = icon;
                platform.removeChild(platform.firstChild!);
                platform.appendChild(iconElement);
            }

            if (state.currentPlatform === k) {
                platform.setAttribute('selected', '');
                return;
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
    const map: Record<string, string> = {};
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
                    const b1 = document.createElement(getAppButtonStyle(b.style));
                    b1.setAttribute('data-action', 'install');
                    b1.innerHTML = `<md-icon slot="icon">${b.icon || 'download'}</md-icon> ${b.label?.[state.locale] || state.string('download')}`;
                    b1.addEventListener('click', () => openLink(b.url!));
                    actions.appendChild(b1);
                });
            }

            if (app.addSubscriptionStep) {
                const b2 = document.createElement(getAppButtonStyle('filled'));
                b2.setAttribute('data-action', 'add');
                b2.innerHTML = `<md-icon slot="icon">add_link</md-icon>${state.string('add-subscription')}`;
                b2.addEventListener('click', () => {
                    const link = buildDeepLink(app);
                    openLink(link);
                });
                actions.appendChild(b2);
            }

            const b3 = document.createElement('md-outlined-button');
            b3.setAttribute('data-action', 'steps');
            b3.innerHTML = `<md-icon slot="icon">menu_book</md-icon>${state.string('steps')}`;
            b3.addEventListener('click', () => void openSteps(app));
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

export async function openSteps(app: PlatformApp) {
    const dlg = byId('stepsDialog') as MdDialog;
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
                const btn = document.createElement(getAppButtonStyle(b.style));
                btn.innerHTML = `<md-icon slot="icon">open_in_new</md-icon>${escapeHtml(b.label?.[state.locale] || state.string('open'))}`;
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

    await dlg.show()
}

export function buildDeepLink(app: PlatformApp): string {
    const sub = state.panel?.response?.subscriptionUrl ?? '';
    const encoded = app.isNeedBase64Encoding
        ? btoa(unescape(encodeURIComponent(sub)))
        : encodeURIComponent(sub);
    return (app.urlScheme || '') + encoded;
}

export function renderLinks() {
    const subscriptionUrl = state.panel?.response?.subscriptionUrl;
    if (!subscriptionUrl) {
        byId('linksSection')?.remove();
        return;
    }

    byId('copyMainLinkBtn')?.addEventListener('click', async () => {
        if (navigator.clipboard && subscriptionUrl) {
            await navigator.clipboard.writeText(subscriptionUrl);
            toast('Copied');
        } else {
            toast('No link');
        }
    });
    byId('qrMainLinkBtn')?.addEventListener('click', () => {
        if (subscriptionUrl) void showQR(subscriptionUrl);
        else toast('No link');
    });
}

export async function showQR(text: string) {
    const dlg = byId('qrDialog') as MdDialog;
    const canvas = byId<HTMLCanvasElement>('qrCanvas');
    if (!dlg || !canvas) return;
    await dlg.show();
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
    const dlg = byId('languageDialog') as MdDialog;
    if (!dlg) return;
    await dlg.show();
}

export async function initApp() {
    renderSkeletons();
    await hookContentLoader();
    addOnLocaleChangedListener(() => {
        renderApps();
        applyBranding(state.config);
    });
    state.config = await loadConfig();
    applyBranding(state.config);
    hookThemeToggle();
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

