import '@material/web/button/elevated-button.js';
import '@material/web/button/filled-button.js';
import '@material/web/button/filled-tonal-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/button/text-button.js';
import '@material/web/dialog/dialog.js';
import '@material/web/icon/icon.js';
import '@material/web/iconbutton/icon-button.js';
import '@material/web/radio/radio.js';
import {
    byId, diffCalendarDays,
    escapeHtml,
    getExpireTimeFull,
    getMaterialColor, humanReadable,
    isTelegram,
    openLink,
    openTelegramLink,
    toast
} from './utils';
import {addOnLocaleChangedListener, hookContentLoader} from "./language.ts";
import type {MdDialog} from "@material/web/dialog/dialog.js";
import type {MdFilledTonalButton} from "@material/web/button/filled-tonal-button.js";
import {type AppState, type Platform, type PlatformApp, type Step, type UserInfo, UserStatus} from "./models.ts";
import {getAppButtonStyle, hookThemeToggle} from "./theme.ts";
import QRCodeStyling from "qr-code-styling";
import axios from "axios";
import {retrieveRawInitData} from "@tma.js/bridge";

declare global {
    // noinspection JSUnusedGlobalSymbols
    interface Window {
        __STATE__?: AppState;
    }
}

export let state: AppState = createInitialState();
let platformSegmentResizeObserver: ResizeObserver | null = null;
let platformSegmentSyncRaf = 0;

type PublicConfig = {
    branding?: {
        name?: string;
        logo?: string;
        logoUrl?: string;
        supportUrl?: string;
    };
    supportedLocales?: string[];
    defaultLocale?: string;
    platforms?: Record<string, Platform>;
    subscriptionUrl?: string;
    user?: UserInfo['user'];
};

function createInitialState(): AppState {
    return {
        branding: {},
        platforms: {},
        platformKeys: [],
        currentPlatform: null,
        loading: true,
        locale: 'en',
        translations: {},
        supportedLocales: ['en'],
        defaultLocale: 'en',
    };
}

export function string(key: string): string | null {
    return state.translations[key];
}

export function readState(id = "__STATE__"): AppState | null {
    const el = document.getElementById(id);
    if (!el) return null;
    try {
        const data: AppState = JSON.parse(el.textContent || "null");
        el.remove();
        window.__STATE__ = data;
        return data;
    } catch {
        return null;
    }
}

export async function initializeState(): Promise<void> {
    const inlineState = readState();
    if (inlineState) {
        state = {
            ...createInitialState(),
            ...inlineState,
            branding: {
                ...inlineState.branding,
                logo: inlineState.branding?.logo ?? inlineState.branding?.logoUrl,
            },
            supportedLocales: inlineState.supportedLocales?.length ? inlineState.supportedLocales : ['en'],
            defaultLocale: inlineState.defaultLocale || inlineState.supportedLocales?.[0] || 'en',
        };
        return;
    }

    try {
        const response = await fetch('/app-config.json');
        if (!response.ok) return;

        const config = await response.json() as PublicConfig;
        const supportedLocales = config.supportedLocales?.length ? config.supportedLocales : ['en'];
        const defaultLocale = config.defaultLocale || supportedLocales[0] || 'en';

        state = {
            ...createInitialState(),
            branding: {
                name: config.branding?.name,
                logo: config.branding?.logo ?? config.branding?.logoUrl,
                supportUrl: config.branding?.supportUrl,
            },
            platforms: config.platforms ?? {},
            supportedLocales,
            defaultLocale,
            locale: defaultLocale,
            subscriptionUrl: config.subscriptionUrl,
            user: config.user,
        };
    } catch (error) {
        console.warn('Failed to load app config', error);
    }
}

function applyBranding() {
    const b = state.branding;

    const title = byId('brand-title');
    if (title && b.name && isTelegram()) title.textContent = b.name;

    const img = byId<HTMLImageElement>('brandLogo');
    if (img && b.logo && isTelegram()) {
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

    if (!byId("langBtn")) {
        const langBtn = document.createElement('md-icon-button');
        langBtn.classList.add('pressable');
        langBtn.id = "langBtn";
        langBtn.innerHTML = '<md-icon>language</md-icon>';
        langBtn.addEventListener('click', () => void showLanguageDialog());
        brandActions.appendChild(langBtn);
    }

    let support = byId("supportBtn")

    if (!support) {
        if (!isTelegram() || !b.supportUrl) return;
        support = document.createElement('md-filled-tonal-button');
        support.classList.add('pressable');
        support.id = "supportBtn";
        (support as MdFilledTonalButton).hasIcon = true;
        support.innerHTML = `<md-icon slot="icon">support_agent</md-icon> ${string('support')}`;
        support.addEventListener('click', () => openTelegramLink(b.supportUrl!));
        brandActions.appendChild(support);
    } else {
        support.innerHTML = `<md-icon slot="icon">support_agent</md-icon> ${string('support') ?? 'Support'}`;
    }
}

function applySubInfo() {
    const container = byId('subRowsContainer');
    if (!container) return;

    const user = state.user;
    console.log('user', user);

    if (!isTelegram() || !user) {
        container.remove();
        return;
    }

    const rows: Record<string, string> = {};
    if (user.title) {
        rows[string('info-username')!] = user.title;
    }

    rows[string('info-status')!] = user.status;

    if (user.expiredAt) {
        rows[string('info-expires-at')!] = getExpireTimeFull(user.expiredAt);

        const daysLeft = diffCalendarDays(new Date(), user.expiredAt);

        // TODO: 03-Nov-25, Danil Nikolaev: full time until
        rows[string('info-time-left')!] = `${daysLeft}`;
    }

    rows[string('info-traffic-used')!] = `${humanReadable(user.upload)} ⬆️` + '<br>' + `${humanReadable(user.download)} ⬇️`;

    console.log('rows', rows);

    for (const k in rows) {
        const v = rows[k];

        const row = document.createElement('div');
        row.classList.add('info-row');

        const label = document.createElement('span');
        label.classList.add('info-label');
        label.textContent = k;

        const value = document.createElement('span');
        value.classList.add('info-value');
        if (k === string('info-status')!) {
            value.classList.add('badge');
            switch(v) {
                case UserStatus.ACTIVE:
                    value.classList.add('badge-active');
                    break;
                case UserStatus.DISABLED:
                    value.classList.add('badge-disabled');
                    break;
                default:
                    value.classList.add('badge-expired');
                    break;
            }
        }
        value.innerHTML = v;

        row.append(label, value);
        container.append(row);
    }
}

export async function buildTabs() {
    const platformsWrapper = byId('platformsWrapper');
    if (!platformsWrapper) return;

    (platformsWrapper as HTMLElement).innerHTML = '';

    platformSegmentResizeObserver?.disconnect();
    platformSegmentResizeObserver = null;

    const platforms = document.createElement('div');
    platforms.id = 'platformTabs';
    platforms.className = 'platform-segmented';
    platformsWrapper.appendChild(platforms);

    const indicator = document.createElement('div');
    indicator.className = 'platform-segmented__indicator';
    platforms.appendChild(indicator);

    if (!state.platforms) return;

    state.platformKeys = Object.keys(state.platforms);
    if (!state.platformKeys.length) return;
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

    const platformButtons: HTMLButtonElement[] = [];

    state.platformKeys.forEach((k) => {
        const platform = document.createElement('button');
        platform.type = 'button';
        platform.className = 'platform-segmented__item';
        platform.dataset.platform = k;
        platform.setAttribute('aria-pressed', k === state.currentPlatform ? 'true' : 'false');
        const icon = state.platforms[k].icon || null;
        if (icon) {
            const iconElement = document.createElement('md-icon');
            iconElement.className = 'platform-segmented__icon';
            iconElement.innerHTML = icon;
            platform.appendChild(iconElement);
        }

        const content = document.createElement('span');
        content.className = 'platform-segmented__label';
        const label = state.platforms[k].name || k;
        content.textContent = label;
        platform.appendChild(content);

        platform.classList.toggle('is-selected', k === state.currentPlatform);
        platform.addEventListener('click', () => {
            if (state.currentPlatform === k) {
                return;
            }

            state.currentPlatform = k;
            localStorage.setItem('platform', k);

            platformButtons.forEach((button) => {
                const selected = button.dataset.platform === k;
                button.classList.toggle('is-selected', selected);
                button.setAttribute('aria-pressed', selected ? 'true' : 'false');
            });

            schedulePlatformSegmentSync(platforms, indicator, platformButtons);

            renderApps();
        });
        platformButtons.push(platform);
        platforms.appendChild(platform);
    });

    const sync = () => schedulePlatformSegmentSync(platforms, indicator, platformButtons);
    if ('ResizeObserver' in window) {
        platformSegmentResizeObserver = new ResizeObserver(sync);
        platformSegmentResizeObserver.observe(platforms);
    }

    sync();
}

function schedulePlatformSegmentSync(control: HTMLElement, indicator: HTMLElement, buttons: HTMLButtonElement[]) {
    if (platformSegmentSyncRaf) {
        cancelAnimationFrame(platformSegmentSyncRaf);
    }

    platformSegmentSyncRaf = requestAnimationFrame(() => {
        platformSegmentSyncRaf = 0;
        const activeButton = buttons.find((button) => button.classList.contains('is-selected')) ?? buttons[0];
        if (!activeButton) return;

        const buttonRect = activeButton.getBoundingClientRect();
        const x = Math.round(activeButton.offsetLeft - control.scrollLeft);
        const y = Math.round(activeButton.offsetTop);
        const w = Math.round(buttonRect.width);
        const h = Math.round(buttonRect.height);

        indicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        indicator.style.width = `${w}px`;
        indicator.style.height = `${h}px`;
        control.classList.add('is-ready');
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

    if (!state.platforms || !state.platformKeys.length) {
        grid.innerHTML = '<div class="muted">No config found.</div>';
        return;
    }

    const p = state.currentPlatform && state.platforms[state.currentPlatform]
        ? state.currentPlatform
        : state.platformKeys[0];
    const stringPlatform = state.platforms[p].name;
    const apps = state.platforms[p]?.apps ?? [];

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

            app.installationStep?.buttons?.forEach((b) => {
                const b1 = document.createElement(getAppButtonStyle(b.style));
                b1.setAttribute('data-action', 'install');
                b1.innerHTML = `<md-icon slot="icon">${b.icon || 'download'}</md-icon> ${b.label?.[state.locale] || string('download')}`;
                b1.addEventListener('click', () => {
                    console.log('jopa', b.url);
                    openLink(b.url!);

                });
                actions.appendChild(b1);
            });

            if (isTelegram() && app.addSubscriptionStep && state.subscriptionUrl) {
                const addSubBtn = document.createElement(getAppButtonStyle('filled'));
                addSubBtn.setAttribute('data-action', 'add');
                addSubBtn.innerHTML = `<md-icon slot="icon">add_link</md-icon>${string('add-subscription')}`;
                addSubBtn.addEventListener('click', () => {
                    const link = redirectLink(buildDeepLink(app));
                    console.log('link', link);
                    openLink(link);
                });
                actions.appendChild(addSubBtn);
            }

            if (isTelegram()) {
                const stepsBtn = document.createElement('md-outlined-button');
                stepsBtn.setAttribute('data-action', 'steps');
                stepsBtn.innerHTML = `<md-icon slot="icon">menu_book</md-icon>${string('steps')}`;
                stepsBtn.addEventListener('click', () => void openSteps(app));
                actions.appendChild(stepsBtn);
            }

            card.appendChild(head);
            card.appendChild(actions);
            grid.appendChild(card);
        });
    };

    doRender();

    const news = Array.from(grid.children) as HTMLElement[];
    if (news.length) {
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

    if (app.installationStep) {
        blocks.push({...app.installationStep, type: "install"});
    }

    if (app.additionalBeforeAddSubscriptionStep) {
        blocks.push({...app.additionalBeforeAddSubscriptionStep, type: "before_subscription"});
    }

    if (isTelegram() && state.subscriptionUrl && app.addSubscriptionStep) {
        blocks.push(
            {
                ...app.addSubscriptionStep,
                buttons: [{deepLink: true}],
                type: "subscription"
            }
        );
    }

    if (app.additionalAfterAddSubscriptionStep) {
        blocks.push({...app.additionalAfterAddSubscriptionStep, type: "after_subscription"});
    }

    if (app.connectAndUseStep) {
        blocks.push({...app.connectAndUseStep, type: 'use'});
    }

    blocks.forEach((s) => {
        const div = document.createElement('div');
        div.className = 'step';

        const title = s.title?.[state.locale] || (
            s.type === 'install' ? string('step-install') :
                s.type === 'subscription' ? string('step-subscription') :
                    s.type === 'use' ? string('step-use') :
                        null
        );

        const text = s.description?.[state.locale] || '';

        div.innerHTML = `${title ? `<h4>${escapeHtml(title)}</h4>` : ''}<p>${escapeHtml(text)}</p>`;
        if (s.buttons) {
            s.buttons.forEach(b => {
                const style = s.type === 'subscription' ? 'filled' : b.style;
                const icon = b.icon || (s.type === 'subscription' ? 'add_link' :
                    s.type === 'install' ? 'download' :
                        'open_in_new');

                const label = b.label?.[state.locale] || (s.type === 'install' ? string('download') :
                    s.type === 'subscription' ? string('add-subscription') :
                        string('open'));

                const btn = document.createElement(getAppButtonStyle(style));
                btn.innerHTML = `<md-icon slot="icon">${icon}</md-icon>${label}`;
                btn.className = 'mt6';
                btn.addEventListener('click', () => {
                    if (b.deepLink) {
                        const link = redirectLink(buildDeepLink(app));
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

export function redirectLink(link: string): string {
    const url = new URL('/redirect/', window.location.origin);
    url.searchParams.set('redirectUrl', link);
    return url.toString();
}

export function buildDeepLink(app: PlatformApp): string {
    const subscriptionUrl = state.subscriptionUrl || '';
    if (app.isNeedBase64Encoding) {
        return (app.urlScheme || '') + btoa(subscriptionUrl);
    }

    return (app.urlScheme || '') + encodeURIComponent(subscriptionUrl);
}

export function renderLinks() {
    const subscriptionUrl = state.subscriptionUrl;
    if (!subscriptionUrl) {
        byId('copyMainLinkBtn')?.setAttribute('hidden', '');
        byId('qrMainLinkBtn')?.setAttribute('hidden', '');
        return;
    }

    byId('copyMainLinkBtn')?.removeAttribute('hidden');
    byId('qrMainLinkBtn')?.removeAttribute('hidden');

    byId('copyMainLinkBtn')?.addEventListener('click', async () => {
        if (subscriptionUrl) {
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(subscriptionUrl);
            } else {
                copyToClipboardTelegram(subscriptionUrl);
            }

            toast(string('copied')!);
        } else {
            toast('No link');
        }
    });
    byId('qrMainLinkBtn')?.addEventListener('click', () => {
        if (subscriptionUrl) void showQR(subscriptionUrl);
        else toast('No link');
    });
}

function copyToClipboardTelegram(text: string) {
    const tempInput = document.createElement("textarea");
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    document.body.removeChild(tempInput);
}

export async function showQR(text: string) {
    const dlg = byId('qrDialog') as MdDialog;
    const canvas = byId<HTMLCanvasElement>('canvasContainer');
    if (!dlg || !canvas) return;

    canvas.innerHTML = '';

    await new Promise((r) => requestAnimationFrame(() => r(null)));
    try {
        const qrCode = new QRCodeStyling({
            width: 256,
            height: 256,
            data: text,
            type: 'canvas',
            cornersSquareOptions: {
                type: "extra-rounded"
            },
            dotsOptions: {
                color: getMaterialColor('primary'),
                type: "extra-rounded"
            },
            backgroundOptions: {
                color: getMaterialColor('surface-container-high'),
            },
            margin: 1,
            qrOptions: {
                errorCorrectionLevel: "H"
            }
        });

        qrCode.append(canvas);
        await dlg.show();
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
    const subInfo = byId('subInfo');
    if (subInfo && !isTelegram()) subInfo.remove();

    renderSkeletons();
    await hookContentLoader();

    if (isTelegram()) {
        try {
            const initDataRaw = retrieveRawInitData();
            console.log('initDataRaw', initDataRaw);
            await axios.get(
                "/auth",
                {headers: {Authorization: `tma ${initDataRaw}`}}
            );
            const infoResponse = await axios.get<UserInfo>(
                `/info`,
                {headers: {Authorization: `tma ${initDataRaw}`}}
            );
            console.log('infoResponse', infoResponse);

            state.subscriptionUrl = infoResponse.data.sub;
            state.user = infoResponse.data.user;
        } catch (error) {
            console.error('Telegram bootstrap failed', error);
        }
    }

    const platformKeys = Object.keys(state.platforms || {});
    const saved = localStorage.getItem('platform') || '';
    const ua = navigator.userAgent.toLowerCase();
    const guess =
        ua.includes('android') ? 'android' :
            (ua.includes('iphone') || ua.includes('ipad')) ? 'ios' :
                ua.includes('mac') ? 'macos' :
                    ua.includes('win') ? 'windows' :
                        ua.includes('linux') ? 'linux' :
                            platformKeys[0];

    const currentPlatform = platformKeys.length
        ? (platformKeys.includes(saved) ? saved :
            (platformKeys.includes(guess) ? guess : platformKeys[0]))
        : null;

    state.platformKeys = platformKeys;
    state.currentPlatform = currentPlatform;

    addOnLocaleChangedListener(() => {
        renderApps();
        applyBranding();
    });
    applyBranding();
    applySubInfo();
    hookThemeToggle();
    await buildTabs();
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

