# AGENT.md

Hushqode: offline PWA for QR generation and local secret transfer. Full scope and constraints in `docs/SPEC.md`. This file holds workflow rules only. If they conflict, SPEC wins on product, this file wins on process.

## Principles

SOLID, YAGNI, DRY, KISS. Minimal code. Readability over cleverness. No unprompted architecture changes.

## Session continuity

- Start: read `HANDOFF.md` and `docs/SPEC.md`.
- End: write `HANDOFF.md` (state, checks run with results, dependency choices and reasons, exact next steps).
- `HANDOFF.md` never contains secrets, passphrases, or real payloads.

## Version control

- Atomic conventional commits (`feat:`, `fix:`, `refactor:`, `chore:`, `test:`, `ci:`, `docs:`). One logical change per commit.
- Never commit failing lint, typecheck, tests, or build. No debug logs.
- Commit `bun.lock`. Update it only through Bun.
- Versions come from git tags via semantic-release in CI. Never edit a version by hand (except the one-time `v0.1.0` tag). Never bump `package.json` version.
- Commit messages must pass commitlint. Breaking changes use the `BREAKING CHANGE:` footer only when ready for 1.0.0.
- Work on `dev` by default. Merge to `main` only when the user asks for a stable release.
- Footer version comes from build-time `__APP_VERSION__`. Never fetch the version at runtime.

## Coding rules

- Strict TypeScript. No `any`. Explicit return types on exported functions.
- Guard clauses at boundaries. Validate camera input, QR payloads, user input. No empty `catch`.
- Secrets: never in storage, URLs, or `console.*`. Mask by default, explicit reveal, explicit wipe.
- Cameras: stop every `MediaStreamTrack` on scan, switch, error, mode change, `onCleanup`. Handle `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`.
- Wrap browser APIs (`MediaDevices`, `crypto.subtle`, clipboard) in injectable adapters so logic is testable without hardware.
- Solid 2.0 only (docs.solidjs.com, migration guide). Do not write Solid 1.x patterns from memory:
  - No `createResource`. Use async `createMemo`.
  - `createEffect(compute, apply)`: compute tracks deps, apply does side effects and returns cleanup. No `initialValue` argument.
  - No `batch`. Writes apply on a microtask. Use `flush()` when an immediate read is needed.
  - Store setters take a draft: `setStore((s) => { ... })`. Use `reconcile` inside for list replacement.
  - `splitProps` becomes `omit`. `undefined` in `merge` is a real value.
  - Imports: render from `@solidjs/web`, stores from `solid-js`. No `solid-js/web` or `solid-js/store`.
  - Context provider: `<Theme value="...">`, not `<Theme.Provider>`.
  - Dev warnings are on. Fix them, do not silence them.
- Remove dead code, unused imports, commented-out code before finishing.

## Lint rules to enforce

`@typescript-eslint/no-explicit-any`, `explicit-module-boundary-types`, `no-console`, `no-eval`, `no-implied-eval`, `no-new-func`, `no-empty`, `solid/*` (if compatible with Solid 2.0), plus `eslint-plugin-security` if it adds signal without noise.

## Commands

- `bun run lint`
- `bun run typecheck`
- `bun test`
- `bun run build` (static PWA to `dist/client`)
- `bun run check` (lint, typecheck, test, build in order). Run before every commit.
- `bunx commitlint --from HEAD~1` (commit message check). Run before every commit.
- `bunx semantic-release --dry-run` (release preview). CI only for real runs.

## Workflow (Superpowers skills)

Spec is approved. Skip `brainstorming` unless the spec is ambiguous or incomplete; then ask the user.

- Plan: `writing-plans`, then `executing-plans`. No git worktrees, no subagents unless the user asks.
- Implement: `test-driven-development` (failing test first, watch it fail, then pass, then refactor).
- Bug or failing test: `systematic-debugging`. Root cause before fix.
- Between milestones: `requesting-code-review`. Critical issues block.
- Before claiming done: `verification-before-completion`. Show command output. Evidence over claim.
- If a relevant skill was skipped, say so and invoke it.

## Verify before assuming

Solid 2.0 config, `@kobalte/core`, and `eslint-plugin-solid` compatibility, and QR library choices must be checked against current official docs or package metadata. Report mismatches instead of guessing.

## Asking the user

- Ask one short question when the spec is unclear, contradictory, or a choice changes scope. Do not guess product behavior.
- Never use subagents. Work sequentially in one session.

## Communication

- Chat replies: Caveman style. High signal, no filler.
- Code, comments, commit messages, `README.md`, `docs/`: normal clear English. README is welcoming to newcomers.

## Layout

- `vite.config.ts`: Vite + Solid plugin, GitHub Pages `base`, PWA/SW config.
- `src/Document.tsx`: HTML shell, manifest links, CSP meta.
- `src/App.tsx`: root shell, mode navigation (Generator, Send, Receive), cleanup.
- `src/components/`: Kobalte based components and views.
- `src/styles/`: CSS design tokens.
- `src/lib/qr/`: encoder and decoder adapters.
- `src/lib/camera/`: device enumeration, stream lifecycle, error normalization.
- `src/lib/crypto/`: AES-GCM, PBKDF2, payload parse and validate, wipe helpers.
- `src/lib/pwa/`: Service Worker registration (add only if needed).
- `tests/` and `*.test.ts` beside modules.
- `docs/SPEC.md`, `HANDOFF.md`, `README.md`.

## Versions & dependencies

- Use the latest stable release of every tool, package, and action. Check the registry or upstream release page before adding. Do not trust memory for versions.
- Record the chosen version and the date checked in `HANDOFF.md`.
- Actions pinned by commit SHA, version in comment. Base images pinned by digest.
- Never mix a prerelease into a stable build unless the spec says so.
- Update lockfile only through Bun. Upgrade deliberately, one dependency per commit (`chore(deps):`).

## Container

- Build and push only in CI (`image` job). Never push images from a laptop.
- Image tags follow the release channel (`latest` on main, `dev` on dev). See `docs/SPEC.md`.
- Trivy must pass before push to GHCR.
- Dependabot config lives in `.github/dependabot.yml`. Ecosystems: `npm`, `github-actions`, `docker`. Review and merge its PRs through the normal conventional-commit flow.
