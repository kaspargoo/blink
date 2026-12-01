# Blink

Short, gentle eye breaks for people who spend the day in front of a screen.

Live at **https://blink.kitsun.xyz**

## Modes

- **Glide:** a 3D target moves along a path (circle, figure eight, horizontal, vertical, diagonal, rectangle, random) or **jumps** between points; your eyes follow it. Switching paths glides onto the new one. Themes and speed are adjustable.
- **Blink:** blink along with an animated eye, either paced quick blinks or the slow full-blink exercise (close, pause, squeeze, open).
- **Palming:** warm, clean palms rest over closed eyes for a set time (30 s to 5 min), with a breathing guide and optional breath ticks.
- **Routine:** a guided session of about 3.5 minutes that chains follow, jump, full blinks, palming and a look into the distance, with a chime at each step.

**Sound cues** let you keep your eyes closed or away from the screen: a low bell means close your eyes or look away, a bright two-note chime means open your eyes or look back, a soft tick marks a step in between.

**Look-away breaks** run alongside every mode: every 20 minutes (adjustable) a full-screen countdown asks you to look at something far away, and every hour a longer walk break. Optional sound and desktop notifications cover the time when Blink is in a background tab.

Keyboard: `Space` pause, `F` fullscreen, `H` hide the settings panel, `1`–`4` switch modes, `Esc` skip a break. Tap or click the scene to pause on touch devices. Moving modes start paused when the OS "reduce motion" setting is on. Settings are remembered in your browser; nothing leaves your device.

## Planned

1. **Focus patterns:** a low-contrast striped-patch (Gabor) game and a near/far chart.
2. **Webcam blink counting**, optional and processed on the device.
3. Installable app (PWA) so breaks work without an open tab.

## Not medical advice

Blink is a comfort tool, not a treatment. Evidence that eye exercises improve vision is limited. If you have persistent eye strain, headaches or vision changes, see an optometrist.

## Develop

No build step. The app uses ES modules, so serve it rather than opening the file directly:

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
