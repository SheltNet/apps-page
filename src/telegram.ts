import {getTelegramWebApp, isTelegram, setTelegramUser} from "./utils.ts";

export async function setupTelegram() {
    if (!isTelegram()) return;

    const webApp = getTelegramWebApp();
    setTelegramUser(webApp?.initDataUnsafe?.user ?? null);
    webApp?.setupSwipeBehavior?.({allow_vertical_swipe: false});
}
