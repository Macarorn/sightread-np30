# Hosting on a home server (Linux Mint, Docker)

The app is a static site (SPA), so the server only serves files: ~20 MB of RAM, fine for a
Celeron with 4 GB. Everything (audio, sheet music, MIDI) runs in the browser of the device
you play on.

## 1. Install on the server (one command, in the terminal)

```bash
curl -fsSL https://raw.githubusercontent.com/Macarorn/sightread-np30/main/deploy/install.sh | bash -s -- --tailscale
```

It installs Docker if missing, downloads the image built by GitHub, starts it on port 8080 and
sets up Tailscale (it prints a login link: open it and sign in). Drop `-- --tailscale` for a
LAN-only install.

> The image is public, so the server needs no GitHub login. (Alternative: `git clone` the repo on
> the server and run `docker compose up -d --build`; slower.)

## 2. HTTPS (needed for the NP-30)

Browsers only enable Web MIDI on `https://` or `localhost`. `tailscale serve` gives you a real
HTTPS address like `https://mini-pc.your-tailnet.ts.net`. If it asks, enable HTTPS in the
Tailscale admin console (DNS -> HTTPS Certificates) once.

## 3. On the device you play on

Install Tailscale (Windows/Mac/Android/iOS), sign in with the **same account**, and open the
`https://...ts.net` address. It works at home and away from home, no router ports opened.

## Shared MIDI library

When you open the app from the server, **Importar MIDI** saves the file on the server
(`~/sightread/midi`), so it shows up on every device. (When running locally with `bun run dev`
there is no server folder, so imports stay in that browser.) You can also copy `.mid` files into
`~/sightread/midi` yourself (subfolders work). They show up under
**Server** in Learn a song, no restart needed:

```bash
scp *.mid user@hp:~/sightread/midi/      # or just copy them on the server
```

## Update / manage

```bash
cd ~/sightread
sudo docker compose pull && sudo docker compose up -d   # update to the latest version
sudo docker compose logs -f                              # logs
sudo docker compose down                                 # stop
```

Settings and folders, and songs imported inside the app, are stored in each browser (not on the server).
