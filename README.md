# ZombieHold

Online co-op first-person zombie shooter + tower defense. Fix the old car, drive off, and see how far it gets you.

    npm install
    npm start                     # http://localhost:8095
    docker compose up -d --build  # or with Docker

Set `PORT` to use another port. Players pick a server from the list or create one, public or private with a 4-digit PIN, on Easy, Normal, Hard or Impossible (`MODES` in `js/shared.js`: horde size, zombie health and how hard they hit). While you play, the address bar is an invite link.

**The story.** You start at a crossroads with a dead car. Between waves, buy its four parts from the shopkeeper (everyone can chip in; parts cost more with more players). When it runs, get in with `E`: once everyone is in you leave, or 12 seconds after half of you are. The car breaks down in the jungle, where it starts again but harder: five ways in, a river that slows you down, and bloaters that burst when they die. Fix the car once more to get out. If the car is wrecked in the jungle, you restart there with what you had when you arrived.

**Guns** hang on walls around the map, during waves too. Ten more, like the AK-47, M4A1 and AWP, only come out of the **mystery box**. There are four crates on each map but only one works at a time: the glowing one, purple on the radar. After a few spins a teddy bear can come out: your money is gone and the box moves to another crate. Pay $950 with `E`, watch the guns go by and take what you get. It's always one you don't have yet. `E` buys the gun, or a refill of its bullets if you have it already. Only the pistol never runs out. At the shop each gun can be upgraded three times: more damage, a bigger magazine, more spare bullets and faster reloading. **Pack a Punch** is in the trunk of the car: for $2500 the gun in your hands gets a new name and colour, double damage and half as much ammo again. It works during waves too.

**Zombies** dig themselves out of the ground around the gates. Now and then a hurt one loses its legs and crawls on, more often after a grenade or a shot in the legs. Every wave pays more than the one before (`pay` in `js/shared.js`). Every fourth wave there are only **clowns**: they come screaming at you and blow themselves up on the first thing they reach. Shoot them on the way, they go off among each other too. When you die you come back after a while, and nothing can hurt you for the first 3 seconds.

**Drops**: a zombie you kill can leave something glowing green. Walk over it and everyone gets it: Max Ammo, Kaboom (kills every zombie), Insta-Kill, Double Money, Carpenter (repairs what you built) or Fire Sale (every mystery box works, for $10). They lie there for 28 seconds and blink at the end. The last clown of a clown wave always leaves Max Ammo.

**Between waves** press `T` when you're ready; the wave starts when everyone is, or when the time is up. The host (whoever has been on the server longest, so normally its creator) can start it right away with `N`.

**The shopkeeper** sets up a stall at another way in after each wave (yellow dot on the radar, and on the compass). Press `B` there to buy car parts, buildings and grenades, or to sell buildings you carry. During a wave the shop is closed. Hold `Q` for the build wheel (place, repair, pick up) and press `G` to throw a grenade. Damage stays between waves; repairs are free and four times faster between waves. When you drive on, buildings that still stand come along.

You can climb onto turrets, cannons and the car: jump at them. Zombies next to you can still grab your legs, crawlers can't.

**Barricades** cost $15 and can be upgraded three times where they stand ($20, $25, $30): look at one and press `F`, or use the build wheel. **Turrets** ($150, $250, $400) and **cannons** ($350, $500, $750) too: more damage, faster, further and tougher. This works during waves too.

**Chat** with `Enter`; everyone on the server can read it. Hold `V` to talk to players near you.

**Settings** (home screen, or `Esc` while playing): mouse speed, field of view, HUD size, sound on or off, volume and voice chat. The sound switch (also `M`) and the volume count for everything you hear, voices too. They are saved in your browser.

**On a phone** (or tablet) touch controls appear by themselves; play with the phone sideways. Left thumb moves (all the way forward runs), dragging on the right looks around, also while your finger is on the fire button. Tap the gun to switch, hold the building button and slide to choose. The speech bubble opens the chat. Android goes fullscreen by itself; on an iPhone use Share, then Add to Home Screen.

**Lost connection?** Your place, cash and guns are kept for a minute and the game reconnects by itself, also after reloading the page.

Limits per IP (top of `server.js`): 2 active servers, 6 new servers per 10 minutes, 5 wrong PINs per minute, 20 connections. An empty server closes after a minute. Behind a reverse proxy the visitor's IP is read from `X-Forwarded-For`; in that case don't expose the game's own port to the internet, or the limits can be dodged.

- `sim.js`: game logic (server-authoritative, 30 Hz)
- `js/shared.js`: balance numbers, the levels (`LEVELS`: map, car parts, wall guns, zombie mix) and movement, used by server and client
- `js/client.js`: networking, input, prediction and HUD
- `js/touch.js`: the thumbstick and touch buttons (layout: the `.touch` rules in `index.html`)
- `js/voice.js`, `js/mic.js`: proximity voice chat, relayed by the server. Browsers only allow the microphone on `https://` or `localhost`; over plain `http` you can hear but not talk
- `js/sound.js`: audio engine; the recordings are in `sounds/` (CC0, see `sounds/CREDITS.md`)
- `js/hud.js`: HUD icons, the build wheel, compass (font: Barlow Condensed, OFL, in `fonts/`)
- `js/guns.js`: models of the guns and your hands
- `js/gun.js`: the gun in your hands and its animations
- `js/view.js`: the 3D scene (Three.js, bundled in `lib/`)
- `js/land.js`: turns a level into ground, walls and trees, with its light and weather
- `js/people.js`: models of the players (each colour is a different character), the shopkeeper and the stall
- `js/art.js`: models of zombies, trees and buildings
- `js/car.js`: the car with its trunk, and smoke
- `js/box.js`: the mystery boxes
- `js/drops.js`: what zombies leave behind
- `js/drive.js`, `js/story.js`: the film between levels, and the words of the story
- `icons/`: the game's icon. `icon.svg` is the source; the PNGs are the same picture with square corners
- `server.js`: static files, server list, limits and WebSockets
