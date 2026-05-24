import {initializeState, initApp} from './app';
import {applyPrimaryColor, applyThemeFromMode, initTelegramBinding, setupSystemWatcher} from './theme';
import {setupTelegram} from "./telegram.ts";

async function bootstrap() {
    try {
        initTelegramBinding();
        await setupTelegram();
        setupSystemWatcher();
        applyThemeFromMode();
        applyPrimaryColor();
        await initializeState();
        await initApp();
    } finally {
        document.documentElement.setAttribute('data-app-ready', 'true');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        void bootstrap();
    });
} else {
    void bootstrap();
}
