# 2D Arena — 1v1 Crossover Pixel Battle Arena

A real-time 1v1 multiplayer browser fighting game featuring procedurally-drawn anime characters.

## Characters

| Character | Passive | E (Special 1) | Q (Special 2) |
|-----------|---------|----------------|----------------|
| **Goku** | Kaioken (speed boost below 40% HP) | Kamehameha | Instant Transmission |
| **Naruto** | Nine-Tails Chakra (speed boost below 35% HP) | Rasengan Dash | Shadow Clone |
| **Luffy** | Haki (attacks ignore block below 40% HP) | Gum-Gum Gatling | Gear Second |

## Controls

| Action | Keyboard | Mouse | Touch |
|--------|----------|-------|-------|
| Move | WASD / Arrow Keys | — | Joystick |
| Jump | W / Space | — | Jump button |
| Basic Attack | F | Left Click | Basic button |
| Block | R | Right Click (hold) | Block button |
| Special 1 | E | — | M1 button |
| Special 2 | Q | — | M2 button |

## Stages

- Tournament of Power — floating arena in the Null Realm (Dragon Ball Super)
- Valley of the End — canyon with Hashirama and Madara statues, waterfall (Naruto)
- Marineford — Marine Headquarters fortress, encircling walls, execution platform (One Piece)

## Setup

### Prerequisites

- Node.js 18+

### Install & Run

```bash
npm install
npm run dev
```

This starts both the Express server (port 3000) and Vite dev server (port 5173) concurrently.

Open two browser tabs to `http://localhost:5173` to play.

### Production Build

```bash
npm run build
npm run server
```

## Tech Stack

- **Frontend:** Vanilla JS, Canvas 2D rendering, Vite
- **Backend:** Express + Socket.IO
- **Networking:** 60Hz state sync with client-side prediction
- **Art:** All characters and stages are procedurally drawn (no image assets)
