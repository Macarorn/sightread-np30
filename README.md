# sightread-np30

A personal fork of [Sightread](http://sightread.dev), the free and open-source webapp for learning to play piano, tuned for practicing with a **Yamaha NP-30** (76 keys, E1-G7) over MIDI. Play music without needing to learn sheet music. Plug in your MIDI keyboard for the optimal experience. See full details on the [original website](https://sightread.dev/about).

<img alt="app screenshot" src="./public/images/mode_sheet_hero_readme.png" style="max-width: 100%"/>

## What's different in this fork

**Player**
- **Score view**: full engraved notation (beams, ties, key/time signatures, measure numbers) with a cursor that follows playback. Next to **Sheet hero** and **Piano roll**; the view selector is wired to the real visualizer.
- **Live key feedback**: with Wait on, the key you press lights up **green** if it is the expected one and **red** if not, in all three views.
- **Score options**: cursor mode, measure numbers, emphasize sounding notes.
- **Transport bar**: hands selector (both / left / right), Metronome with volume / speed / first-beat settings, Countdown (one bar), Loop, Wait and speed.
- **Practice by hand**: Wait only requires the selected hand; the other hand keeps playing as accompaniment (or mute it in settings).
- **Keyboard range**: auto-fit to the song or a fixed 76-key layout (E1-G7).
- **Preferences remembered**: view, speed, hands, Wait, countdown and display options persist across songs and reloads.
- **Computer keyboard as piano** is optional and off by default, so it never interferes with a real MIDI keyboard.

**Library**
- Filters (All / Built-in / Imported), composer and last-played columns, sortable.
- Your own **folders**: create, rename and delete them, add songs from the folder icon on each row.

**Look and hosting**
- **Dark theme** for the whole site with a sun/moon toggle (the player and free play keep their own dark UI).
- **Docker image** published to GitHub Container Registry for hosting on a home server (see below).

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `R` | Back to the start |
| `W` | Toggle Wait |
| `L` | Toggle Loop |
| `Left` / `Right` | Previous / next measure |
| `-` / `+` | Slower / faster |
| `[` / `]` | Toggle left / right hand |

## Run locally

Requires [Bun](https://bun.sh) (it also downloads the soundfonts on first run).

```bash
bun install
bun run dev        # http://localhost:5173
```

Web MIDI works on `localhost` and over HTTPS only.

## Host it on a home server

The app builds to static files, so a small machine is enough (it was designed with a 4 GB Celeron in mind). On the server:

```bash
curl -fsSL https://raw.githubusercontent.com/Macarorn/sightread-np30/main/deploy/install.sh | bash -s -- --tailscale
```

This installs Docker, pulls the prebuilt image (`ghcr.io/macarorn/sightread-np30`), starts it on port 8080 and sets up Tailscale for HTTPS, which Web MIDI requires. Full guide: [docs/DEPLOY.md](./docs/DEPLOY.md).

## Credits and license

This project is a fork of [sightread/sightread](https://github.com/sightread/sightread), created by Jake Fried and contributors, and is distributed under the same [GNU GPL v3](./LICENSE). All credit for the original app goes to them. Songs and soundfonts keep their own licenses (see the original project).

## Notice from the original project

The text below is the original project's status notice and refers to the upstream repository, not to this fork.

### Project Status Update (March 2026)

Effective March 4, 2026, Sightread is transitioning to a **private development phase** while we iterate faster on product and sustainability. We are actively thinking about which parts of the project can stay open long-term, and will open source as much as possible in 2027.

Thank you for supporting the project and helping shape what comes next.

### What this means

- The code in this repository remains available under its current open-source license.
- The code and feature set in this snapshot will remain **free forever**.
- Pull requests are disabled. New development is happening in a private repository.
- We intend to open-source the core again in the future, and ideally as much of the full app as possible.
