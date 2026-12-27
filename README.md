# SheltNet Apps Page

Subscription page and platform-specific application catalog for SheltNet.

## Features

- Standalone and Telegram Mini App support
- Subscription links and QR codes
- Platform-specific installation instructions
- Light and dark themes
- Localization

## Stack

TypeScript, Vite, Material 3, Telegram WebApp SDK, Nginx, Docker.

## Configuration

The fallback application catalog is defined in `public/app-config.json`. The page also supports server-provided state through `__STATE__`.

## Docker Compose

```bash
cp .env.example .env
docker compose up -d --pull always
```

### Local image

```bash
docker build -t apps-page:local .
IMAGE=apps-page:local docker compose up -d --pull never
```

The page is available at `http://localhost:8080` by default.

## Local Development

```bash
npm ci
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## License

[SheltNet Personal Use License 1.0](LICENSE).
