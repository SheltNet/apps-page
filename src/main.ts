import {initApp} from './app';
import {applyThemeFromMode, initTelegramBinding, setupSystemWatcher} from './theme';
import {setupTelegram} from "./telegram.ts";
import eruda from 'eruda';

async function bootstrap() {
    eruda.init();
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