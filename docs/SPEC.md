# Hushqode Specification

Single source of truth for scope and constraints. `AGENT.md` holds agent workflow rules only.

## Goal

Build **Hushqode**, a 100% client-side offline PWA that:

1. Generates QR codes for any text (URLs, Wi-Fi strings, notes, codes).
2. Transfers short secrets between devices by QR, in both directions, using device cameras.

After first load: zero runtime network calls. No telemetry, CDN, remote fonts, or backend.

## Stack (mandatory)

- **UI**: SolidJS 2.0 (stable), Vite, strict TypeScript. Per docs.solidjs.com:
  - Packages: `solid-js` (reactivity, stores), `@solidjs/web` (render). Dev: `vite`, `@solidjs/vite-plugin`.
  - `vite.config.ts`: `solid({ start: true })` (client mode). `vite build` writes static `dist/client`. No SSR, no SolidStart.
  - `tsconfig.json`: `"jsx": "preserve"`, `"jsxImportSource": "@solidjs/web"`, `"strict": true`, `"moduleResolution": "bundler"`.
  - Open question: start mode expects conventional entry/document files. Confirm `src/Document.tsx` is used, or set `start.document` explicitly.
- **Components**: Kobalte (`@kobalte/core`, v2.x, rebuilt for Solid 2.0, peers `solid-js@^2` and `@solidjs/web@^2`). Headless primitives (Tabs, Select, Switch, Clipboard, TextField, Toast, Dialog) styled with CSS design tokens. Agent checks npm `latest` dist-tag at install, pins an exact version, and reports if the installed version lacks Solid 2.0 peers. Kobalte 2 is tagged on GitHub as 2.0.0; some metadata still shows 2.0.0-alpha, so verify.
- **Runtime / package manager**: Bun (`bun install`, `bun run`, `bun test`).
- **Lint**: ESLint flat config, `typescript-eslint`, `eslint-plugin-solid` (verify Solid 2.0 compatibility; report if unsupported), plus rules listed in AGENT.md.
- **PWA**: manifest, local icons, Service Worker precaching all built assets. Installable and fully functional offline.
- **CI/CD**: `.github/workflows/deploy.yml` runs lint, typecheck, `bun test`, build with the repository `base` path, then deploys to GitHub Pages. Use `oven-sh/setup-bun`, least-privilege `permissions`, pinned action versions.

## Dependencies policy

Prefer native APIs (`MediaDevices`, `Web Crypto`, Clipboard). Add an npm package only if all hold:

- Maintained (release or commit within the last 12 months), permissive license (MIT, Apache-2.0, BSD, ISC).
- No runtime network access. Any wasm or worker asset is bundled locally and precached.
- Small, few transitive deps. Record the choice and reason in `HANDOFF.md`.

QR encoder and decoder sit behind small adapter interfaces in `src/lib/qr/` so libraries can be swapped and tests stay deterministic. Decided: decoder `zxing-wasm` (reader build, wasm bundled locally and precached). Encoder: agent picks between `qrcode` and `qrcode-generator` by maintenance and size, records choice in `HANDOFF.md`. Native `BarcodeDetector` may be used as a progressive enhancement only, never as the sole decoder (missing on Firefox and desktop Safari).

## Features

### 1. General QR generator

- Any text input, no secret framing, no prefix added.
- Controls: error correction (L, M, Q, H), module size, quiet zone, copy image, download PNG, clear.
- Live capacity feedback. If input exceeds capacity for the chosen ECC level, show a clear error. Never render a broken QR.

### 2. Secret transfer

**Send**

- Input: secret (masked by default, reveal toggle). Max **512 bytes UTF-8** (practical limit for reliable webcam scanning). Show remaining bytes.
- Optional passphrase (min 8 characters) enables AES-GCM encryption.
- Optional expiry (encrypted codes only): a number and unit (seconds, minutes, hours, days, max 365 days). After expiry the receiver refuses to decrypt. Expiry is checked against the receiving device's clock, so it is a policy check, not a guarantee against a receiver who changes their clock.
- Renders a QR. Auto-hides and wipes after a timeout (default 60 s, configurable) and on `visibilitychange` to hidden.

**Receive**

- Scan with selected camera, decode locally, validate, decrypt if needed (prompt for passphrase).
- Show secret masked by default, explicit reveal, one-click copy via Kobalte `Clipboard`. Best-effort clipboard clear after 30 s is optional and must be disclosed in the UI if present.
- If the scanned text is not a Hushqode payload, show it as plain text with copy.

**Directions**: phone/tablet to laptop, laptop/tablet to phone, both through screen + camera.

### 3. Camera management

- `enumerateDevices` list, Kobalte `Select` switcher, quick front/rear toggle (`user`, `environment`), desktop webcams.
- Normalize and show friendly messages for `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`.
- Call `track.stop()` on scan success, camera switch, error, mode change, `onCleanup`.

### 4. Layout

Responsive at 375, 768, 1280+ px, portrait and landscape. High contrast tokens, visible focus states, keyboard accessible. QR rendered black on white with at least 4 modules of quiet zone, scaled to the container.

## Payload format (transfer mode)

Text string, then QR. Prefix identifies type and version.

- Plain: `HQ1P.` + base64url(UTF-8 secret)
- Encrypted: `HQ1E.` + base64url(`salt(16) | iv(12) | expiresAt(8) | ciphertext+tag`)
- `expiresAt` is a big-endian uint64 Unix time in seconds. `0` means the code never expires.

Crypto: PBKDF2-HMAC-SHA-256, **600000** iterations, 16-byte random salt, derive AES-GCM 256 key, 12-byte random IV, fresh salt and IV per payload, additional authenticated data = ASCII `HQ1E` followed by the 8-byte `expiresAt` field. Changing the expiry breaks authentication, so it cannot be extended. Wrong passphrase or tampering yields one generic error (no oracle detail).

Decoder validation: prefix match, max length, valid base64url, minimum byte length, then decrypt. Reject anything else. Never `eval`, `new Function`, or `innerHTML` with user data.

## Security (non-negotiable)

- **Zero network in use.** Enforce with a strict CSP meta tag: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'`. `script-src` also needs `'wasm-unsafe-eval'` for zxing-wasm. It allows WebAssembly compilation only, not JS `eval`. Relax anything else only with a documented reason. The Service Worker is the only code allowed to use `fetch` (cache only, same-origin).
- **Zero persistence of secrets.** Never write secrets, passphrases, keys, decoded payloads to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, URLs, history state, or `console.*`.
- **Short lifecycle.** Clear sensitive state on mode switch, clear button, timeout, and page hide. Prefer `Uint8Array` buffers and `fill(0)` where possible. JS strings are immutable, so wiping is best effort; say so in the README.
- **Validation.** Enforce size limits on every input and decoded payload.

## Versioning & releases (semantic-release)

- **Tool**: `semantic-release` in CI only, triggered on push to `main` and `dev`. Commit messages must pass `commitlint` (conventional config) in CI. Bad messages fail the build.
- **Branches** (`.releaserc`):
  - `main`: stable releases on default channel, e.g. `1.3.0`.
  - `dev`: prerelease `prerelease: "dev"`, e.g. `1.3.0-dev.1`. Deploys to `/dev/` on GitHub Pages.
- **Plugins**: `@semantic-release/commit-analyzer`, `@semantic-release/release-notes-generator`, `@semantic-release/changelog`, `@semantic-release/github` (creates GitHub Releases for both branches). `@semantic-release/git` is NOT used. No npm publish.
- **Source of truth**: git tags only. `package.json` version is not bumped by the bot, so no commits go back to branches.
- **Initial version**: manual tag `v0.1.0` on the first commit before the first release. Reason: API and format are new, `0.x` signals instability. Then semantic-release continues from there (a `feat` bumps to `0.2.0`. A `BREAKING CHANGE` footer bumps to `1.0.0` automatically, so avoid that footer until ready for 1.0).
- **Build injection**: CI passes the release version to Vite as `VITE_APP_VERSION`. Vite `define` exposes `__APP_VERSION__`, `__APP_COMMIT__` (short SHA), `__APP_BUILD_DATE__` (ISO date). Values are baked at build time, so no runtime network use.
- **CI flow** (chicken-and-egg resolved by job order):
  1. `check` job: lint, typecheck, `bun test`.
  2. `release` job (needs `check`): runs semantic-release (`fetch-depth: 0`, `permissions: contents: write`, `GITHUB_TOKEN` only, no npm token). Outputs the new version, empty if no release-worthy commits.
  3. `build-deploy` job (needs `release`): builds `dist/client` with the version from step 2, deploys to Pages (`/` for main, `/dev/` for dev). Runs on every push to main/dev, using the last tag when there is no new release.
- **Footer**: shows `v1.3.0` (main) or `v1.3.0-dev.1` (dev), plus short commit SHA and build date. Example: `v1.3.0 · 7a1f2c3 · 2026-12-04`.
- **Gotcha** (document in README): `dev` prereleases are not stable. Merging `dev` into `main` produces the stable version from the same commits.
- **Dry run**: `npx semantic-release --dry-run` on a branch before enabling publish.

## Testing (`bun test`)

- Unit: crypto round trip, tamper and wrong passphrase, payload parse and reject cases, size limits, camera error normalization, QR capacity checks.
- Integration: components with mocked `MediaDevices`, `crypto.subtle` available, clipboard adapter mocked. Configure Bun for Solid JSX and a DOM environment (for example happy-dom) via `bunfig.toml`.
- A test asserting no `fetch`, `XMLHttpRequest`, or `WebSocket` use in `src` outside the Service Worker.

## Deliverables

1. Working app (SolidJS 2.0, Kobalte, TypeScript, Bun).
2. ESLint config enforced locally and in CI.
3. PWA setup verified in offline mode.
4. Test suite via `bun test`.
5. `.github/workflows/deploy.yml`.
6. Container image on GHCR (multi-arch, attested, scanned).
7. `README.md` in English, welcoming to newcomers: what it does, why local QR transfer matters, usage across devices, how security works and its limits, Bun commands, GitHub Pages deployment.

## Naming & paths

- Display name: **Hushqode**. Package, repo, and URL slug: `hushqode`.
- GitHub Pages base: `/hushqode/` (main) and `/hushqode/dev/` (dev).
- PWA manifest `name`: `Hushqode`, `short_name`: `Hushqode`.
- Payload prefixes: `HQ1P.` (plain), `HQ1E.` (encrypted). AAD is `HQ1E`.

## Container image (OCI, GHCR)

- **Image**: `ghcr.io/<owner>/hushqode`. Multi-arch confirmed. Attestations only, no cosign signing. Shipped alongside GitHub Pages. Static `dist/client` served by `nginxinc/nginx-unprivileged` (runs as non-root, listens on 8080). Base image pinned to the latest stable Alpine variant at build time, with the digest recorded.
- **Build**: `docker/build-push-action` with Buildx. Platforms `linux/amd64` and `linux/arm64`. Provenance and SBOM attestations on.
- **Tags**:
  - `main` pushes a release: `latest`, `1.3.0`, `1.3`, `sha-<short>`.
  - `dev` pushes: `dev`, `1.3.0-dev.1`, `sha-<short>`.
- **Login**: `docker/login-action` with `GITHUB_TOKEN`. Job needs `packages: write`, `contents: read`. No personal access token.
- **Metadata**: `docker/metadata-action` builds tags and OCI labels (`org.opencontainers.image.version`, `.revision`, `.source`, `.created`).
- **Headers**: nginx config sets the CSP (`connect-src 'none'`, `'wasm-unsafe-eval'`), `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(self)`, and `Cache-Control: no-cache` on `sw.js` and `index.html`. Meta CSP in `Document.tsx` mirrors the policy for static hosting.
- **Run**: `docker run -p 8080:8080 ghcr.io/<owner>/hushqode:latest`. Works offline once loaded. Not a secrets store, nothing is persisted server side.
- **CI job order**: `check` → `release` → `build-deploy` (Pages) and `image` (GHCR) run in parallel after `release`.
- **Scan**: Trivy scan on the built image, fail on HIGH or CRITICAL fixable CVEs.

## Version currency

- Every tool, action, and package resolves to the latest stable release at implementation time. Verify against the registry or GitHub releases, not memory.
- Actions pinned by full commit SHA with the version in a comment. Container base image pinned by digest.
- Dependabot opens update PRs weekly for `npm` (Bun lockfile), `github-actions`, and `docker` (base image). Config in `.github/dependabot.yml`.
- Exception: prerelease only if the stable line lacks Solid 2.0 support (Kobalte). Report it, do not guess.
