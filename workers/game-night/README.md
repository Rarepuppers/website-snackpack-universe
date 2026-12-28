# Game Night

The website serves the hub and 62 entry pages under /play/together/. The shared rules also power 65 compact multiplayer editions. The original game pages keep their own rules and saves. Catalogue positions are stable room protocol IDs. Append new games and keep clients compatible with open rooms.

The Worker owns each private table in a separate Durable Object. A room code admits new players before a round or spectators during a round. The seat token stays out of the URL. Hands are private to each player and only active players receive action controls. The host can clear a round and remove players between rounds. Flags go to the host. Private rooms expire after two inactive hours. There is no public lobby. Local groups and resumable games use browser storage.

From this directory run npm ci, npm run build, npm test and wrangler deploy. The build uses world-atlas land data and creates the browser chess and QR bundle. Test both sides of a room after deployment. Confirm /health returns 127. Website updates deploy separately via Pages.

Source sheets 0–2 in shared-assets/art-source/game-night contain three rows of three illustrations in catalogue order. Sheets 3–4 contain three rows of two room scenes, followed by the podium. Each crop drops seven edge pixels. Retain the source sheets and keep generated assets tracked. The uppercase word set comes from the puzzle-kit dictionary.

Night Seven source sheets in shared-assets/art-source/night-seven include 35 game covers, room scenes, surfaces, a trophy and six portraits. The Website Play Characters roster lives in the central SnackPack Codex. Use family-friendly characters and keep food as simple game symbols. Room ownership passes to a connected human on disconnect. Puzzle challenge links carry a puzzle seed and optional comparison time only.
