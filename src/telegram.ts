import {retrieveRawInitData} from '@telegram-apps/sdk'
import axios from "axios";

export async function setupTelegram() {
    const initDataRaw = retrieveRawInitData();

    try {
        const userResponse = await axios.get('http://192.168.1.152:3000',
            {headers: {"Authorization": `tma ${initDataRaw}`}});

        const data = userResponse.data;
        const user = data.user;

        console.log(user);
    } catch (e) {
        console.error(e);
    }
}