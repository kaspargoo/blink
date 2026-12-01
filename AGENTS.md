# Blink

Eye-break web app: static files in `public/`, no build step, served by Cloudflare Workers Static Assets (`wrangler.jsonc`) at https://blink.kitsun.xyz. The README's "Planned" list is the roadmap.

## Conventions

- Plain HTML, CSS and ES modules; libraries come from a CDN with an exact pinned version (Three.js `0.160.0` today). Keep it buildless.
- Modes live in `public/js/modes/`, one module each, registered in `MODES` in `public/js/main.js`. A mode exports `mount({ stage, controls, settings, save, options })` returning `{ setPaused, destroy }`; `controls` is `null` and `options` overrides settings when the guided routine runs it. `destroy` releases everything it created (animation frame, listeners, WebGL context).
- Focus picks an exercise with an `Exercise` select; its exercises live in `public/js/exercises/` and share `gabor.js` (patch drawing) and `session.js` (pattern warning, progress bar, end summary). Every exercise ends: rounds or a duration, then a summary with Again.
- Breaks (`public/js/breaks.js`) run alongside every mode as two independent schedules, look-away and walk, each with its own switch and look; the routine holds them with `breaks.setBusy`.
- Drive every animation from elapsed time (`dt` in seconds), so speed is the same at 60 Hz and 144 Hz.
- Wrap every `localStorage` access in `try/catch`; the app must work when storage is blocked.
- Run timers from wall-clock timestamps, since browsers throttle `setInterval` in background tabs.
- Keep everything client-side; webcam processing, when added, stays on the device.

## Health and safety

- Copy describes comfort and breaks; keep medical claims out (no "improves vision", "cures"). The README carries the disclaimer.
- High-contrast stripes and moving patterns are allowed (the exercises need them) but always sit behind the `warnPatterns` screen: they can trigger migraines and pattern-sensitive seizures. Keep the one hard limit: any point on screen changes between light and dark at most 3 times per second.
- The disclaimer lives in the page footer and the README, not in the settings panel.
- Honour `prefers-reduced-motion` in every moving mode.

## Run and deploy

- Local: `npx wrangler dev`
- Deploy: `npx wrangler deploy` (attaches the `blink.kitsun.xyz` custom domain; Cloudflare manages its DNS record).
