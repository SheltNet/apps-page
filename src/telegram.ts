import {postEvent, retrieveRawInitData} from '@telegram-apps/sdk'
import axios from "axios";
import {isTelegram, setTelegramUser} from "./utils.ts";
import {state} from "./app.ts";

export async function setupTelegram() {
    if (!isTelegram()) return;

    postEvent('web_app_setup_swipe_behavior', {allow_vertical_swipe: false})

    await loadTelegramUser();
}

async function loadTelegramUser() {
    const initDataRaw = retrieveRawInitData();
    console.log('initDataRaw', initDataRaw)

    try {
        const userResponse = await axios.get(
            import.meta.env.VITE_BRIDGE_URL,
            {headers: {"Authorization": `tma ${initDataRaw}`}}
        );
        console.log('userResponse', userResponse);

        const subResponse = await axios.get(
            `${import.meta.env.VITE_BRIDGE_URL}/sub`,
            {headers: {"Authorization": `tma ${initDataRaw}`}}
        );
        console.log(subResponse);

        state.panel = {subscriptionUrl: subResponse.data};

        const data = userResponse.data;
        const user = data.user;
        setTelegramUser(user);
    } catch (e) {
        console.error(e);
    }
}