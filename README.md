# Blink

Short, gentle eye breaks for people who spend the day in front of a screen.

Live at **https://blink.kitsun.xyz**

## Modes

- **Glide:** a 3D target moves along a path (circle, figure eight, horizontal, vertical, diagonal, rectangle, random) or **jumps** between points; your eyes follow it. Switching paths glides onto the new one. Themes and speed are adjustable.
- **Blink:** blink along with an animated eye, either paced quick blinks or the slow full-blink exercise (close, pause, squeeze, open).
- **Palming:** warm, clean palms rest over closed eyes for a set time (30 s to 5 min), with a breathing guide and optional breath ticks.
- **Rings:** full-screen moving patterns for the *motion aftereffect*: stare at the red dot while the pattern moves; when it stops, the still pattern (and the room) seems to drift the other way for a few seconds. Patterns: rings (outward or inward), spiral, wheel (a rotating radial checkerboard) and stripes. Black and white or soft contrast, three speeds, set watch time and rounds, then a summary.
- **Focus:** search games with striped patches (Gabor patches). Each runs in rounds and ends with a summary.
  - *Spot the stripes:* 20 rounds; find the disc tilted differently in a 4×4 grid of Gabor patches (high-contrast stripes fading into a grey disc). Two correct answers in a row shrink the tilt difference (and, from level 6, slowly fade the contrast); a miss makes it easier.
  - *Find pairs:* a full-screen board of small striped discs in fixed positions where every pattern appears twice. Tap two equal discs and they disappear; clear the board. The board always fills complete rows and grows with your level (8 up to 48 pairs), or has a fixed size of about 12, 24, 36 or 48 pairs.

  The stripe games are based on perceptual-learning research, where the evidence is promising but comes from small studies.
- **Routine:** a guided session of about 4 minutes that chains follow, jump, soft moving rings, full blinks, palming and a look into the distance, with a chime at each step.

Striped and moving patterns show a photosensitivity warning first. Patterns never flicker: any point on screen changes between light and dark at most 3 times per second.

**Sound cues** let you keep your eyes closed or away from the screen: a low bell means close your eyes or look away, a bright two-note chime means open your eyes or look back, a soft tick marks a step in between.

**Breaks** run alongside every mode, each type with its own switch: **look-away breaks** (every 20 minutes, a full-screen countdown asks you to look at something far away) and **walk breaks** (every hour, stand up for a few minutes). Both intervals are adjustable. Optional sound and desktop notifications cover the time when Blink is in a background tab.

Keyboard: `Space` pause, `F` fullscreen, `H` hide the settings panel, `1`–`6` switch modes, `Esc` skip a break. Tap or click the scene to pause on touch devices. Moving modes start paused when the OS "reduce motion" setting is on. Settings are remembered in your browser; nothing leaves your device.

## Planned

1. **Webcam blink counting**, optional and processed on the device.
2. Installable app (PWA) so breaks work without an open tab.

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
