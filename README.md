# Shelt Subscription Page (Vite + TS + Material 3)

## Quick start
```bash
npm i
npm run dev
```
Open the URL Vite prints (default http://localhost:5173).

## Build
```bash
npm run build
npm run preview
```

## Structure
- `public/index.html` – entry HTML (loads Telegram SDK and /src/main.ts)
- `public/styles.css` – Material 3 tokens + layout
- `public/app-config.json` – your config (copied from your project if found)
- `src/utils.ts` – helpers (DOM, Telegram/openLink, toast)
- `src/theme.ts` – auto theme (Telegram → system), toggle auto/light/dark
- `src/app.ts` – config/branding, tabs/apps, steps dialog, QR (no MainButton)
- `src/main.ts` – bootstrap

## Notes
- `@material/web` and `qrcode` are used from npm.
- No default panel/config is bundled: if `app-config.json` is missing you'll see "No config found." gracefully.
