# 2D Arena — 1v1 Crossover Pixel Battle Arena

A real-time 1v1 multiplayer browser fighting game featuring procedurally-drawn anime characters.

## Characters

| Character | Passive | E (Special 1) | Q (Special 2) |
|-----------|---------|----------------|----------------|
| **Goku** | Kaioken (damage buff below 30% HP) | Kamehameha | Instant Transmission |
| **Naruto** | Chakra Shroud (speed buff below 30% HP) | Rasengan Dash | Shadow Clone |
| **Sasuke** | Sharingan (counter damage below 30% HP) | Chidori Rush | Fireball Jutsu |
| **Luffy** | Haki (attacks ignore block below 40% HP) | Gum-Gum Gatling | Gear Second |
| **Gojo** | Six Eyes (2x energy regen below 35% HP) | Hollow Purple | Infinity |
| **Tanjiro** | Hinokami Kagura (one-time auto-dodge below 25% HP) | Water Breathing | Sun Breathing |
| **Deku** | One For All (damage boost below 30% HP) | Full Cowl | Detroit Smash |
| **Zoro** | Endurance (30% damage reduction below 25% HP) | Onigiri | Pommel Strike |
| **Eleven** | Nosebleed (+25% damage above 70 energy) | Telekinetic Throw | Psychic Freeze |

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

- Valley of the End (waterfall + sunset)
- Tournament of Power (cosmic void)
- Upside Down (stranger things mirror world)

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
