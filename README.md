# Hushqode

Hushqode is a small, offline web app for two jobs:

1. **Make QR codes** from any text: links, Wi-Fi strings, notes, codes.
2. **Move a short secret between two devices** by pointing their cameras at each other's screens.

There is no account, no server, and no analytics. The app runs entirely in your browser. After the first load it works without any network connection.

## Why local QR transfer?

Sending a password or one-time code through a chat app or email leaves copies on servers you do not control. With Hushqode, the secret goes from one screen to another camera. Nothing is uploaded, and nothing is stored after you clear it.

## Using it

- **Generate**: type or paste text, pick error correction and size, then copy or download the PNG.
- **Send**: type a secret (up to 512 bytes), optionally add a passphrase (8+ characters) to encrypt it, and show the QR on screen. It clears automatically after a timeout or when the tab is hidden.
- **Receive**: allow camera access, scan the QR, enter the passphrase if the code is encrypted, then reveal or copy the result.

Works on phones, tablets, and laptops with a webcam, in both directions.

## How security works

- **Strict Content Security Policy** blocks all network requests from the page (`connect-src 'none'`). The only allowed code is bundled with the app.
- **Encryption**: PBKDF2-HMAC-SHA-256 (600 000 iterations) derives an AES-GCM 256-bit key from your passphrase. Each payload has a fresh random salt and IV. Wrong passphrases and tampering give one generic error.
- **No persistence**: secrets, passphrases, and decoded payloads are never written to storage, URLs, or logs.
- **Short lifecycle**: secrets clear on the clear button, timeout, mode switch, and page hide.
- **Cameras** stop as soon as a code is read, the camera changes, an error occurs, or the view closes.

### Limits

- JavaScript strings cannot be wiped from memory. Clearing is best effort.
- A QR code on screen can be photographed by anyone who can see it. Use a passphrase for anything sensitive.
- Browsers and operating systems may keep caches, screenshots, or clipboard history outside the app's control.

## Development

Requires [Bun](https://bun.sh) 1.4.5 or newer.

```sh
bun install
bun run dev        # local dev server
bun run lint       # ESLint
bun run typecheck  # TypeScript
bun run test       # unit and component tests
bun run build      # static PWA to dist/client
bun run check      # lint, typecheck, test, build
```

Run tests with `bun run test`, not plain `bun test`. The script loads the browser conditions and DOM setup that Solid needs.

### Project layout

- `src/lib/qr/`: QR encoder and decoder adapters.
- `src/lib/crypto/`: payload format, AES-GCM, PBKDF2, wipe helpers.
- `src/lib/camera/`: device list, camera streams, error messages.
- `src/components/`: views and widgets.
- `docs/SPEC.md`: product scope and constraints.

## Deployment

- **GitHub Pages**: `.github/workflows/deploy.yml` builds the stable site at `/hushqode/` and the dev site at `/hushqode/dev/`, then deploys to Pages.
- **Container**: the `Dockerfile` builds a static image served by unprivileged nginx on port 8080.

```sh
docker run -p 8080:8080 ghcr.io/<owner>/hushqode:latest
```

Releases follow [semantic-release](https://github.com/semantic-release/semantic-release) from conventional commits. `main` publishes stable versions; `dev` publishes prereleases such as `1.3.0-dev.1`. Dev prereleases are not stable. Merging `dev` into `main` produces the stable version from the same commits.

## License

Not yet chosen.
