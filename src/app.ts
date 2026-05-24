import {
    byId,
    copyTextToClipboard,
    escapeHtml,
    formatReadableBytes,
    getCssVar,
    isTelegram,
    openLink,
    openTelegramLink,
    telegramUser,
    toast,
} from './utils';
import {addOnLocaleChangedListener, hookContentLoader} from './language.ts';
import {
    type AppState,
    type Platform,
    type PlatformApp,
    type Step,
    type UserInfo,
    UserStatus,
} from './models.ts';
import {
    getAppButtonStyle,
    getThemeSelection,
    hookThemeToggle,
    setThemeSelection,
    updateThemeToggleIcon,
} from './theme.ts';
import QRCodeStyling from 'qr-code-styling';

declare global {
    // noinspection JSUnusedGlobalSymbols
    interface Window {
        __STATE__?: AppState;
    }
}

export let state: AppState = createInitialState();

const DIALOG_ANIMATION_MS = 110;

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

type SubscriptionStatusTone = 'active' | 'warning' | 'expired' | 'disabled' | 'neutral';

type TrafficSnapshot = {
    download: number;
    upload: number;
    total: number;
    quota: number | null;
    hasTraffic: boolean;
    downloadShare: number;
    uploadShare: number;
    progress: number | null;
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

export function string(key: string): string {
    return state.translations[key] ?? '';
}

function icon(name: string): string {
    return `<span class="material-symbols-rounded" aria-hidden="true">${escapeHtml(name)}</span>`;
}

function createButton(className: string, html: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.innerHTML = html;
    return button;
}

function showDialog(dialog: HTMLDialogElement): void {
    dialog.classList.remove('is-closing');
    dialog.classList.remove('is-visible');
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => dialog.classList.add('is-visible'));
}

function closeDialog(dialog: HTMLDialogElement): void {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    dialog.classList.add('is-closing');
    dialog.classList.remove('is-visible');
    window.setTimeout(() => {
        dialog.classList.remove('is-closing');
        dialog.classList.remove('is-visible');
        dialog.close();
    }, DIALOG_ANIMATION_MS);
}

function setupDialogAnimations(): void {
    document.querySelectorAll<HTMLDialogElement>('dialog').forEach((dialog) => {
        dialog.addEventListener('cancel', (event) => {
            event.preventDefault();
            closeDialog(dialog);
        });
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) closeDialog(dialog);
        });
    });
}

function getPlatformGuess(platformKeys: string[]): string {
    const ua = navigator.userAgent.toLowerCase();
    const guess = ua.includes('android') ? 'android'
        : (ua.includes('iphone') || ua.includes('ipad')) ? 'ios'
            : ua.includes('mac') ? 'macos'
                : ua.includes('win') ? 'windows'
                    : ua.includes('linux') ? 'linux'
                        : platformKeys[0];

    return platformKeys.includes(guess) ? guess : platformKeys[0];
}

function resolvePlatformKey(platformKeys: string[], saved: string): string | null {
    if (!platformKeys.length) return null;
    if (platformKeys.includes(saved)) return saved;
    return getPlatformGuess(platformKeys);
}

export function readState(id = '__STATE__'): AppState | null {
    const el = document.getElementById(id);
    if (!el) return null;

    try {
        const data: AppState = JSON.parse(el.textContent || 'null');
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

function applyBranding(): void {
    const title = byId('brand-title');
    if (title) title.textContent = state.branding.name || 'Apps';

    const img = byId<HTMLImageElement>('brandLogo');
    if (img) {
        if (state.branding.logo) {
            img.src = state.branding.logo;
            img.hidden = false;
        } else {
            img.hidden = true;
        }
    }

    const support = byId<HTMLButtonElement>('supportBtn');
    if (support) {
        const hasSupport = Boolean(state.branding.supportUrl);
        support.hidden = !hasSupport;
        support.disabled = !hasSupport;
        support.setAttribute('aria-label', string('support') || 'Support');
        support.title = string('support') || 'Support';
        support.onclick = hasSupport ? () => openTelegramLink(state.branding.supportUrl!) : null;
        support.innerHTML = icon('support_agent');
    }

    syncActionLabels();
    updateThemeToggleIcon();
}

function syncActionLabels(): void {
    const themeBtn = byId<HTMLButtonElement>('themeBtn');
    if (themeBtn) {
        const label = string('action-theme') || 'Theme';
        themeBtn.title = label;
        themeBtn.setAttribute('aria-label', label);
    }

    const langBtn = byId<HTMLButtonElement>('langBtn');
    if (langBtn) {
        const label = string('dialog-language-title') || 'Language';
        langBtn.title = label;
        langBtn.setAttribute('aria-label', label);
    }

    const copyBtn = byId<HTMLButtonElement>('copyMainLinkBtn');
    if (copyBtn) {
        const label = string('action-copy-link') || 'Copy';
        copyBtn.title = label;
        copyBtn.setAttribute('aria-label', label);
    }

    const qrBtn = byId<HTMLButtonElement>('qrMainLinkBtn');
    if (qrBtn) {
        const label = string('action-show-qr') || 'QR';
        qrBtn.title = label;
        qrBtn.setAttribute('aria-label', label);
    }
}

function getLocalePrefix(locale: string): 'ru' | 'en' {
    return locale.startsWith('ru') ? 'ru' : 'en';
}

function formatBytes(value: number): string {
    const locale = getLocalePrefix(state.locale);
    return formatReadableBytes(value, locale);
}

function formatDateTime(value: number): string {
    return new Intl.DateTimeFormat(getLocalePrefix(state.locale) === 'ru' ? 'ru-RU' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function normalizeUserStatus(status?: string): UserStatus | 'UNKNOWN' {
    if (!status) return 'UNKNOWN';
    return Object.values(UserStatus).includes(status as UserStatus) ? status as UserStatus : 'UNKNOWN';
}

function getUserDisplayName(): string {
    const user = state.user;
    const telegram = telegramUser;
    const candidates = [
        user?.title,
        telegram ? [telegram.first_name, telegram.last_name].filter(Boolean).join(' ').trim() : '',
        telegram?.username ? `@${telegram.username}` : '',
        user?.telegramId ? `Telegram ID ${user.telegramId}` : '',
        user?.id ? `ID ${user.id}` : '',
    ];

    return candidates.find((value) => Boolean(value && value.trim()))?.trim() || string('user-unknown') || 'Unknown user';
}

function getSubscriptionStatusMeta(): { label: string; tone: SubscriptionStatusTone; subtitle: string } {
    const user = state.user;
    const status = normalizeUserStatus(user?.status);
    const expiredAt = user?.expiredAt;
    const now = Date.now();
    const isPastDue = typeof expiredAt === 'number' && expiredAt > 0 && expiredAt <= now;

    if (status === 'UNKNOWN') {
        return {label: string('status-unknown') || 'Unknown', tone: 'neutral', subtitle: ''};
    }

    if (status === UserStatus.NOT_REGISTERED) {
        return {label: string('status-not-registered') || 'Not registered', tone: 'disabled', subtitle: ''};
    }

    if (status === UserStatus.DISABLED) {
        return {label: string('status-disabled') || 'Disabled', tone: 'disabled', subtitle: ''};
    }

    if (status === UserStatus.EXPIRED || isPastDue) {
        const subtitle = expiredAt ? `${string('status-expired-at') || 'Expired at'} ${formatDateTime(expiredAt)}` : '';
        return {label: string('status-expired') || 'Expired', tone: 'expired', subtitle};
    }

    if (status === UserStatus.EXHAUSTED) {
        return {label: string('status-exhausted') || 'Traffic exhausted', tone: 'warning', subtitle: ''};
    }

    return {label: string('status-active') || 'Active', tone: 'active', subtitle: expiredAt ? `${string('status-expires-at') || 'Expires at'} ${formatDateTime(expiredAt)}` : ''};
}

function getTrafficSnapshot(): TrafficSnapshot {
    const download = Math.max(0, state.user?.download ?? 0);
    const upload = Math.max(0, state.user?.upload ?? 0);
    const total = download + upload;
    const quota = typeof state.user?.totalTraffic === 'number' && state.user.totalTraffic > 0 ? state.user.totalTraffic : null;
    const hasTraffic = Boolean(total || quota !== null);

    if (quota) {
        const progress = Math.min(total / quota, 1);
        return {
            download,
            upload,
            total,
            quota,
            hasTraffic,
            downloadShare: total > 0 ? download / total : 0,
            uploadShare: total > 0 ? upload / total : 0,
            progress,
        };
    }

    return {
        download,
        upload,
        total,
        quota: null,
        hasTraffic,
        downloadShare: total > 0 ? download / total : 0,
        uploadShare: total > 0 ? upload / total : 0,
        progress: null,
    };
}

function renderSubscriptionCard(): void {
    const userName = byId('userName');
    const statusBadge = byId('subscriptionStatusBadge');
    const statusLine = byId('subscriptionStatusLine');
    const trafficState = byId('trafficState');
    const trafficBar = byId<HTMLElement>('trafficBar');
    const trafficDownload = byId<HTMLElement>('trafficDownload');
    const trafficUpload = byId<HTMLElement>('trafficUpload');
    const trafficDownloadValue = byId('trafficDownloadValue');
    const trafficUploadValue = byId('trafficUploadValue');
    const trafficTotalValue = byId('trafficTotalValue');
    const trafficHint = byId('trafficHint');
    const copyBtn = byId<HTMLButtonElement>('copyMainLinkBtn');
    const qrBtn = byId<HTMLButtonElement>('qrMainLinkBtn');
    const link = state.subscriptionUrl?.trim() || '';

    if (userName) {
        userName.textContent = getUserDisplayName();
    }

    const status = getSubscriptionStatusMeta();
    if (statusBadge) {
        statusBadge.textContent = status.label;
        statusBadge.className = `badge badge-${status.tone}`;
    }

    if (statusLine) {
        statusLine.textContent = status.subtitle;
        statusLine.hidden = !statusLine.textContent;
    }

    const traffic = getTrafficSnapshot();
    if (trafficState) {
        trafficState.hidden = !traffic.hasTraffic;
    }

    if (trafficBar) {
        trafficBar.classList.toggle('is-empty', !traffic.hasTraffic);
    }

    if (trafficDownload) {
        const downloadWidth = traffic.quota ? (traffic.download / traffic.quota) * 100 : traffic.downloadShare * 100;
        trafficDownload.style.width = traffic.download > 0 ? `${Math.min(100, downloadWidth)}%` : '0%';
        trafficDownload.hidden = traffic.download <= 0;
    }

    if (trafficUpload) {
        const uploadWidth = traffic.quota ? (traffic.upload / traffic.quota) * 100 : traffic.uploadShare * 100;
        const remainingWidth = traffic.quota ? Math.max(0, 100 - (traffic.download / traffic.quota) * 100) : 100;
        trafficUpload.style.width = traffic.upload > 0 ? `${Math.min(remainingWidth, uploadWidth)}%` : '0%';
        trafficUpload.hidden = traffic.upload <= 0;
    }

    if (trafficDownloadValue) trafficDownloadValue.textContent = formatBytes(traffic.download);
    if (trafficUploadValue) trafficUploadValue.textContent = formatBytes(traffic.upload);
    if (trafficTotalValue) {
        trafficTotalValue.textContent = traffic.quota ? `${formatBytes(traffic.total)} / ${formatBytes(traffic.quota)}` : formatBytes(traffic.total);
    }

    if (trafficHint) {
        trafficHint.textContent = traffic.quota
            ? `${Math.round((traffic.progress ?? 0) * 100)}% ${string('traffic-used') || 'used'}`
            : (traffic.hasTraffic ? (string('traffic-total') || 'Overall traffic') : (string('traffic-empty') || 'No traffic yet'));
    }

    const linkAvailable = Boolean(link);
    if (copyBtn) {
        copyBtn.disabled = !linkAvailable;
        copyBtn.setAttribute('aria-disabled', String(!linkAvailable));
        copyBtn.title = linkAvailable ? (string('action-copy-link') || 'Copy') : (string('subscription-link-missing') || 'Link unavailable');
    }

    if (qrBtn) {
        qrBtn.disabled = !linkAvailable;
        qrBtn.setAttribute('aria-disabled', String(!linkAvailable));
        qrBtn.title = linkAvailable ? (string('action-show-qr') || 'QR') : (string('subscription-link-missing') || 'Link unavailable');
    }
}

export async function buildTabs(): Promise<void> {
    const platformsWrapper = byId('platformsWrapper');
    if (!platformsWrapper) return;

    platformsWrapper.replaceChildren();

    const platforms = document.createElement('div');
    platforms.id = 'platformTabs';
    platforms.className = 'platform-list';
    platformsWrapper.appendChild(platforms);

    if (!state.platforms) return;

    state.platformKeys = Object.keys(state.platforms);
    if (!state.platformKeys.length) return;

    const saved = localStorage.getItem('platform') || '';
    state.currentPlatform = resolvePlatformKey(state.platformKeys, saved);

    const platformButtons: HTMLButtonElement[] = [];

    state.platformKeys.forEach((key) => {
        const platform = document.createElement('button');
        platform.type = 'button';
        platform.className = 'platform-list__item';
        platform.dataset.platform = key;
        platform.setAttribute('aria-pressed', key === state.currentPlatform ? 'true' : 'false');

        const platformIcon = state.platforms[key].icon || null;
        if (platformIcon) {
            const iconElement = document.createElement('span');
            iconElement.className = 'material-symbols-rounded platform-list__icon';
            iconElement.setAttribute('aria-hidden', 'true');
            iconElement.innerHTML = platformIcon;
            platform.appendChild(iconElement);
        }

        const content = document.createElement('span');
        content.className = 'platform-list__label';
        content.textContent = state.platforms[key].name || key;
        platform.appendChild(content);

        const count = document.createElement('span');
        count.className = 'platform-list__count';
        count.textContent = String(state.platforms[key].apps?.length ?? 0);
        platform.appendChild(count);

        platform.classList.toggle('is-selected', key === state.currentPlatform);
        platform.addEventListener('click', () => {
            if (state.currentPlatform === key) return;

            state.currentPlatform = key;
            localStorage.setItem('platform', key);

            platformButtons.forEach((button) => {
                const selected = button.dataset.platform === key;
                button.classList.toggle('is-selected', selected);
                button.setAttribute('aria-pressed', selected ? 'true' : 'false');
            });

            renderApps();
        });

        platformButtons.push(platform);
        platforms.appendChild(platform);
    });
}

export function renderSkeletons(): void {
    const section = byId('appsSection');
    if (!section) return;

    byId('appsSkeletonOverlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'appsSkeletonOverlay';
    overlay.setAttribute('aria-hidden', 'true');

    overlay.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    section.appendChild(overlay);
}

export function clearSkeletons(): void {
    byId('appsSkeletonOverlay')?.remove();
}

function appIconById(id: string): string {
    const map: Record<string, string> = {
        happ: 'shield',
        happ_ios: 'shield',
        happ_desktop: 'shield',
        flclashx: 'rocket_launch',
    };

    return map[id] || 'apps';
}

function hasAppInstructions(app: PlatformApp): boolean {
    return Boolean(
        app.installationStep ||
        app.additionalBeforeAddSubscriptionStep ||
        app.addSubscriptionStep ||
        app.additionalAfterAddSubscriptionStep ||
        app.connectAndUseStep,
    );
}

function getAppStepLabel(step: Step): string {
    if (step.title?.[state.locale]) return step.title[state.locale];

    switch (step.type) {
        case 'install':
            return string('step-install') || 'Install';
        case 'before_subscription':
            return string('step-before-subscription') || 'Before subscription';
        case 'subscription':
            return string('step-subscription') || 'Add subscription';
        case 'after_subscription':
            return string('step-after-subscription') || 'After subscription';
        case 'use':
            return string('step-use') || 'Use';
        default:
            return string('steps') || 'Steps';
    }
}

function renderStepButtons(step: Step, app: PlatformApp): HTMLElement | null {
    const buttons = document.createElement('div');
    buttons.className = 'step-actions';

    const renderedButtons = step.buttons?.filter((button) => Boolean(button.deepLink || button.url)) ?? [];
    if (!renderedButtons.length && step.type !== 'subscription') return null;

    if (step.type === 'subscription') {
        if (!state.subscriptionUrl) return null;

        const btn = createButton(getAppButtonStyle('filled'), `${icon('add_link')} ${escapeHtml(string('add-subscription') || 'Add subscription')}`);
        btn.classList.add('app-action');
        btn.addEventListener('click', () => {
            const link = redirectLink(buildDeepLink(app));
            if (link) openLink(link);
        });
        buttons.appendChild(btn);
        return buttons;
    }

    renderedButtons.forEach((buttonData) => {
        const style = getAppButtonStyle(buttonData.style);
        const iconName = buttonData.icon || (step.type === 'install' ? 'download' : 'open_in_new');
        const label = buttonData.label?.[state.locale] || (step.type === 'install' ? string('download') : string('open'));
        const btn = createButton(style, `${icon(iconName)} ${escapeHtml(label || '')}`);
        btn.classList.add('app-action');
        if (buttonData.deepLink && !state.subscriptionUrl) {
            btn.disabled = true;
        } else {
            btn.addEventListener('click', () => {
                if (buttonData.deepLink) {
                    const link = redirectLink(buildDeepLink(app));
                    if (link) openLink(link);
                } else if (buttonData.url) {
                    openLink(buttonData.url);
                }
            });
        }
        buttons.appendChild(btn);
    });

    return buttons.childElementCount ? buttons : null;
}

function renderAppCard(app: PlatformApp): HTMLElement {
    const card = document.createElement('article');
    card.className = 'app-card';
    if (app.isFeatured) card.classList.add('app-card--featured');

    const head = document.createElement('div');
    head.className = 'app-head';

    const iconBox = document.createElement('div');
    iconBox.className = 'app-icon';

    const appIcon = document.createElement('span');
    appIcon.className = 'material-symbols-rounded';
    appIcon.setAttribute('aria-hidden', 'true');
    appIcon.textContent = appIconById(app.id);
    iconBox.appendChild(appIcon);

    const body = document.createElement('div');
    body.className = 'app-body';

    const name = document.createElement('div');
    name.className = 'app-name';
    name.textContent = app.name;

    const meta = document.createElement('div');
    meta.className = 'app-meta';
    meta.textContent = app.isFeatured ? (string('app-featured') || 'Recommended') : (string('app-available') || 'Available');

    body.append(name, meta);
    head.append(iconBox, body);
    card.appendChild(head);

    const actions = document.createElement('div');
    actions.className = 'app-actions';

    const installButtons = app.installationStep?.buttons?.filter((button) => Boolean(button.url)) ?? [];
    if (installButtons.length) {
        installButtons.forEach((buttonData) => {
            const style = getAppButtonStyle(buttonData.style);
            const iconName = buttonData.icon || 'download';
            const label = buttonData.label?.[state.locale] || string('download') || 'Download';
            const btn = createButton(style, `${icon(iconName)} ${escapeHtml(label)}`);
            btn.classList.add('app-action');
            btn.addEventListener('click', () => openLink(buttonData.url!));
            actions.appendChild(btn);
        });
    }

    if (state.subscriptionUrl && app.addSubscriptionStep) {
        const addBtn = createButton(getAppButtonStyle('filled'), `${icon('add_link')} ${escapeHtml(string('add-subscription') || 'Add subscription')}`);
        addBtn.classList.add('app-action');
        addBtn.addEventListener('click', () => {
            const link = redirectLink(buildDeepLink(app));
            if (link) openLink(link);
        });
        actions.appendChild(addBtn);
    }

    if (hasAppInstructions(app)) {
        const stepsBtn = createButton('btn btn-text', `${icon('menu_book')} ${escapeHtml(string('steps') || 'Steps')}`);
        stepsBtn.classList.add('app-action');
        stepsBtn.addEventListener('click', () => void openSteps(app));
        actions.appendChild(stepsBtn);
    }

    if (actions.childElementCount) {
        card.appendChild(actions);
    }

    return card;
}

export function renderApps(): void {
    const grid = byId('appsGrid');
    if (!grid) return;

    if (!state.platforms || !state.platformKeys.length) {
        grid.innerHTML = `<div class="empty-state">${escapeHtml(string('platforms-empty') || 'No platforms found.')}</div>`;
        return;
    }

    const platformKey = state.currentPlatform && state.platforms[state.currentPlatform] ? state.currentPlatform : state.platformKeys[0];
    const platform = state.platforms[platformKey];
    const apps = platform?.apps ?? [];

    if (!apps.length) {
        const platformName = platform?.name ? ` ${string('for') || 'for'} ${platform.name}` : '';
        grid.innerHTML = `<div class="empty-state">${escapeHtml((string('platform-no-apps') || 'No apps available') + platformName)}</div>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    apps.forEach((app) => {
        fragment.appendChild(renderAppCard(app));
    });

    grid.replaceChildren(fragment);
}

function renderStepBlock(step: Step, app: PlatformApp): HTMLElement | null {
    const block = document.createElement('div');
    block.className = 'step';

    const title = document.createElement('h4');
    title.textContent = getAppStepLabel(step);
    block.appendChild(title);

    const text = step.description?.[state.locale]?.trim();
    if (text) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        block.appendChild(paragraph);
    }

    const buttons = renderStepButtons(step, app);
    if (buttons) {
        block.appendChild(buttons);
    }

    if (!block.childElementCount) return null;
    return block;
}

export async function openSteps(app: PlatformApp): Promise<void> {
    const dlg = byId('stepsDialog') as HTMLDialogElement;
    const titleEl = byId('stepsTitle');
    const host = byId('stepsContent');
    if (!dlg || !titleEl || !host) return;

    titleEl.textContent = `${string('dialog-steps-title') || 'Setup steps'}: ${app.name}`;
    host.innerHTML = '';

    const blocks: Step[] = [];

    if (app.installationStep) blocks.push({...app.installationStep, type: 'install'});
    if (app.additionalBeforeAddSubscriptionStep) blocks.push({...app.additionalBeforeAddSubscriptionStep, type: 'before_subscription'});
    if (app.addSubscriptionStep) blocks.push({...app.addSubscriptionStep, type: 'subscription'});
    if (app.additionalAfterAddSubscriptionStep) blocks.push({...app.additionalAfterAddSubscriptionStep, type: 'after_subscription'});
    if (app.connectAndUseStep) blocks.push({...app.connectAndUseStep, type: 'use'});

    blocks.forEach((step) => {
        const block = renderStepBlock(step, app);
        if (block) host.appendChild(block);
    });

    if (!host.childElementCount) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = string('steps-empty') || 'No instructions available.';
        host.appendChild(empty);
    }

    showDialog(dlg);
}

export function redirectLink(link: string): string {
    if (!link) return '';
    const url = new URL('/redirect/', window.location.origin);
    url.searchParams.set('redirectUrl', link);
    return url.toString();
}

export function buildDeepLink(app: PlatformApp): string {
    const subscriptionUrl = state.subscriptionUrl || '';
    if (!subscriptionUrl) return '';

    if (app.isNeedBase64Encoding) {
        return (app.urlScheme || '') + btoa(subscriptionUrl);
    }

    return (app.urlScheme || '') + encodeURIComponent(subscriptionUrl);
}

export function renderLinks(): void {
    renderSubscriptionCard();
}

export async function showQR(text: string): Promise<void> {
    const dlg = byId('qrDialog') as HTMLDialogElement;
    const canvas = byId<HTMLElement>('canvasContainer');
    if (!dlg || !canvas) return;

    if (!text) {
        toast(string('subscription-link-missing') || 'Link unavailable');
        return;
    }

    canvas.innerHTML = '';

    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    try {
        const qrCode = new QRCodeStyling({
            width: 256,
            height: 256,
            data: text,
            type: 'canvas',
            cornersSquareOptions: {type: 'extra-rounded'},
            dotsOptions: {
                color: getCssVar('app-primary').trim(),
                type: 'extra-rounded',
            },
            backgroundOptions: {
                color: getCssVar('app-card-bg-strong').trim(),
            },
            margin: 1,
            qrOptions: {
                errorCorrectionLevel: 'H',
            },
        });

        qrCode.append(canvas);
        showDialog(dlg);
    } catch (error) {
        console.error(error);
        canvas.innerHTML = '';
        const message = document.createElement('div');
        message.className = 'empty-state';
        message.textContent = string('qr-render-failed') || 'Failed to render QR';
        canvas.appendChild(message);
        showDialog(dlg);
    }
}

export async function showLanguageDialog(): Promise<void> {
    const dlg = byId('languageDialog') as HTMLDialogElement;
    if (!dlg) return;

    const current = localStorage.getItem('language') || 'system';
    dlg.querySelectorAll<HTMLInputElement>('input[name="language"]').forEach((radio) => {
        radio.checked = radio.value === current;
    });

    showDialog(dlg);
}

export async function showThemeDialog(): Promise<void> {
    const dlg = byId('themeDialog') as HTMLDialogElement;
    if (!dlg) return;

    syncThemeDialogSelection();
    showDialog(dlg);
}

function syncThemeDialogSelection(): void {
    const form = byId('themeForm');
    if (!form) return;

    const selection = getThemeSelection();
    form.querySelectorAll<HTMLInputElement>('input[name="theme"]').forEach((radio) => {
        radio.checked = radio.value === selection;
    });
}

function setupThemeDialog(): void {
    const dlg = byId('themeDialog') as HTMLDialogElement;
    if (!dlg) return;

    const form = byId('themeForm');
    if (!form) return;

    const radios = form.querySelectorAll<HTMLInputElement>('input[name="theme"]');
    if (!radios.length) return;

    syncThemeDialogSelection();

    radios.forEach((radio) => {
        radio.addEventListener('change', () => {
            setThemeSelection(radio.value as 'system' | 'light' | 'dark');
            updateThemeToggleIcon();
            closeDialog(dlg);
        });
    });
}

function bindHeaderActions(): void {
    const themeBtn = byId<HTMLButtonElement>('themeBtn');
    themeBtn?.addEventListener('click', () => void showThemeDialog());

    const langBtn = byId<HTMLButtonElement>('langBtn');
    langBtn?.addEventListener('click', () => void showLanguageDialog());

    const supportBtn = byId<HTMLButtonElement>('supportBtn');
    if (supportBtn && state.branding.supportUrl) {
        supportBtn.onclick = () => openTelegramLink(state.branding.supportUrl!);
    }
}

function bindSubscriptionActions(): void {
    const subscriptionUrl = state.subscriptionUrl?.trim() || '';

    const copyBtn = byId<HTMLButtonElement>('copyMainLinkBtn');
    if (copyBtn) {
        copyBtn.onclick = async () => {
            if (!subscriptionUrl) {
                toast(string('subscription-link-missing') || 'Link unavailable');
                return;
            }

            const copied = await copyTextToClipboard(subscriptionUrl);
            toast(copied ? (string('copied') || 'Copied') : (string('copy-failed') || 'Copy failed'));
        };
    }

    const qrBtn = byId<HTMLButtonElement>('qrMainLinkBtn');
    if (qrBtn) {
        qrBtn.onclick = () => {
            if (subscriptionUrl) {
                void showQR(subscriptionUrl);
            } else {
                toast(string('subscription-link-missing') || 'Link unavailable');
            }
        };
    }
}

export async function initApp(): Promise<void> {
    renderSkeletons();
    setupDialogAnimations();
    await hookContentLoader();

    if (isTelegram()) {
        try {
            const initDataRaw = (window as Window & { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp?.initData || '';
            if (!initDataRaw) throw new Error('Telegram init data is empty');

            const headers = {Authorization: `tma ${initDataRaw}`};
            await fetch('/auth', {headers});
            const infoResponse = await fetch('/info', {headers});
            if (!infoResponse.ok) throw new Error(`Info request failed: ${infoResponse.status}`);

            const info = await infoResponse.json() as UserInfo;
            state.subscriptionUrl = info.sub;
            state.user = info.user;
        } catch (error) {
            console.error('Telegram bootstrap failed', error);
        }
    }

    const platformKeys = Object.keys(state.platforms || {});
    const saved = localStorage.getItem('platform') || '';

    state.platformKeys = platformKeys;
    state.currentPlatform = resolvePlatformKey(platformKeys, saved);

    addOnLocaleChangedListener(() => {
        applyBranding();
        renderLinks();
        renderApps();
    });

    applyBranding();
    hookThemeToggle();
    setupThemeDialog();
    bindHeaderActions();

    await buildTabs();
    renderApps();
    renderLinks();
    bindSubscriptionActions();
    clearSkeletons();

    byId('stepsClose')?.addEventListener('click', () => {
        const dialog = byId('stepsDialog') as HTMLDialogElement;
        if (dialog) closeDialog(dialog);
    });

    byId('qrClose')?.addEventListener('click', () => {
        const dialog = byId('qrDialog') as HTMLDialogElement;
        if (dialog) closeDialog(dialog);
    });

    byId('languageClose')?.addEventListener('click', () => {
        const dialog = byId('languageDialog') as HTMLDialogElement;
        if (dialog) closeDialog(dialog);
    });

    byId('themeClose')?.addEventListener('click', () => {
        const dialog = byId('themeDialog') as HTMLDialogElement;
        if (dialog) closeDialog(dialog);
    });

    state.loading = false;
}
