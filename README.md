# Minecraft World Viewer

A browser-based Minecraft world viewer built with Three.js, TypeScript and Vite.

[Open the viewer](https://mcv.riyo.me/)

- Explore 14 sample tutorial and Mash-up worlds, or import a Java Edition world ZIP/folder.
- Load a resource pack alongside an imported world.
- Walk, sprint, jump, fly, switch perspective, and place or break blocks in creative mode.
- Phone/tablet touch controls with joystick, D-pad and crosshair modes.
- Adjust time, weather, view distance, and Legacy Console display gamma.
- English, Japanese, Simplified Chinese, Traditional Chinese and Korean menus.

## Screenshots

### Desktop

| Home screen | Exploring the Super Mario sample world |
| --- | --- |
| ![Desktop Home screen with the Minecraft World Viewer logo and world selection buttons](docs/screenshots/desktop-home.png) | ![Desktop gameplay overlooking the Mario statue and surrounding sample world](docs/screenshots/desktop-gameplay.png) |

### Mobile

| Home screen | Touch controls |
| --- | --- |
| ![Mobile Home screen with the player preview above the Skin button](docs/screenshots/mobile-home.png) | ![Mobile gameplay approaching a castle with the touch joystick and action buttons visible](docs/screenshots/mobile-gameplay.png) |

| Weather and third-person view | Lava-lit interiors |
| --- | --- |
| ![Mobile third-person gameplay on a wooden ship in the rain](docs/screenshots/mobile-rain.png) | ![Mobile third-person gameplay in a room lit by lava](docs/screenshots/mobile-lava.png) |

## Playing

On browsers with an install prompt, open **Options → Install App** from the title screen or use the browser's install command. In Safari on iPhone or iPad, open the Share menu and choose **Add to Home Screen**.

Open the installed app online once to prepare its viewer assets. In **Select World**, imported saves show **Available Offline** when preparation is complete. For a saved sample world, select it and choose **Download for Offline Play** to download its terrain before disconnecting.

Sample Worlds opens a fresh copy each time. **Save and Quit to Title** adds a sample to **Select World**, with a thumbnail of the last world view. Reopen it from that list to continue and use **Save and Quit to Title** to update the save. Imported worlds and resource packs are stored in the browser. **Reset World** removes local edits to the current world.

### Destruction Mode

Turn on **Destruction Mode** when adding a world or after selecting a saved or sample world. It starts off for each world. The Rocket Launcher appears first in the creative inventory and fills an empty hotbar slot if one is available. With it selected, press Attack or Use (left or right click by default) or tap the world to fire.

In **Options → Blast Radius**, choose a radius from 1 to 6 blocks. The default is 3. Use **Fire Interval** to set the time between shots from 0.05 to 2 seconds. In multiplayer the host sets the mode, radius and firing interval. The red tip leaves the launcher and impacts scatter fragments from the broken blocks. The blast sound follows the impact position and distance.

Saved worlds include settled rubble, terrain edits and the latest 24 scorch marks. Settled fragments only render near the player and can scatter again in later explosions. Switching the mode off keeps existing edits. **Reset World** clears all edits, including craters, fragments and scorch marks. In multiplayer, only the host keeps rubble between sessions.

### Touch controls

On a phone or tablet, open a world to show the touch controls automatically.
Swipe to look, use the left control to move, and double-tap Jump to start flying.
Double-tap Descend to stop flying. Tap a block to use/place, or hold to break.
Crosshair mode uses separate Attack and Use buttons. The `...` button beside
the hotbar opens the creative inventory; tap a slot, then an item to assign it.
Touch sensitivity, mode, size, opacity, joystick lock and auto jump are under
**Options → Controls → Touch**. See [touch controls](docs/touch-controls.md).

### Multiplayer

1. On the home screen, open **Multiplayer**, choose a world and select **Create**.
2. Select **Copy invite link**, send it to one guest, then select **Play**. The host keeps the tab open while playing.
3. The guest opens the link, selects **Join**, then **Play** when the world is ready.

The room synchronizes player positions, block edits, time and weather. The host keeps the shared edits. Guest edits during the session are applied to the host's world and the guest's temporary copy. Samples load from the asset CDN. Hosting an imported world sends its selected world files directly to the guest over WebRTC, with a 128 MiB limit. Share the invite only with the person you want to give access to those files and edits. Resource packs stay local.

Invite links use [PeerServer Cloud](https://peerjs.com/server/cloud) for connection setup by default. If signaling is unavailable, select **Manual connection** before creating a room and exchange the displayed Offer and Answer. Both modes use WebRTC. Networks that block direct connections require a TURN relay, configured through [.env.example](.env.example). [PeerJS discontinued its public TURN relay](https://github.com/orgs/peers/discussions/1172).

## Development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

The published sample worlds and game assets are loaded directly from Cloudflare R2. No asset download, conversion or environment file is required to start development. The small menu/font/import-data bundle in `public/menu/` is still required at runtime and is included in the repository.

## Checks and builds

```sh
npm test
npm run build
npm run preview
```

With the development server on port 5180, `npm run test:destruction-browser` checks a generated Java world ZIP on desktop and touch layouts, including the inventory, radius control, impact, reload, reset and mode switch.

With the development server on port 5180, `npm run test:multiplayer-browser` checks the invite, shared edits and disconnect in two browser contexts. Set `MULTIPLAYER_TEST_SIGNAL_RETRY=1` to simulate drops with PeerServer Cloud, `BROWSER_CHANNEL` to use a different Chromium installation or `MULTIPLAYER_WORLD_ZIP` to test manual signaling and transfer of an imported Java world.

The default tests run without the original asset files or CDN access. They cover source types, movement/collision, skies/clouds, gamma, localization and hosting safeguards. The complete asset integration checks remain available as `npm run test:assets`; they require the separately maintained source and generated asset workspaces. See [asset maintenance](docs/assets.md).

Both local and Vercel builds contain only the app and small runtime menu bundle. They never bundle the multi-GB sample worlds.

```sh
npm run assets:verify
npm run build:vercel
```

Vercel builds also verify the published CDN release against pinned SHA-256 hashes, including every sample world's spawn data. See [hosting](docs/hosting.md).

## Configuration

The default immutable CDN release is recorded in [deployment/asset-release.json](deployment/asset-release.json). Optional overrides are documented in [.env.example](.env.example). Blank overrides use the recorded release.

Changing source code does not change the asset version. Asset generation inputs (`asset-sources/`) and outputs (`public/generated/`) are local, ignored workspaces, not repository content.

## Project structure

| Directory | Purpose |
| --- | --- |
| `src/core` | Rendering, controls, movement and audio |
| `src/minecraft` | Meshing, collision data and creative edits |
| `src/viewer` | World and resource-pack imports |
| `src/world` | Sky, weather, clouds and particles |
| `src/ui` | Native-style menus, HUD and languages |
| `public/menu` | Runtime menu resources and import reference data |
| `scripts` | CDN verification and optional asset tooling |
| `tests` | Source-only and asset integration checks |
| `deployment` | Public release metadata, pinned hashes and CORS example |

[Rendering references](docs/rendering.md) document the Console gamma curve and implementation limits.

## Credits

Unofficial project. Not approved by or associated with Mojang or Microsoft, Nintendo, or 4J Studios. Minecraft and the bundled game resources belong to their respective rights holders. Game assets are not covered by the software dependencies' licenses.

[Credits and notices](public/menu/credits.html) · [Menu asset sources](public/menu/SOURCE.md) · [Third-party license notices](public/menu/third-party-notices.txt)
