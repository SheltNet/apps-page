# Apps Page

Telegram Mini App for showing subscription info and platform-specific app links.

## Stack
- Vite
- TypeScript
- Material Web / Material 3
- Telegram WebApp SDK
- QR code generation

## Features
- Reads app state from inline `__STATE__` or falls back to `public/app-config.json`
- Shows branding, subscription details, and app cards
- Supports locale switching via `public/lang/*.json`
- Uses a custom Material 3 segmented control for platform selection
- Supports Telegram actions like open link, copy link, QR code, and steps dialog
- Applies theme early in `index.html` to avoid flash on load

## Scripts
```bash
npm install
npm run dev
npm run build
npm run preview
```

## Project Layout
- `index.html` - app shell, early theme bootstrap, Telegram SDK
- `src/main.ts` - bootstrap entry point
- `src/app.ts` - config loading, branding, platform UI, dialogs, app rendering
- `src/theme.ts` - theme mode handling and Telegram/system binding
- `src/language.ts` - locale loading and translation hooks
- `src/telegram.ts` - Telegram WebApp setup and bindings
- `src/utils.ts` - shared DOM, formatting, and Telegram helpers
- `src/models.ts` - app data types
- `public/app-config.json` - fallback app configuration
- `public/lang/*.json` - translations

## Notes
- The app is designed to run inside Telegram, but falls back gracefully outside it.
- `npm run build` must pass TypeScript checks before bundling.
- The segmented control is custom because the Material chip implementation was too fragile for the desired animation and layout.
