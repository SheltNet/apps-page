import {isTelegram} from "./utils.ts";
import {postEvent} from "@tma.js/bridge";
import {setTelegramUser} from "./utils.ts";

export async function setupTelegram() {
    if (!isTelegram()) return;

    setTelegramUser((window as any).Telegram?.WebApp?.initDataUnsafe?.user ?? null);
    postEvent('web_app_setup_swipe_behavior', {allow_vertical_swipe: false});
}
