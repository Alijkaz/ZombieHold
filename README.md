# ZombieHold

Online co-op first-person zombie shooter + tower defense. Keep the generator alive.

    npm install
    npm start                     # http://localhost:8095
    docker compose up -d --build  # or with Docker

Set `PORT` to use another port. Players pick a server from the list or create one, public or private with a 4-digit PIN. While you play, the address bar is an invite link.

Between waves a shopkeeper sets up a stall at one of the four gates, a different one each time (yellow dot on the radar, and on the compass). Walk up and press `B` to buy guns, buildings and grenades, or to sell buildings you carry. During a wave the shop is closed: then you only have what's in your inventory. Hold `Q` for the build wheel (place, repair, pick up) and press `G` to throw a grenade. Damage stays between waves; repairs are free and four times faster between waves.

Limits per IP (top of `server.js`): 2 active servers, 6 new servers per 10 minutes, 5 wrong PINs per minute, 20 connections. An empty server closes after 45 seconds. Behind a reverse proxy the visitor's IP is read from `X-Forwarded-For`; in that case don't expose the game's own port to the internet, or the limits can be dodged.

- `sim.js`: game logic (server-authoritative, 30 Hz)
- `js/shared.js`: balance numbers, map and movement, used by server and client
- `js/client.js`: networking, input, prediction and HUD
- `js/voice.js`, `js/mic.js`: proximity voice chat, relayed by the server. Browsers only allow the microphone on `https://` or `localhost`; over plain `http` you can hear but not talk
- `js/sound.js`: audio engine; the recordings are in `sounds/` (CC0, see `sounds/CREDITS.md`)
- `js/hud.js`: HUD icons, the build wheel, compass (font: Barlow Condensed, OFL, in `fonts/`)
- `js/gun.js`: the gun in your hands and its animations
- `js/view.js`: the 3D scene (Three.js, bundled in `lib/`)
- `server.js`: static files, server list, limits and WebSockets
