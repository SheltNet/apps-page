import {initApp} from './app';
import {applyThemeFromMode, initTelegramBinding, setupSystemWatcher} from './theme';
import {setupTelegram} from "./telegram.ts";

async function bootstrap() {
    initTelegramBinding();
    await setupTelegram();
    setupSystemWatcher();
    applyThemeFromMode();
    await initApp();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        void bootstrap();
    });
} else {
    void bootstrap();
}