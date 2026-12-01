# Blink

Eye-break web app: static files in `public/`, no build step, served by Cloudflare Workers Static Assets (`wrangler.jsonc`) at https://blink.kitsun.xyz. The README's "Planned" list is the roadmap.

## Conventions

- Plain HTML, CSS and ES modules; libraries come from a CDN with an exact pinned version (Three.js `0.160.0` today). Keep it buildless.
- Modes live in `public/js/modes/`, one module each, registered in `MODES` in `public/js/main.js`. A mode exports `mount({ stage, controls, settings, save, options })` returning `{ setPaused, destroy }`; `controls` is `null` and `options` overrides settings when the guided routine runs it. `destroy` releases everything it created (animation frame, listeners, WebGL context).
- Look-away breaks (`public/js/breaks.js`) run alongside every mode; the routine holds them with `breaks.setBusy`.
- Drive every animation from elapsed time (`dt` in seconds), so speed is the same at 60 Hz and 144 Hz.
- Wrap every `localStorage` access in `try/catch`; the app must work when storage is blocked.
- Run timers from wall-clock timestamps, since browsers throttle `setInterval` in background tabs.
- Keep everything client-side; webcam processing, when added, stays on the device.

## Health and safety

- Copy describes comfort and breaks; keep medical claims out (no "improves vision", "cures"). The README carries the disclaimer.
- Stripe and pattern modes use low contrast, soft edges and no flicker above 3 per second, behind a warning screen: high-contrast stripes can trigger migraines and pattern-sensitive seizures.
- Honour `prefers-reduced-motion` in every moving mode.

## Run and deploy

- Local: `npx wrangler dev`
- Deploy: `npx wrangler deploy` (attaches the `blink.kitsun.xyz` custom domain; Cloudflare manages its DNS record).
