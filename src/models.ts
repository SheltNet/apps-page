export type AppButtonStyle = 'filled' | 'tonal' | 'outlined' | 'elevated';

export interface AppButton {
    label?: Record<string, string>;
    url?: string;
    style?: AppButtonStyle;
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

export interface AppState {
    config: RootConfig | null;
    platformKeys: string[];
    currentPlatform: string | null;
    panel: Panel | null;
    loading: boolean;
    locale: string;
    translations: Record<string, string>;

    string(key: string): string | null;
}