# SheltNet Apps Page

Subscription frontend and platform-specific application catalog for SheltNet.

## Features

- Subscription links and QR codes
- Platform-specific installation instructions
- Light and dark themes
- Localization
- Telegram Mini App integration

## Stack

TypeScript, Vite, Material 3.

## Configuration

The fallback application catalog is defined in `public/app-config.json`. The page also supports server-provided state through `__STATE__`.

## Development

```bash
npm ci
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

Production artifacts are generated in `dist/` and can be served by external adapters.

## License

[SheltNet Personal Use License 1.0](LICENSE).
