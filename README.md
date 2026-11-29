# Blink

Short, gentle eye breaks for people who spend the day in front of a screen.

Live at **https://blink.kitsun.xyz**

## What it does today

- **Follow:** a 3D target glides along a path (circle, figure eight, horizontal, vertical, diagonal, rectangle or random) and your eyes follow it.
- Themes, adjustable speed, settings remembered in your browser.
- Keyboard: `Space` pause, `F` fullscreen, `H` hide the settings panel. Tap or click the scene to pause on touch devices.
- Respects the OS "reduce motion" setting by starting paused.

## Planned modes

1. **Look-away timer:** reminders to look into the distance, with short breaks (20–60 s) and longer walk breaks.
2. **Blink coach:** paced blink cues and a full-blink exercise; later optional on-device webcam blink counting.
3. **Jump mode:** the target jumps between points instead of gliding.
4. **Focus patterns:** a low-contrast striped-patch (Gabor) game and a near/far chart.
5. **Palming / dark rest** and a **guided routine** that chains the modes.

## Not medical advice

Blink is a comfort tool, not a treatment. Evidence that eye exercises improve vision is limited. If you have persistent eye strain, headaches or vision changes, see an optometrist.

## Develop

No build step. Open `public/index.html` in a browser, or run a local server:

```sh
npx wrangler dev
```

## Deploy

Hosted on Cloudflare Workers Static Assets (`wrangler.jsonc`). The custom domain `blink.kitsun.xyz` is attached on deploy.

```sh
npx wrangler deploy
```

## License

[MIT](LICENSE)
