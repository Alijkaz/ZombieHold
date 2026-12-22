# ZombieHold

Online co-op first-person zombie shooter + tower defense. Keep the generator alive.

    npm install
    npm start                     # http://localhost:8095
    docker compose up -d --build  # or with Docker

Set `PORT` to use another port. Friends join by typing the same room name, or by opening `/?room=name`.

- `sim.js`: game logic (server-authoritative, 30 Hz)
- `js/shared.js`: balance numbers, map and movement, used by server and client
- `js/client.js`: networking, input, prediction and HUD
- `js/voice.js`, `js/mic.js`: proximity voice chat, relayed by the server. Browsers only allow the microphone on `https://` or `localhost`; over plain `http` you can hear but not talk
- `js/sound.js`: audio engine; the recordings are in `sounds/` (CC0, see `sounds/CREDITS.md`)
- `js/gun.js`: the gun in your hands and its animations
- `js/view.js`: the 3D scene (Three.js, bundled in `lib/`)
- `server.js`: static files and WebSocket rooms
