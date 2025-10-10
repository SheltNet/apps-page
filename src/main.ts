import {initApp} from './app';
import {applyThemeFromMode, hookThemeToggle, initTelegramBinding, setupSystemWatcher} from './theme';
import {setupLanguage} from "./language.ts";

async function bootstrap() {
    setupLanguage();
    initTelegramBinding();
    setupSystemWatcher();
    applyThemeFromMode();
    hookThemeToggle();
    await initApp();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        void bootstrap();
    });
} else {
    void bootstrap();
}