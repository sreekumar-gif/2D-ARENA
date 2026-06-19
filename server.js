import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);

// Allowed CORS origins - restrict to known clients
const ALLOWED_ORIGINS = [
  'http://localhost:5173',   // Vite dev server
  'http://localhost:3000',   // Production self-host
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
];

// Add custom origins from environment variable
if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').forEach(origin => {
    ALLOWED_ORIGINS.push(origin.trim());
  });
}

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. server-to-server, mobile apps)
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

// Serve static files from the dist folder if built
app.use(express.static(path.join(__dirname, 'dist')));

// Keep track of rooms
const rooms = new Map();

// Valid characters list
const VALID_CHARACTERS = ['goku', 'eleven', 'naruto', 'sasuke', 'luffy', 'zoro', 'gojo', 'deku', 'tanjiro'];

// Available battlegrounds (one per character's show)
const STAGES = ['valley-of-the-end', 'tournament-of-power', 'upside-down'];

// Valid combat event types
const VALID_COMBAT_EVENTS = ['take-damage', 'destroy-projectile', 'kamehameha-beam', 'tele-rock', 'shadow-clone', 'chidori-rush', 'fireball', 'gum-gum-gatling', 'hollow-purple', 'water-breathing', 'sun-breathing', 'full-cowl-beam'];

// Valid game states
const VALID_STATES = ['idle', 'running', 'jumping', 'blocking', 'hit', 'basic', 'm1', 'm2', 'ko'];

// Rate limiting: per-socket cooldowns
const rateLimits = new Map();
const RATE_LIMITS = {
  'sync-state': { maxPerSecond: 120, window: 1000 },     // 60fps sync, safety margin for high-refresh displays
  'combat-event': { maxPerSecond: 10, window: 1000 },    // max 10 combat events/sec
  'select-character': { maxPerSecond: 2, window: 1000 }, // character changes
  'player-ready': { maxPerSecond: 2, window: 3000 },     // ready signals
  'rematch-request': { maxPerSecond: 1, window: 5000 },  // rematch requests
  'rematch-accept': { maxPerSecond: 2, window: 3000 },   // rematch accepts
  'create-room': { maxPerSecond: 1, window: 5000 },      // 1 room per 5 sec
  'join-room': { maxPerSecond: 2, window: 3000 },        // 1 join per 1.5 sec
};

function checkRateLimit(socketId, event) {
  const limit = RATE_LIMITS[event];
  if (!limit) return true;

  const key = `${socketId}:${event}`;
  const now = Date.now();

  if (!rateLimits.has(key)) {
    rateLimits.set(key, { count: 1, windowStart: now });
    return true;
  }

  const entry = rateLimits.get(key);
  if (now - entry.windowStart > limit.window) {
    // Reset window
    entry.count = 1;
    entry.windowStart = now;
    return true;
  }

  entry.count++;
  return entry.count <= limit.maxPerSecond;
}

// Clean up rate limit entries periodically
setInterval(() => {
  const now = Date.now();
  const keysToDelete = [];
  for (const [key, entry] of rateLimits.entries()) {
    if (now - entry.windowStart > 10000) {
      keysToDelete.push(key);
    }
  }
  keysToDelete.forEach(k => rateLimits.delete(k));
}, 30000);

// Clean up abandoned rooms (rooms with only 1 player older than 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.players.length < 2 && now - room.createdAt > 300000) {
      console.log(`[GC] Removing abandoned room ${code} (age: ${Math.floor((now - room.createdAt) / 1000)}s)`);
      rooms.delete(code);
    }
  }
}, 60000);

// Helper to generate 4-digit code
function generateRoomCode() {
  let code;
  let attempts = 0;
  do {
    code = Math.floor(1000 + Math.random() * 9000).toString();
    if (++attempts > 100) return null;
  } while (rooms.has(code));
  return code;
}

// Helper to validate room code format
function isValidRoomCode(code) {
  return typeof code === 'string' && /^\d{4}$/.test(code.trim());
}

// Helper to find which room a socket belongs to
function findSocketRoom(socketId) {
  for (const [code, room] of rooms.entries()) {
    if (room.players.some(p => p.id === socketId)) {
      return { code, room };
    }
  }
  return null;
}

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // 1. Create Room
  socket.on('create-room', () => {
    if (!checkRateLimit(socket.id, 'create-room')) {
      return socket.emit('join-failed', 'Too many requests. Please wait.');
    }

    // Check if this socket is already in a room
    if (findSocketRoom(socket.id)) {
      return socket.emit('join-failed', 'You are already in a room.');
    }

    const code = generateRoomCode();
    const room = {
      code: code,
      createdAt: Date.now(),
      players: [
        {
          id: socket.id,
          number: 1,
          character: null,
          ready: false,
          name: 'Player 1',
          health: 100,
          energy: 0
        }
      ],
      gameState: { active: false }
    };
    rooms.set(code, room);
    socket.join(code);
    
    socket.emit('room-created', { code, playerNumber: 1 });
    console.log(`Room created: ${code} by socket ${socket.id}`);
  });

  // 2. Join Room
  socket.on('join-room', (code) => {
    if (!checkRateLimit(socket.id, 'join-room')) {
      return socket.emit('join-failed', 'Too many requests. Please wait.');
    }

    if (!isValidRoomCode(code)) {
      return socket.emit('join-failed', 'Invalid room code format.');
    }

    const cleanCode = code.trim();
    const room = rooms.get(cleanCode);

    if (!room) {
      socket.emit('join-failed', 'Room code not found.');
      return;
    }

    if (room.players.length >= 2) {
      socket.emit('join-failed', 'Room is already full.');
      return;
    }

    // Check if this socket is already in a room
    if (findSocketRoom(socket.id)) {
      return socket.emit('join-failed', 'You are already in a room.');
    }

    // Add Player 2
    room.players.push({
      id: socket.id,
      number: 2,
      character: null,
      ready: false,
      name: 'Player 2',
      health: 100,
      energy: 0
    });
    
    // Guard against race condition: if two clients joined simultaneously, roll back
    if (room.players.length > 2) {
      room.players.pop();
      return socket.emit('join-failed', 'Room filled up.');
    }
    
    socket.join(cleanCode);
    
    socket.emit('room-joined', { code: cleanCode, playerNumber: 2 });
    
    // Notify both players that the room is ready (transition to Character Select)
    io.to(cleanCode).emit('room-ready', {
      players: room.players.map(p => ({ number: p.number, id: p.id }))
    });
    
    console.log(`Socket ${socket.id} joined room: ${cleanCode}`);
  });

  // 3. Select Character
  socket.on('select-character', ({ code, character }) => {
    if (!checkRateLimit(socket.id, 'select-character')) return;
    if (!code || !character) return;
    if (!isValidRoomCode(code)) return;

    const room = rooms.get(code);
    if (!room) return;

    // Don't allow character changes during an active game
    if (room.gameState.active) return;

    // Validate character
    if (!VALID_CHARACTERS.includes(character)) return;

    const player = room.players.find(p => p.id === socket.id);
    if (player) {
      player.character = character;
      
      // Broadcast character selection to the other player in the room
      socket.to(code).emit('opponent-selected-character', {
        playerNumber: player.number,
        character: character
      });
      console.log(`Room ${code}: Player ${player.number} selected character ${character}`);
    }
  });

  // 4. Player Ready
  socket.on('player-ready', ({ code }) => {
    if (!checkRateLimit(socket.id, 'player-ready')) return;
    if (!code) return;
    if (!isValidRoomCode(code)) return;

    const room = rooms.get(code);
    if (!room) return;

    // Don't allow readying if game is already active
    if (room.gameState.active) return;

    const player = room.players.find(p => p.id === socket.id);
    if (player) {
      player.ready = true;
      
      // Let the other player know
      socket.to(code).emit('opponent-ready', { playerNumber: player.number });
      
      // Check if all players are ready
      const allReady = room.players.length === 2 && room.players.every(p => p.ready);
      if (allReady) {
        room.gameState.active = true;
        
        // Pick a random stage for this match
        const stage = STAGES[Math.floor(Math.random() * STAGES.length)];

        // Let's start the game!
        io.to(code).emit('start-game', {
          players: room.players.map(p => ({
            number: p.number,
            character: p.character
          })),
          stage
        });
        console.log(`Room ${code}: Starting the battle! Stage: ${stage}`);
      }
    }
  });

  // 5. Game Input & State Synchronization Relay
  socket.on('sync-state', ({ code, state }) => {
    if (!checkRateLimit(socket.id, 'sync-state')) return;
    if (!code || !state || typeof state !== 'object') return;

    // Validate the sender is in this room
    const room = rooms.get(code);
    if (!room || !room.players.some(p => p.id === socket.id)) return;

    // Sanitize state - only allow expected numeric/boolean fields
    const sanitized = {
      x: Math.max(-200, Math.min(1200, Number(state.x) || 0)),
      y: Math.max(-200, Math.min(800, Number(state.y) || 0)),
      vx: Math.max(-20, Math.min(20, Number(state.vx) || 0)),
      vy: Math.max(-20, Math.min(20, Number(state.vy) || 0)),
      facingLeft: !!state.facingLeft,
      health: Math.max(0, Math.min(100, Number(state.health) || 0)),
      energy: Math.max(0, Math.min(100, Number(state.energy) || 0)),
      state: VALID_STATES.includes(state.state) ? state.state : 'idle',
      stateTimer: Math.max(0, Math.min(200, Number(state.stateTimer) || 0)),
      isFrozen: !!state.isFrozen,
      freezeTimer: Math.max(0, Math.min(200, Number(state.freezeTimer) || 0)),
      kaiokenActive: !!state.kaiokenActive,
      chakraShroudActive: !!state.chakraShroudActive,
      nosebleedActive: !!state.nosebleedActive,
      sharinganActive: !!state.sharinganActive,
      hakiActive: !!state.hakiActive,
      enduranceActive: !!state.enduranceActive,
      sixEyesActive: !!state.sixEyesActive,
      fullCowlActive: !!state.fullCowlActive,
      oneForAllActive: !!state.oneForAllActive,
      hinokamiActive: !!state.hinokamiActive,
      gearSecondActive: !!state.gearSecondActive,
      isDead: !!state.isDead
    };

    // Update server-side health/energy tracking
    const serverPlayer = room.players.find(p => p.id === socket.id);
    if (serverPlayer) {
      serverPlayer.health = sanitized.health;
      serverPlayer.energy = sanitized.energy;
    }

    socket.to(code).emit('opponent-sync', sanitized);
  });

  // 6. Combat Events (e.g. attacks, hits, spawns)
  socket.on('combat-event', ({ code, eventData }) => {
    if (!checkRateLimit(socket.id, 'combat-event')) return;
    if (!code || !eventData || typeof eventData !== 'object') return;

    // Validate the sender is in this room
    const room = rooms.get(code);
    if (!room || !room.players.some(p => p.id === socket.id)) return;

    // Validate event type
    if (!VALID_COMBAT_EVENTS.includes(eventData.type)) return;

    // Sanitize event data based on type
    let sanitized = { type: eventData.type };

    switch (eventData.type) {
      case 'take-damage':
        sanitized.damage = Math.max(0, Math.min(100, Number(eventData.damage) || 0));
        sanitized.knockbackX = Math.max(-20, Math.min(20, Number(eventData.knockbackX) || 0));
        sanitized.isKnockup = !!eventData.isKnockup;
        break;
      case 'destroy-projectile':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        break;
      case 'kamehameha-beam':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        sanitized.x = Number(eventData.x) || 0;
        sanitized.y = Number(eventData.y) || 0;
        sanitized.facingLeft = !!eventData.facingLeft;
        break;
      case 'tele-rock':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        sanitized.x = Number(eventData.x) || 0;
        sanitized.y = Number(eventData.y) || 0;
        sanitized.vx = Number(eventData.vx) || 0;
        break;
      case 'shadow-clone':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        sanitized.x = Number(eventData.x) || 0;
        sanitized.y = Number(eventData.y) || 0;
        sanitized.vx = Number(eventData.vx) || 0;
        break;
      case 'fireball':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        sanitized.x = Number(eventData.x) || 0;
        sanitized.y = Number(eventData.y) || 0;
        sanitized.vx = Number(eventData.vx) || 0;
        break;
      case 'hollow-purple':
        sanitized.id = typeof eventData.id === 'string' ? eventData.id.slice(0, 20) : '';
        sanitized.x = Number(eventData.x) || 0;
        sanitized.y = Number(eventData.y) || 0;
        sanitized.facingLeft = !!eventData.facingLeft;
        break;
      default:
        return;
    }

    socket.to(code).emit('opponent-combat-event', sanitized);
  });

  // 7. Request Rematch
  socket.on('rematch-request', ({ code }) => {
    if (!checkRateLimit(socket.id, 'rematch-request')) return;
    if (!code) return;

    const room = rooms.get(code);
    if (!room) return;

    // Validate sender is in this room
    const sender = room.players.find(p => p.id === socket.id);
    if (!sender) return;

    // Only allow rematch request when game was active (match ended)
    if (!room.gameState.active) return;

    // Reset both players for rematch (return to character select)
    room.players.forEach(p => {
      p.ready = false;
      p.character = null;
      p.health = 100;
      p.energy = 0;
    });
    room.gameState.active = false;
    
    socket.to(code).emit('rematch-offered');
  });

  socket.on('rematch-accept', ({ code }) => {
    if (!checkRateLimit(socket.id, 'rematch-accept')) return;
    if (!code) return;

    const room = rooms.get(code);
    if (!room) return;

    // Validate sender is in this room
    const sender = room.players.find(p => p.id === socket.id);
    if (!sender) return;

    // Only allow accept if game has ended (rematch-request already set active=false)
    if (room.gameState.active) return;

    // Reset both players
    room.players.forEach(p => {
      p.ready = false;
      p.character = null;
      p.health = 100;
      p.energy = 0;
    });
    room.gameState.active = false;

    io.to(code).emit('rematch-confirmed');
  });

  // 8. Disconnect Handling
  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
    
    // Clean up rooms this player was in
    for (const [code, room] of rooms.entries()) {
      const playerIndex = room.players.findIndex(p => p.id === socket.id);
      if (playerIndex !== -1) {
        const player = room.players[playerIndex];
        console.log(`Player ${player.number} left room ${code}`);
        
        // Notify the remaining player (use io.to since socket is disconnecting)
        io.to(code).emit('opponent-disconnected');
        
        // Remove room
        rooms.delete(code);
        console.log(`Room ${code} destroyed due to disconnection.`);
        break;
      }
    }

    // Clean up rate limit entries for this socket
    for (const [key] of rateLimits.entries()) {
      if (key.startsWith(socket.id)) {
        rateLimits.delete(key);
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
  console.log(`[Server] Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
});
