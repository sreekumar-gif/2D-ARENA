// ==========================================================================
// 2d_arena - Dual Input Control System (Keyboard + Touch)
// ==========================================================================

export class Controls {
  constructor() {
    // Current input state
    this.inputs = {
      left: false,
      right: false,
      jump: false,
      block: false,
      basic: false,
      m1: false,
      m2: false
    };

    // Track which source set each directional input (to avoid cross-source conflicts)
    this.inputSource = {
      left: null,  // 'keyboard' | 'touch' | null
      right: null,
      block: null
    };

    // Setup active state variables
    this.isTouchDevice = false;

    // Track active touches for joystick
    this.joyTouchId = null;
    this.joyStartPos = { x: 0, y: 0 };
    this.joyMaxRadius = 40; // Max pixels handle can slide

    // Store bound handlers for cleanup
    this._onKeyDown = null;
    this._onKeyUp = null;
    this._onMouseDown = null;
    this._onMouseUp = null;
    this._onContextMenu = null;
    this._onTouchStart = null;
    this._onTouchMove = null;
    this._onTouchEnd = null;
    this._onTouchCancel = null;
    this._touchBtnHandlers = [];

    this.initKeyboardListeners();
    this.initMouseListeners();
    this.initTouchListeners();
  }

  // Bind Keyboard listeners
  initKeyboardListeners() {
    this._onKeyDown = (e) => {
      if (this.isGameKey(e.key)) e.preventDefault();
      this.handleKey(e.key, true);
    };
    this._onKeyUp = (e) => {
      if (this.isGameKey(e.key)) e.preventDefault();
      this.handleKey(e.key, false);
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // Reset all inputs on focus loss to prevent stuck keys
    this._onBlur = () => {
      this.inputs.left = false;
      this.inputs.right = false;
      this.inputs.jump = false;
      this.inputs.m1 = false;
      this.inputs.m2 = false;
      this.inputs.basic = false;
      this.inputs.block = false;
    };
    window.addEventListener('blur', this._onBlur);
  }

  isGameKey(key) {
    const k = key.toLowerCase();
    return k === 'a' || k === 'd' || k === 'w' || k === 's' ||
           k === 'e' || k === 'q' || k === 'f' || k === 'r' ||
           key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown' ||
           key === ' ';
  }

  handleKey(key, isDown) {
    const k = key.toLowerCase();

    // Movement mappings — track source to prevent cross-input conflicts
    if (k === 'a' || key === 'ArrowLeft') {
      if (isDown) { this.inputs.left = true; this.inputSource.left = 'keyboard'; }
      else if (this.inputSource.left === 'keyboard') { this.inputs.left = false; this.inputSource.left = null; }
    }
    if (k === 'd' || key === 'ArrowRight') {
      if (isDown) { this.inputs.right = true; this.inputSource.right = 'keyboard'; }
      else if (this.inputSource.right === 'keyboard') { this.inputs.right = false; this.inputSource.right = null; }
    }
    if (k === 'w' || key === 'ArrowUp' || key === ' ') this.inputs.jump = isDown;

    // Combat mappings
    if (k === 'f') this.inputs.basic = isDown;
    if (k === 'r') {
      if (isDown) { this.inputs.block = true; this.inputSource.block = 'keyboard'; }
      else if (this.inputSource.block === 'keyboard') { this.inputs.block = false; this.inputSource.block = null; }
    }

    // Special attack mappings
    if (k === 'e') this.inputs.m1 = isDown;
    if (k === 'q') this.inputs.m2 = isDown;
  }

  // Bind Mouse listeners (left click = basic, right click hold = block)
  initMouseListeners() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;

    this._onMouseDown = (e) => {
      if (e.button === 0) { // Left click = basic attack
        e.preventDefault();
        this.inputs.basic = true;
      }
      if (e.button === 2) { // Right click = block
        e.preventDefault();
        this.inputs.block = true;
      }
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) {
        this.inputs.basic = false;
      }
      if (e.button === 2) {
        this.inputs.block = false;
      }
    };

    // Prevent right-click context menu during game
    this._onContextMenu = (e) => e.preventDefault();

    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  // Bind Mobile Touch listeners
  initTouchListeners() {
    const joyBase = document.getElementById('joyBase');
    const joyHandle = document.getElementById('joyHandle');
    const actionButtons = document.querySelectorAll('.touch-btn');

    if (!joyBase || !joyHandle) return;

    // Detect if the user triggered any touch
    this._onTouchStartDetect = () => { this.isTouchDevice = true; };
    window.addEventListener('touchstart', this._onTouchStartDetect, { once: true });

    // Joystick Touch Start
    this._onJoyTouchStart = (e) => {
      e.preventDefault();
      const touch = e.changedTouches[0];
      this.joyTouchId = touch.identifier;

      const rect = joyBase.getBoundingClientRect();
      // Store center position of the joystick base
      this.joyStartPos = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    };
    joyBase.addEventListener('touchstart', this._onJoyTouchStart);

    // Joystick Touch Move
    this._onTouchMove = (e) => {
      if (this.joyTouchId === null) return;

      // Find our joystick touch
      let activeTouch = null;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === this.joyTouchId) {
          activeTouch = e.touches[i];
          break;
        }
      }

      if (!activeTouch) return;

      // Calculate vector from joystick center
      const dx = activeTouch.clientX - this.joyStartPos.x;
      const dy = activeTouch.clientY - this.joyStartPos.y;
      const distance = Math.hypot(dx, dy);

      // Clamp distance to max radius
      let angle = Math.atan2(dy, dx);
      let clampDist = Math.min(distance, this.joyMaxRadius);
      
      let moveX = Math.cos(angle) * clampDist;
      let moveY = Math.sin(angle) * clampDist;

      // Visual update: Slide the handle inside the base
      joyHandle.style.transform = `translate(${moveX}px, ${moveY}px)`;

      // Map to digital joystick movements
      // Horizontal threshold — only set if not already controlled by keyboard
      if (moveX < -15) {
        if (this.inputSource.left !== 'keyboard') {
          this.inputs.left = true;
          this.inputSource.left = 'touch';
        }
        this.inputs.right = false;
        this.inputSource.right = null;
      } else if (moveX > 15) {
        if (this.inputSource.right !== 'keyboard') {
          this.inputs.right = true;
          this.inputSource.right = 'touch';
        }
        this.inputs.left = false;
        this.inputSource.left = null;
      } else {
        if (this.inputSource.left === 'touch') { this.inputs.left = false; this.inputSource.left = null; }
        if (this.inputSource.right === 'touch') { this.inputs.right = false; this.inputSource.right = null; }
      }

      // Vertical threshold (for crouching/blocking)
      if (moveY > 20) {
        if (this.inputSource.block !== 'keyboard') {
          this.inputs.block = true;
          this.inputSource.block = 'touch';
        }
      } else {
        if (this.inputSource.block === 'touch') { this.inputs.block = false; this.inputSource.block = null; }
      }
    };
    window.addEventListener('touchmove', this._onTouchMove);

    // Joystick Touch End
    this._onTouchEnd = (e) => {
      if (this.joyTouchId === null) return;

      // Check if the touch that ended was the joystick touch
      let ended = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          ended = true;
          break;
        }
      }

      if (ended) {
        this.joyTouchId = null;
        joyHandle.style.transform = 'translate(0px, 0px)';
        this.inputs.left = false;
        this.inputs.right = false;
        this.inputs.block = false;
      }
    };
    this._onTouchCancel = (e) => {
      if (this.joyTouchId === null) return;
      let ended = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          ended = true;
          break;
        }
      }
      if (ended) {
        this.joyTouchId = null;
        joyHandle.style.transform = 'translate(0px, 0px)';
        this.inputs.left = false;
        this.inputs.right = false;
        this.inputs.block = false;
      }
    };

    window.addEventListener('touchend', this._onTouchEnd);
    window.addEventListener('touchcancel', this._onTouchCancel);

    // Combat action buttons touch event bindings
    this._touchBtnHandlers = [];
    actionButtons.forEach(btn => {
      const action = btn.getAttribute('data-action');
      if (!action) return;

      const onStart = (e) => {
        e.preventDefault();
        this.inputs[action] = true;
      };
      const onEnd = (e) => {
        e.preventDefault();
        this.inputs[action] = false;
      };

      btn.addEventListener('touchstart', onStart);
      btn.addEventListener('touchend', onEnd);
      btn.addEventListener('touchcancel', onEnd);
      this._touchBtnHandlers.push({ btn, onStart, onEnd });
    });
  }

  // Get current snapshot of inputs
  getSnapshot() {
    return { ...this.inputs };
  }

  // Reset inputs (needed for transitions or round restarts)
  reset() {
    for (let key in this.inputs) {
      this.inputs[key] = false;
    }
    this.joyTouchId = null;
    const joyHandle = document.getElementById('joyHandle');
    if (joyHandle) joyHandle.style.transform = 'translate(0px, 0px)';
  }

  // Remove all event listeners to prevent memory leaks
  destroy() {
    // Keyboard
    if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown);
    if (this._onKeyUp) window.removeEventListener('keyup', this._onKeyUp);
    if (this._onBlur) window.removeEventListener('blur', this._onBlur);

    // Mouse
    const canvas = document.getElementById('gameCanvas');
    if (canvas) {
      if (this._onMouseDown) canvas.removeEventListener('mousedown', this._onMouseDown);
      if (this._onContextMenu) canvas.removeEventListener('contextmenu', this._onContextMenu);
    }
    if (this._onMouseUp) window.removeEventListener('mouseup', this._onMouseUp);

    // Touch detection
    if (this._onTouchStartDetect) window.removeEventListener('touchstart', this._onTouchStartDetect);

    // Joystick
    const joyBase = document.getElementById('joyBase');
    if (joyBase && this._onJoyTouchStart) joyBase.removeEventListener('touchstart', this._onJoyTouchStart);
    if (this._onTouchMove) window.removeEventListener('touchmove', this._onTouchMove);
    if (this._onTouchEnd) window.removeEventListener('touchend', this._onTouchEnd);
    if (this._onTouchCancel) window.removeEventListener('touchcancel', this._onTouchCancel);

    // Touch buttons
    this._touchBtnHandlers.forEach(({ btn, onStart, onEnd }) => {
      btn.removeEventListener('touchstart', onStart);
      btn.removeEventListener('touchend', onEnd);
      btn.removeEventListener('touchcancel', onEnd);
    });
    this._touchBtnHandlers = [];
  }
}
