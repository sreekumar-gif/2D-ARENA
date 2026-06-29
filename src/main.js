// ==========================================================================
// 2d_arena - Main Application Entry Point
// ==========================================================================

import { io } from 'socket.io-client';
import { GameEngine } from './game/GameEngine.js';

// ---- Character Data Registry ----
const CHARACTER_DATA = {
  goku: {
    name: 'Goku',
    origin: 'Dragon Ball',
    desc: 'A legendary Saiyan warrior with unmatched speed and devastating energy attacks.',
    basic: 'Saiyan Punch',
    m1: 'Kamehameha',
    m2: 'Instant Transmission',
    passive: 'Kaioken (Speed boost below 40% HP)'
  },
  naruto: {
    name: 'Naruto',
    origin: 'Naruto Shippuden',
    desc: 'An agile ninja who uses shadow clones and devastating chakra-based attacks.',
    basic: 'Shinobi Strike',
    m1: 'Rasengan Dash',
    m2: 'Shadow Clone',
    passive: 'Nine-Tails Chakra (Speed boost below 35% HP)'
  },
  luffy: {
    name: 'Luffy',
    origin: 'One Piece',
    desc: 'A rubber pirate captain with Gum-Gum powers and unbreakable willpower.',
    basic: 'Gum-Gum Punch',
    m1: 'Gum-Gum Gatling',
    m2: 'Gear Second',
    passive: 'Haki (Attacks ignore block below 40% HP)'
  }
};

// ---- Sound System (Web Audio API) ----
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playSound(type) {
  try {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    // Basic punch/slash: short noise burst
    if (type === 'basic') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    // Energy charge: rising tone
    if (type === 'charge') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.3);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Beam/projectile: whoosh
    if (type === 'beam') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.4);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }

    // Hit impact
    if (type === 'hit') {
      const bufferSize = ctx.sampleRate * 0.06;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      noise.connect(gain).connect(ctx.destination);
      noise.start(now);
    }

    // KO explosion
    if (type === 'ko') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.5);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    }

    // Jump
    if (type === 'jump') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(500, now + 0.1);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Block
    if (type === 'block') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Special ability
    if (type === 'special') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.3);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Fire/element
    if (type === 'fire') {
      const bufferSize = ctx.sampleRate * 0.15;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.5;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2000, now);
      filter.frequency.exponentialRampToValueAtTime(200, now + 0.15);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
    }

    // Freeze
    if (type === 'freeze') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.3);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  } catch (e) { /* audio not supported */ }
}

// ---- Draw Character Faces on Selection Grid ----
const CHAR_FACE_FNS = {
    goku: (ctx) => {
      const drawSpike = (x1, y1, x2, y2, x3, y3) => {
        ctx.fillStyle = '#050508';
        ctx.beginPath();
        ctx.moveTo(x1 - 1, y1 - 1);
        ctx.lineTo(x2, y2 - 2);
        ctx.lineTo(x3 + 1, y3 + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#16161a';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4b4c52';
        ctx.beginPath();
        ctx.moveTo(x1 + 1, y1 + 1);
        ctx.lineTo(x2, y2 + 1);
        ctx.lineTo((x1 + x3) / 2, (y1 + y3) / 2);
        ctx.closePath();
        ctx.fill();
      };
      // Hair base block
      ctx.fillStyle = '#16161a';
      ctx.fillRect(6, 0, 20, 8);
      ctx.fillStyle = '#0a0a0d';
      ctx.fillRect(6, 6, 20, 2);
      ctx.fillStyle = '#4b4c52';
      ctx.fillRect(6, 0, 20, 2);
      // Left spike
      drawSpike(8, 8, 1, 0, 12, 0);
      // Top central spike
      drawSpike(10, 2, 16, -6, 22, 2);
      // Right spike
      drawSpike(24, 8, 31, 0, 20, 0);
      // Face
      ctx.fillStyle = '#ffd0a1';
      ctx.fillRect(6, 8, 20, 18);
      ctx.fillStyle = '#e0a972';
      ctx.fillRect(6, 22, 20, 4);
      // Orange gi collar
      ctx.fillStyle = '#ff5b00';
      ctx.fillRect(6, 26, 20, 6);
      ctx.fillStyle = '#c43d00';
      ctx.fillRect(6, 30, 20, 2);
      // Blue sash
      ctx.fillStyle = '#003cff';
      ctx.fillRect(8, 26, 16, 3);
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(10, 14, 5, 4);
      ctx.fillRect(18, 14, 5, 4);
      ctx.fillStyle = '#222';
      ctx.fillRect(12, 14, 2, 4);
      ctx.fillRect(20, 14, 2, 4);
      // Mouth
      ctx.fillStyle = '#c08060';
      ctx.fillRect(14, 21, 4, 2);
    },
    naruto: (ctx) => {
      const drawSpike = (x1, y1, x2, y2, x3, y3) => {
        ctx.fillStyle = '#050508';
        ctx.beginPath();
        ctx.moveTo(x1 - 1, y1 - 1);
        ctx.lineTo(x2, y2 - 2);
        ctx.lineTo(x3 + 1, y3 + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffdd00';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
      };
      // Hair base block
      ctx.fillStyle = '#ffdd00';
      ctx.fillRect(6, 0, 20, 8);
      ctx.fillStyle = '#cca700';
      ctx.fillRect(6, 6, 20, 2);
      ctx.fillStyle = '#fff575';
      ctx.fillRect(6, 0, 20, 2);
      // Three spiky tufts
      drawSpike(8, 8, 11, -2, 14, 8);
      drawSpike(14, 8, 18, -4, 22, 8);
      drawSpike(20, 8, 25, -2, 28, 8);
      // Face
      ctx.fillStyle = '#ffd0a1';
      ctx.fillRect(6, 8, 20, 18);
      ctx.fillStyle = '#e0a972';
      ctx.fillRect(6, 22, 20, 4);
      // Headband
      ctx.fillStyle = '#0033cc';
      ctx.fillRect(6, 8, 20, 4);
      ctx.fillStyle = '#9e9e9e';
      ctx.fillRect(13, 8, 6, 4);
      // Orange collar
      ctx.fillStyle = '#ff6200';
      ctx.fillRect(6, 26, 20, 6);
      ctx.fillStyle = '#cc4b00';
      ctx.fillRect(6, 30, 20, 2);
      // Eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(10, 14, 5, 3);
      ctx.fillRect(18, 14, 5, 3);
      ctx.fillStyle = '#00aeff';
      ctx.fillRect(12, 14, 2, 3);
      ctx.fillRect(20, 14, 2, 3);
      // Whiskers
      ctx.fillStyle = '#c09070';
      ctx.fillRect(8, 18, 3, 1);
      ctx.fillRect(21, 18, 3, 1);
    },
    luffy: (ctx) => {
      // Straw hat
      ctx.fillStyle = '#e8c840';
      ctx.fillRect(2, 0, 28, 6);
      ctx.fillRect(0, 4, 32, 4);
      ctx.fillStyle = '#f0d860';
      ctx.fillRect(8, 1, 16, 2);
      ctx.fillStyle = '#cc2200';
      ctx.fillRect(2, 3, 28, 2);
      // Face
      ctx.fillStyle = '#f5c89a';
      ctx.fillRect(6, 8, 20, 18);
      ctx.fillStyle = '#d4a070';
      ctx.fillRect(6, 22, 20, 4);
      // Red vest
      ctx.fillStyle = '#cc2200';
      ctx.fillRect(6, 26, 20, 8);
      ctx.fillStyle = '#991100';
      ctx.fillRect(6, 32, 20, 2);
      // Open chest skin
      ctx.fillStyle = '#f5c89a';
      ctx.fillRect(12, 26, 8, 6);
      // Eyes
      ctx.fillStyle = '#222';
      ctx.fillRect(10, 14, 5, 4);
      ctx.fillRect(18, 14, 5, 4);
      // Big smile
      ctx.fillStyle = '#c08060';
      ctx.fillRect(12, 20, 8, 3);
      // Scar under eye (X shape)
      ctx.strokeStyle = '#a07050';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(9, 16); ctx.lineTo(13, 20);
      ctx.moveTo(13, 16); ctx.lineTo(9, 20);
      ctx.stroke();
    }
};

function drawCharFaces() {
  Object.entries(CHAR_FACE_FNS).forEach(([charKey, drawFn]) => {
    const container = document.getElementById(`face-${charKey}`);
    if (!container) return;
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 34;
    canvas.style.width = '64px';
    canvas.style.height = '64px';
    canvas.style.imageRendering = 'pixelated';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(0, 2);
    drawFn(ctx);
    ctx.restore();
    container.appendChild(canvas);
  });
}

function setPreviewFace(previewEl, charKey) {
  const drawFn = CHAR_FACE_FNS[charKey];
  if (!drawFn) return;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 34;
  canvas.style.cssText = 'width:100px;height:100px;image-rendering:pixelated;image-rendering:crisp-edges;border-radius:8px;';
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(0, 2);
  drawFn(ctx);
  ctx.restore();
  previewEl.innerHTML = '';
  previewEl.appendChild(canvas);
}

// ---- App State ----
let socket = null;
let gameEngine = null;
let currentScreen = 'menu';
let roomCode = null;
let playerNumber = null;
let selectedCharacter = null;
let playerLockedIn = false;
let energyRegenInterval = null;
let rematchRequested = false;
let isBotMode = false;
let botDifficulty = 'medium';
let joinPollTimeout = null;
let createPollTimeout = null;
const PLAYABLE_CHARS = ['goku', 'naruto', 'luffy'];

// ---- DOM References ----
const screens = {
  menu: document.getElementById('screenMenu'),
  lobby: document.getElementById('screenLobby'),
  charSelect: document.getElementById('screenCharSelect'),
  game: document.getElementById('screenGame')
};

const overlays = {
  end: document.getElementById('screenEndOverlay'),
  disconnect: document.getElementById('screenDisconnectOverlay'),
  difficulty: document.getElementById('screenDifficulty')
};

// ---- Screen Transition ----
function showScreen(name) {
  // Hide all screens
  Object.values(screens).forEach(s => s.classList.remove('active'));
  Object.values(overlays).forEach(o => o.classList.remove('active'));

  if (screens[name]) {
    screens[name].classList.add('active');
  }
  currentScreen = name;
}

// ---- Connect to Socket.io Server ----
function connectSocket() {
  // Reuse existing connection if still active
  if (socket && socket.connected) return;

  // Clean up old socket if it exists but is disconnected
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  // Connect to the backend server on port 3000
  const serverUrl = window.location.hostname === 'localhost'
    ? 'http://localhost:3000'
    : `${window.location.protocol}//${window.location.hostname}:3000`;

  socket = io(serverUrl, {
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000
  });

  socket.on('connect', () => {});

  socket.on('disconnect', () => {});

  socket.on('reconnect', (attempt) => {
    // Update game engine's socket reference if a game is active
    if (gameEngine && !gameEngine.isBotMode) {
      gameEngine.socket = socket;
      gameEngine.initSocketListeners();
    }
  });

  socket.on('reconnect_error', () => {});

  socket.on('reconnect_failed', () => {
    document.getElementById('joinErrorMessage').innerText = 'Connection lost. Please refresh.';
  });

  // --- Room Events ---

  socket.on('room-created', (data) => {
    try {
      roomCode = data.code;
      playerNumber = data.playerNumber;
      document.getElementById('labelRoomCode').innerText = roomCode;
      showScreen('lobby');
    } catch (err) {
      console.error('[Socket] Error in room-created:', err);
    }
  });

  socket.on('join-failed', (msg) => {
    try {
      document.getElementById('joinErrorMessage').innerText = msg;
      setTimeout(() => {
        document.getElementById('joinErrorMessage').innerText = '';
      }, 3000);
    } catch (err) {
      console.error('[Socket] Error in join-failed:', err);
    }
  });

  socket.on('room-joined', (data) => {
    try {
      roomCode = data.code;
      playerNumber = data.playerNumber;
    } catch (err) {
      console.error('[Socket] Error in room-joined:', err);
    }
  });

  socket.on('room-ready', () => {
    try {
      // Both players are in the room — transition to Character Select
      selectedCharacter = null;
      resetCharSelectUI();
      showScreen('charSelect');
    } catch (err) {
      console.error('[Socket] Error in room-ready:', err);
    }
  });

  // --- Character Select Events ---

  socket.on('opponent-selected-character', (data) => {
    try {
      const previewEl = playerNumber === 1
        ? document.getElementById('p2Preview')
        : document.getElementById('p1Preview');
      const nameEl = playerNumber === 1
        ? document.getElementById('p2PreviewName')
        : document.getElementById('p1PreviewName');

      const charData = CHARACTER_DATA[data.character];
      if (charData) {
        setPreviewFace(previewEl, data.character);
        nameEl.innerText = charData.name.toUpperCase();
      }
    } catch (err) {
      console.error('[Socket] Error in opponent-selected-character:', err);
    }
  });

  socket.on('opponent-ready', (data) => {
    try {
      const statusEl = playerNumber === 1
        ? document.getElementById('p2ReadyStatus')
        : document.getElementById('p1ReadyStatus');
      statusEl.innerText = 'LOCKED IN!';
      statusEl.classList.add('ready-locked');
    } catch (err) {
      console.error('[Socket] Error in opponent-ready:', err);
    }
  });

  socket.on('start-game', (data) => {
    try {
      startGame(data.players, data.stage);
    } catch (err) {
      console.error('[Socket] Error in start-game:', err);
    }
  });

  // --- Disconnect Events ---

  socket.on('opponent-disconnected', () => {
    try {
      stopEnergyRegen();
      if (gameEngine) {
        gameEngine.destroy();
        gameEngine = null;
      }
      overlays.disconnect.classList.add('active');
    } catch (err) {
      console.error('[Socket] Error in opponent-disconnected:', err);
    }
  });

  // --- Rematch Events ---

  socket.on('rematch-offered', () => {
    try {
      document.getElementById('rematchStatusMsg').innerText = 'Opponent wants a rematch!';
      document.getElementById('rematchBtnText').innerText = 'ACCEPT REMATCH';
    } catch (err) {
      console.error('[Socket] Error in rematch-offered:', err);
    }
  });

  socket.on('rematch-confirmed', () => {
    try {
      // Both accepted — go back to character select
      overlays.end.classList.remove('active');
      rematchRequested = false;
      document.getElementById('rematchBtnText').innerText = 'REQUEST REMATCH';
      document.getElementById('rematchStatusMsg').innerText = '';
      if (gameEngine) {
        gameEngine.destroy();
        gameEngine = null;
      }
      selectedCharacter = null;
      resetCharSelectUI();
      showScreen('charSelect');
    } catch (err) {
      console.error('[Socket] Error in rematch-confirmed:', err);
    }
  });
}

// ---- Menu Button Handlers ----
function initMenuHandlers() {
  // Create Room
  document.getElementById('btnCreateRoom').addEventListener('click', () => {
    if (!socket || !socket.connected) connectSocket();
    // Small delay to ensure connection is established
    if (createPollTimeout) clearTimeout(createPollTimeout);
    let attempts = 0;
    const maxAttempts = 50;
    const tryCreate = () => {
      if (socket.connected) {
        socket.emit('create-room');
      } else if (++attempts < maxAttempts) {
        createPollTimeout = setTimeout(tryCreate, 200);
      } else {
        document.getElementById('joinErrorMessage').innerText = 'Connection timed out. Please try again.';
      }
    };
    tryCreate();
  });

  // Join Room
  document.getElementById('btnJoinRoom').addEventListener('click', () => {
    const code = document.getElementById('inputRoomCode').value.trim();
    if (!/^\d{4}$/.test(code)) {
      document.getElementById('joinErrorMessage').innerText = 'Please enter a valid 4-digit code.';
      setTimeout(() => {
        document.getElementById('joinErrorMessage').innerText = '';
      }, 3000);
      return;
    }
    if (!socket || !socket.connected) connectSocket();
    if (joinPollTimeout) clearTimeout(joinPollTimeout);
    let attempts = 0;
    const maxAttempts = 50;
    const tryJoin = () => {
      if (socket.connected) {
        socket.emit('join-room', code);
      } else if (++attempts < maxAttempts) {
        joinPollTimeout = setTimeout(tryJoin, 200);
      } else {
        document.getElementById('joinErrorMessage').innerText = 'Connection timed out. Please try again.';
      }
    };
    tryJoin();
  });

  // Allow Enter key on code input
  document.getElementById('inputRoomCode').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('btnJoinRoom').click();
    }
  });

  // Leave Lobby
  document.getElementById('btnLeaveLobby').addEventListener('click', () => {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    roomCode = null;
    playerNumber = null;
    showScreen('menu');
  });

  // Copy Room Code
  document.getElementById('btnCopyCode').addEventListener('click', () => {
    if (roomCode) {
      navigator.clipboard.writeText(roomCode).then(() => {
        const btn = document.getElementById('btnCopyCode');
        btn.style.color = '#39ff14';
        setTimeout(() => { btn.style.color = ''; }, 1500);
      }).catch(() => {});
    }
  });

  // VS Bot button — show difficulty picker
  document.getElementById('btnVsBot').addEventListener('click', () => {
    overlays.difficulty.classList.add('active');
  });

  // Difficulty selection
  document.querySelectorAll('.difficulty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      botDifficulty = btn.getAttribute('data-difficulty');
      isBotMode = true;
      overlays.difficulty.classList.remove('active');
      selectedCharacter = null;
      resetCharSelectUI();
      playerNumber = 1;

      // Update P2 box label for bot mode
      const p2Tag = document.querySelector('.p2-tag');
      if (p2Tag) p2Tag.innerText = 'BOT';
      const p2Status = document.getElementById('p2ReadyStatus');
      if (p2Status) {
        p2Status.innerText = 'Waiting...';
        p2Status.classList.remove('ready-locked');
      }

      showScreen('charSelect');
    });
  });

  // Cancel difficulty selector
  document.getElementById('btnCancelDifficulty').addEventListener('click', () => {
    overlays.difficulty.classList.remove('active');
  });
}

// ---- Character Select Handlers ----
function initCharSelectHandlers() {
  const charCards = document.querySelectorAll('.char-card');
  const lockBtn = document.getElementById('btnLockIn');

  charCards.forEach(card => {
    card.addEventListener('click', () => {
      const charKey = card.getAttribute('data-char');
      if (!charKey || !CHARACTER_DATA[charKey]) return;
      if (playerLockedIn) return;

      // Deselect all cards
      charCards.forEach(c => c.classList.remove('selected'));
      // Select clicked one
      card.classList.add('selected');

      selectedCharacter = charKey;

      // Update own preview box
      const data = CHARACTER_DATA[charKey];
      const previewEl = playerNumber === 1
        ? document.getElementById('p1Preview')
        : document.getElementById('p2Preview');
      const nameEl = playerNumber === 1
        ? document.getElementById('p1PreviewName')
        : document.getElementById('p2PreviewName');

      setPreviewFace(previewEl, charKey);
      nameEl.innerText = data.name.toUpperCase();

      // Enable lock button
      lockBtn.disabled = false;

      // Emit selection to server (skip in bot mode)
      if (!isBotMode) {
        socket.emit('select-character', { code: roomCode, character: charKey });
      }
    });
  });

  // Lock In Button
  lockBtn.addEventListener('click', () => {
    if (!selectedCharacter) return;

    playerLockedIn = true;
    lockBtn.disabled = true;
    lockBtn.querySelector('.btn-text') 
      ? lockBtn.querySelector('.btn-text').innerText = 'LOCKED IN!'
      : lockBtn.innerText = 'LOCKED IN!';

    charCards.forEach(c => { c.style.pointerEvents = 'none'; c.style.opacity = '0.5'; });

    const statusEl = playerNumber === 1
      ? document.getElementById('p1ReadyStatus')
      : document.getElementById('p2ReadyStatus');
    statusEl.innerText = 'LOCKED IN!';
    statusEl.classList.add('ready-locked');

    if (isBotMode) {
      // Bot mode: pick random bot character and start immediately
      const charKeys = PLAYABLE_CHARS;
      let botChar;
      do {
        botChar = charKeys[Math.floor(Math.random() * charKeys.length)];
      } while (botChar === selectedCharacter);

      // Show bot selection on P2 side
      const botData = CHARACTER_DATA[botChar];
      const p2Preview = document.getElementById('p2Preview');
      const p2Name = document.getElementById('p2PreviewName');
      const p2Status = document.getElementById('p2ReadyStatus');
      setPreviewFace(p2Preview, botChar);
      p2Name.innerText = botData.name.toUpperCase();
      p2Status.innerText = 'LOCKED IN!';
      p2Status.classList.add('ready-locked');

      // Pick random stage
      const stages = ['tournament-of-power', 'valley-of-the-end', 'marineford'];
      const stage = stages[Math.floor(Math.random() * stages.length)];

      // Start game after short delay
      setTimeout(() => {
        startBotGame(selectedCharacter, botChar, stage);
      }, 800);
    } else {
      socket.emit('player-ready', { code: roomCode });
    }
  });

  // Back to Menu
  document.getElementById('btnBackToLobby').addEventListener('click', () => {
    if (!isBotMode && socket) {
      socket.disconnect();
      socket = null;
    }
    roomCode = null;
    playerNumber = null;
    selectedCharacter = null;
    isBotMode = false;
    showScreen('menu');
  });
}

// ---- Reset Character Select UI ----
function resetCharSelectUI() {
  playerLockedIn = false;
  selectedCharacter = null;

  // Clear selections
  document.querySelectorAll('.char-card').forEach(c => {
    c.classList.remove('selected');
    c.style.pointerEvents = '';
    c.style.opacity = '';
  });

  // Reset P2 tag back to default
  const p2Tag = document.querySelector('.p2-tag');
  if (p2Tag) p2Tag.innerText = 'PLAYER 2';

  // Reset previews
  ['p1Preview', 'p2Preview'].forEach(id => {
    document.getElementById(id).innerHTML = '<div class="char-placeholder">SELECTING...</div>';
  });
  ['p1PreviewName', 'p2PreviewName'].forEach(id => {
    document.getElementById(id).innerText = '---';
  });
  ['p1ReadyStatus', 'p2ReadyStatus'].forEach(id => {
    const el = document.getElementById(id);
    el.innerText = 'Choosing...';
    el.classList.remove('ready-locked');
  });

  // Reset lock button
  const lockBtn = document.getElementById('btnLockIn');
  lockBtn.disabled = true;
  if (lockBtn.querySelector('.btn-text')) {
    lockBtn.querySelector('.btn-text').innerText = 'LOCK IN CHAMPION';
  } else {
    lockBtn.innerText = 'LOCK IN CHAMPION';
  }
}

// ---- Start Game ----
function startGame(players, stage) {
  const p1Data = players.find(p => p.number === 1);
  const p2Data = players.find(p => p.number === 2);

  if (!p1Data || !p2Data || !p1Data.character || !p2Data.character) {
    console.error('[Game] Invalid player data received');
    return;
  }

  // Set HUD names
  document.getElementById('hudP1Name').innerText = `${CHARACTER_DATA[p1Data.character].name.toUpperCase()} (P1)`;
  document.getElementById('hudP2Name').innerText = `${CHARACTER_DATA[p2Data.character].name.toUpperCase()} (P2)`;
  document.getElementById('hudRoomCode').innerText = `ROOM: ${roomCode}`;
  document.getElementById('hudTimer').innerText = '99';

  // Reset HP/Energy bars
  ['hudP1Hp', 'hudP1HpDelay', 'hudP2Hp', 'hudP2HpDelay'].forEach(id => {
    document.getElementById(id).style.width = '100%';
  });
  ['hudP1Energy', 'hudP2Energy'].forEach(id => {
    document.getElementById(id).style.width = '0%';
  });
  document.getElementById('hudP1HpText').innerText = '100 / 100';
  document.getElementById('hudP2HpText').innerText = '100 / 100';

  // Hide game banner initially
  const banner = document.getElementById('gameBanner');
  banner.className = 'game-banner';

  // Switch to game screen
  showScreen('game');

  // Resize canvas to match container
  const container = document.getElementById('canvasContainer');
  const canvas = document.getElementById('gameCanvas');
  canvas.width = 960;
  canvas.height = 540;

  // Create GameEngine
  try {
    if (gameEngine) {
      gameEngine.destroy();
      gameEngine = null;
    }
    gameEngine = new GameEngine(canvas, socket, roomCode, playerNumber, p1Data.character, p2Data.character, stage, false, null, playSound);
    gameEngine.start();
    startEnergyRegen();
  } catch (err) {
    console.error('[Game] Failed to start game:', err);
    showScreen('menu');
  }
}

// ---- Start Bot Game ----
function startBotGame(p1Char, p2Char, stage) {
  // Set HUD names
  document.getElementById('hudP1Name').innerText = `${CHARACTER_DATA[p1Char].name.toUpperCase()} (YOU)`;
  document.getElementById('hudP2Name').innerText = `${CHARACTER_DATA[p2Char].name.toUpperCase()} (BOT)`;
  document.getElementById('hudRoomCode').innerText = `VS BOT - ${botDifficulty.toUpperCase()}`;

  // Reset HP/Energy bars
  ['hudP1Hp', 'hudP1HpDelay', 'hudP2Hp', 'hudP2HpDelay'].forEach(id => {
    document.getElementById(id).style.width = '100%';
  });
  ['hudP1Energy', 'hudP2Energy'].forEach(id => {
    document.getElementById(id).style.width = '0%';
  });
  document.getElementById('hudP1HpText').innerText = '100 / 100';
  document.getElementById('hudP2HpText').innerText = '100 / 100';

  // Hide game banner initially
  const banner = document.getElementById('gameBanner');
  banner.className = 'game-banner';

  // Switch to game screen
  showScreen('game');

  // Resize canvas
  const canvas = document.getElementById('gameCanvas');
  canvas.width = 960;
  canvas.height = 540;

  // Create GameEngine in bot mode (socket = null, isBotMode = true)
  try {
    if (gameEngine) {
      gameEngine.destroy();
      gameEngine = null;
    }
    gameEngine = new GameEngine(canvas, null, 'BOT', 1, p1Char, p2Char, stage, true, botDifficulty, playSound);
    gameEngine.start();
    startEnergyRegen();
  } catch (err) {
    console.error('[Game] Failed to start bot game:', err);
    showScreen('menu');
  }
}

// ---- End Screen Handlers ----
function initEndScreenHandlers() {
  document.getElementById('btnRematch').addEventListener('click', () => {
    const btnText = document.getElementById('rematchBtnText');

    if (isBotMode) {
      // Bot mode: go back to character select
      overlays.end.classList.remove('active');
      stopEnergyRegen();
      if (gameEngine) {
        gameEngine.destroy();
        gameEngine = null;
      }
      rematchRequested = false;
      document.getElementById('rematchBtnText').innerText = 'REQUEST REMATCH';
      document.getElementById('rematchStatusMsg').innerText = '';

      selectedCharacter = null;
      resetCharSelectUI();
      const p2Tag = document.querySelector('.p2-tag');
      if (p2Tag) p2Tag.innerText = 'BOT';
      showScreen('charSelect');
      return;
    }

    if (btnText.innerText === 'ACCEPT REMATCH') {
      socket.emit('rematch-accept', { code: roomCode });
      return;
    }

    if (!rematchRequested) {
      rematchRequested = true;
      socket.emit('rematch-request', { code: roomCode });
      btnText.innerText = 'WAITING...';
      document.getElementById('rematchStatusMsg').innerText = 'Waiting for opponent to accept...';
    }
  });

  document.getElementById('btnExitLobby').addEventListener('click', () => {
    overlays.end.classList.remove('active');
    stopEnergyRegen();
    if (gameEngine) {
      gameEngine.destroy();
      gameEngine = null;
    }
    if (!isBotMode && socket) {
      socket.disconnect();
      socket = null;
    }
    roomCode = null;
    playerNumber = null;
    selectedCharacter = null;
    isBotMode = false;
    rematchRequested = false;
    document.getElementById('rematchBtnText').innerText = 'REQUEST REMATCH';
    document.getElementById('rematchStatusMsg').innerText = '';
    showScreen('menu');
  });

  // Disconnect overlay return
  document.getElementById('btnDisconnectExit').addEventListener('click', () => {
    overlays.disconnect.classList.remove('active');
    stopEnergyRegen();
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    roomCode = null;
    playerNumber = null;
    selectedCharacter = null;
    showScreen('menu');
  });
}

// ---- Animated Background Particles ----
function initBackgroundParticles() {
  const container = document.getElementById('bgParticles');
  const particleCount = 25;

  // Single style block for all keyframes
  let keyframesCSS = '';
  for (let i = 0; i < particleCount; i++) {
    const drift = Math.random() * 40 - 20;
    keyframesCSS += `
      @keyframes floatUp${i} {
        0% { transform: translateY(0) translateX(0); opacity: 0; }
        10% { opacity: 0.6; }
        90% { opacity: 0.3; }
        100% { transform: translateY(-100vh) translateX(${drift}px); opacity: 0; }
      }
    `;
  }
  const style = document.createElement('style');
  style.textContent = keyframesCSS;
  document.head.appendChild(style);

  for (let i = 0; i < particleCount; i++) {
    const dot = document.createElement('div');
    const size = Math.random() * 4 + 2;
    const x = Math.random() * 100;
    const duration = Math.random() * 20 + 15;
    const delay = Math.random() * 10;
    const color = Math.random() > 0.5 ? '#ffaa00' : '#ff3300';

    dot.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      border-radius: 50%;
      left: ${x}%;
      bottom: -10px;
      opacity: 0;
      box-shadow: 0 0 ${size * 2}px ${color};
      animation: floatUp${i} ${duration}s ${delay}s infinite linear;
    `;
    container.appendChild(dot);
  }
}

// ---- Passive Energy Regen ----
function startEnergyRegen() {
  stopEnergyRegen(); // Clear any existing interval first
  energyRegenInterval = setInterval(() => {
    if (!gameEngine || !gameEngine.gameActive || gameEngine.matchEnded) return;

    // Local player energy regen
    const lp = gameEngine.localPlayer;
    if (lp && !lp.isDead && lp.energy < lp.maxEnergy) {
      lp.energy = Math.min(lp.maxEnergy, lp.energy + 1);
    }

    // Bot energy regen (in bot mode)
    if (gameEngine.isBotMode) {
      const rp = gameEngine.remotePlayer;
      if (rp && !rp.isDead && rp.energy < rp.maxEnergy) {
        rp.energy = Math.min(rp.maxEnergy, rp.energy + 1);
      }
    }
  }, 250);
}

function stopEnergyRegen() {
  if (energyRegenInterval) {
    clearInterval(energyRegenInterval);
    energyRegenInterval = null;
  }
}

// ---- Initialize Everything ----
function init() {
  connectSocket();
  initMenuHandlers();
  initCharSelectHandlers();
  initEndScreenHandlers();
  initBackgroundParticles();
  drawCharFaces();
  showScreen('menu');
}

// Boot
init();
