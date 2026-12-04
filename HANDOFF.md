# HANDOFF

## State

- Branch: `dev`. Local only. No git remote configured, so nothing is pushed and no real release has run.
- App is feature complete per `docs/SPEC.md` for the generator, send, receive, camera, crypto, PWA shell, CI, and container config.
- `bun run check` passes: lint, typecheck, 66 tests, production build with service worker precache.
- Not verified: CI on GitHub, Docker build, Trivy scan, semantic-release run, real camera, offline mode in a browser, multi-width visual layout.

## Checks run (2026-12-04)

- `bun run check`: pass (lint, typecheck, 52 tests, build).
- `bunx commitlint` on the latest commit message: pass.
- YAML parse of `.github/workflows/deploy.yml`, `.github/dependabot.yml`, `.releaserc`: pass (Bun YAML).
- `bunx semantic-release --dry-run`: **pass on Node 26.14.0** with `--repository-url file://…` and a temp config without the GitHub/changelog plugins (they need a GitHub token and remote). Analysis: `v0.1.0` found, next version on `dev` is `0.2.0-dev.1`. Full plugin chain not run here; needs a real remote and `GITHUB_TOKEN`.
- `trivy config`: timed out (likely DB download). Not verified.
- `docker build`: no Docker on this machine. Not verified.

## Versions (checked 2026-12-04)

- `solid-js` / `@solidjs/web` 2.0.4, `@solidjs/vite-plugin` 3.0.1, `@solidjs/compiler` 2.0.3
- `@kobalte/core` 2.0.0 (Solid 2 build)
- `zxing-wasm` 3.1.8 (reader build, wasm inlined as data URL at build time)
- `qrcode-generator` 2.0.4 (encoder; `stringToBytes` overridden with `TextEncoder` because ESM build lacks it)
- `vite` 8.4.1, `vite-plugin-pwa` 2.0.0, TypeScript 6.0.3, ESLint 10.16.0, `typescript-eslint` 8.74.0
- Bun 1.4.5 (user upgraded). `semantic-release` 26.0.1 (Node ≥26.13).

## Mismatches and decisions

- **Kobalte 2.0.0 has no Clipboard primitive.** Clipboard is a native adapter in `src/lib/clipboard.ts`. Kobalte `Tabs`, `Switch`, `TextField`, `Select` are used.
- **Kobalte 2 roots**: use the component itself (`<Tabs>`, `<TextField>`). `.Root` is undefined at runtime.
- **Solid 2**: `createEffect(compute, apply)` always takes both arguments. Use `onSettled` (returns cleanup). No `onMount`.
- **`zxing-wasm` exports** do not expose the wasm file. `vite.config.ts` has a small plugin `hushqode-inline-wasm` that inlines `virtual:zxing-reader-wasm` as a base64 data URL. The decoder imports it lazily so Bun tests skip it. Keeps CSP strict (no fetch).
- **CSP**: production meta in `src/Document.tsx`, same policy in `nginx/default.conf`. `'wasm-unsafe-eval'` only.
- **Expiry format change**: encrypted envelopes now carry an 8-byte `expiresAt` field after the IV (0 = never), and it is included in the AES-GCM AAD. Old `HQ1E` codes produced before this change are not decodable. Nothing has been released yet, so no migration. Decided with user: expiry for encrypted codes only, since a plain code is readable and any expiry on it would be bypassable.
- **Expiry limit**: the receiver checks the time on its own device clock. This is a policy check, not a cryptographic time lock. A receiver who sets their clock back can still read the code. Documented in SPEC.
- **Bun test**: use `bun run test`. Plain `bun test` lacks browser conditions and fails Solid client APIs.
- **Icons**: `public/icons/icon-192.png` and `icon-512.png` are generated locally with a simple glyph. Replace with designed icons later.

## Known gaps

- Pages deploy: one artifact contains both channels (`/hushqode/` and `/hushqode/dev/`), both built from the same commit. Each push refreshes both. Acceptable for now. Revisit if channel independence matters.
- Version in the footer comes from `VITE_APP_VERSION` set by CI. Local builds show `0.0.0-dev`.
- The `image` job builds amd64 with `load`, scans with Trivy, then pushes multi-arch. Pushing only happens after the scan step passes.
- Clipboard auto-clear after 30 s is not implemented (optional in spec, not disclosed in UI).
- `src/network.test.ts` only scans app source. The service worker (workbox) uses `fetch` by design.

## Next steps

1. Run the full semantic-release chain in CI (needs remote and `GITHUB_TOKEN`).
2. Build the Docker image in CI, check Trivy result, and confirm the nginx CSP and `Cache-Control` headers with `curl -I`.
3. Open the built site in a browser: check the service worker installs, the app works offline (DevTools Offline), camera flows, CSP has no violations.
4. Check layout at 375, 768, 1280 px in portrait and landscape.
5. Add a real remote, push `dev` and the `v0.1.0` tag (created locally on the first commit `ec32a4c`).
6. Choose a license. README says "Not yet chosen".
