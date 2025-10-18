import {postEvent} from '@telegram-apps/sdk'
import {isTelegram} from "./utils.ts";

export async function setupTelegram() {
    if (!isTelegram()) return;
    postEvent('web_app_setup_swipe_behavior', {allow_vertical_swipe: false})
}