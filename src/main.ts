import {initApp} from './app';
import {applyThemeFromMode, hookThemeToggle, initTelegramBinding, setupSystemWatcher} from './theme';

async function bootstrap() {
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