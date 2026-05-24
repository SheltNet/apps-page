import {isTelegram} from "./utils.ts";
import {postEvent} from "@tma.js/bridge";

export async function setupTelegram() {
    if (!isTelegram()) return;
    postEvent('web_app_setup_swipe_behavior', {allow_vertical_swipe: false})
}