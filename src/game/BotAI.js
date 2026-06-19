// ==========================================================================
// 2d_arena - Utility AI Bot for Single Player Mode
// ==========================================================================

export class BotAI {
  constructor(difficulty = 'medium') {
    this.difficulty = difficulty;
    this.inputs = {
      left: false,
      right: false,
      jump: false,
      block: false,
      basic: false,
      m1: false,
      m2: false
    };

    // Difficulty modifiers — how well the bot evaluates (0 = random, 1 = perfect)
    const tuning = {
      easy:   { accuracy: 0.35, noise: 30,  reactionFrames: 8,  mistakeChance: 0.4 },
      medium: { accuracy: 0.65, noise: 15,  reactionFrames: 4,  mistakeChance: 0.15 },
      hard:   { accuracy: 0.9,  noise: 3,   reactionFrames: 1,  mistakeChance: 0.03 }
    };

    const t = tuning[difficulty] || tuning.medium;
    this.accuracy = t.accuracy;        // how often it picks the best action
    this.noise = t.noise;              // random score noise (higher = more random)
    this.reactionFrames = t.reactionFrames; // frames delay before reacting
    this.mistakeChance = t.mistakeChance;   // chance to whiff an attack

    // State
    this.lastDecisionFrame = 0;
    this.currentAction = null;
    this.actionTimer = 0;
    this.holdingBlock = false;
    this.blockTimer = 0;
  }

  getInputs(botPlayer, opponentPlayer, groundY, frameCount, canvasWidth = 960) {
    const canAct = botPlayer.canAct();
    const edgeMargin = 80;
    const edgeRetreatMargin = 100;
    this._canvasWidth = canvasWidth;

    // Reset all inputs
    this.inputs.left = false;
    this.inputs.right = false;
    this.inputs.jump = false;
    this.inputs.block = false;
    this.inputs.basic = false;
    this.inputs.m1 = false;
    this.inputs.m2 = false;

    if (!canAct) return this.inputs;

    // Handle held block
    if (this.holdingBlock) {
      this.blockTimer--;
      if (this.blockTimer <= 0 || !botPlayer.isGrounded) {
        this.holdingBlock = false;
      } else {
        this.inputs.block = true;
        return this.inputs;
      }
    }

    // React to incoming attacks (faster than decision cycle)
    const distX = Math.abs(botPlayer.x - opponentPlayer.x);
    const isClose = distX < 100;
    if (isClose && this.shouldReact(frameCount)) {
      const oppAttacking = opponentPlayer.state === 'basic' || opponentPlayer.state === 'm1' || opponentPlayer.state === 'm2';
      if (oppAttacking) {
        const blockScore = this.scoreBlock(botPlayer, opponentPlayer);
        if (blockScore > 50 || Math.random() < blockScore / 100) {
          this.holdingBlock = true;
          this.blockTimer = 15 + Math.floor(Math.random() * 10);
          this.inputs.block = true;
          return this.inputs;
        }
      }
    }

    // Score all actions and pick the best one
    const actions = this.scoreAllActions(botPlayer, opponentPlayer, groundY);
    const chosen = this.pickAction(actions);
    this.currentAction = chosen;

    // Execute the chosen action
    return this.executeAction(botPlayer, opponentPlayer, chosen);
  }

  shouldReact(frameCount) {
    return frameCount % (this.reactionFrames + 1) === 0;
  }

  // ---- SCORING FUNCTIONS ----

  scoreAllActions(bot, opp, groundY) {
    const scores = {};

    scores.idle     = this.scoreIdle(bot, opp);
    scores.approach = this.scoreApproach(bot, opp);
    scores.retreat  = this.scoreRetreat(bot, opp);
    scores.attack   = this.scoreAttack(bot, opp);
    scores.special1 = this.scoreSpecial1(bot, opp);
    scores.special2 = this.scoreSpecial2(bot, opp);
    scores.block    = this.scoreBlock(bot, opp);

    return scores;
  }

  scoreIdle(bot, opp) {
    let score = 20; // base idle score — doing nothing is sometimes fine

    // Good to idle when opponent is far and not a threat
    const dist = Math.abs(bot.x - opp.x);
    if (dist > 300) score += 15;

    // Bad to idle when opponent is close and healthy
    if (dist < 100 && opp.health > 50) score -= 20;

    // Good to idle when we're low HP (hesitant)
    if (bot.health < 25) score += 10;

    return Math.max(0, score);
  }

  scoreApproach(bot, opp) {
    let score = 0;
    const dist = Math.abs(bot.x - opp.x);

    // Approach is valuable when far
    if (dist > 200) score += 40;
    else if (dist > 100) score += 25;
    else score += 5; // Already close, less value

    // More valuable when we have energy for specials
    if (bot.energy >= 40) score += 10;

    // Less valuable when retreating makes more sense
    if (bot.health < 20) score -= 25;

    // Less valuable near edges (avoid getting cornered)
    if (bot.x < 80 || bot.x > this._canvasWidth - 80) score -= 15;

    return Math.max(0, score);
  }

  scoreRetreat(bot, opp) {
    let score = 0;
    const dist = Math.abs(bot.x - opp.x);

    // Retreat is valuable when low HP
    if (bot.health < 30) score += 40;
    else if (bot.health < 50) score += 15;

    // Retreat when opponent is close and attacking
    if (dist < 100) {
      const oppAttacking = opp.state === 'basic' || opp.state === 'm1' || opp.state === 'm2';
      if (oppAttacking) score += 30;
    }

    // Retreat when near our own edge
    if (bot.x < 100) score += 10;
    if (bot.x > this._canvasWidth - 100) score += 10;

    // Less valuable when opponent is far
    if (dist > 300) score -= 20;

    return Math.max(0, score);
  }

  scoreAttack(bot, opp) {
    let score = 0;
    const dist = Math.abs(bot.x - opp.x);

    // Attack is most valuable in melee range
    if (dist < 55) score += 50;
    else if (dist < 80) score += 20;
    else score -= 10; // Too far

    // More valuable when opponent is in hitstun (can't block)
    if (opp.state === 'hit' || opp.state === 'basic') score += 15;

    // Less valuable when opponent is blocking
    if (opp.state === 'blocking') score -= 25;

    // Less valuable when we're low HP (should retreat instead)
    if (bot.health < 20) score -= 20;

    return Math.max(0, score);
  }

  scoreSpecial1(bot, opp) {
    let score = 0;
    const dist = Math.abs(bot.x - opp.x);

    // Need energy
    if (bot.energy < 40) return 0;

    // Special 1 (usually ranged/projectile) is good at mid range
    if (dist > 100 && dist < 300) score += 35;
    else if (dist > 50) score += 15;

    // Good when opponent is standing still or blocking (can't dodge easily)
    if (opp.state === 'idle' || opp.state === 'blocking') score += 10;

    // Less valuable when opponent is far away (might miss)
    if (dist > 400) score -= 10;

    return Math.max(0, score);
  }

  scoreSpecial2(bot, opp) {
    let score = 0;
    const dist = Math.abs(bot.x - opp.x);

    // Need energy
    if (bot.energy < 30) return 0;

    // Special 2 is usually a utility/movement/self-buff
    // Good when opponent is close (dodge/buff/punish)
    if (dist < 120) score += 30;
    else if (dist < 200) score += 15;

    // Good when opponent is aggressive
    if (opp.state === 'basic' || opp.state === 'm1') score += 10;

    return Math.max(0, score);
  }

  scoreBlock(bot, opp) {
    let score = 10; // base block — sometimes blocking is fine
    const dist = Math.abs(bot.x - opp.x);

    // Block is very valuable when opponent is attacking close
    if (dist < 100) {
      const oppAttacking = opp.state === 'basic' || opp.state === 'm1' || opp.state === 'm2';
      if (oppAttacking) score += 50;
    }

    // Less valuable when far away
    if (dist > 200) score -= 10;

    // Less valuable when low HP (should retreat, not block and take chip)
    if (bot.health < 20) score -= 15;

    return Math.max(0, score);
  }

  // ---- ACTION SELECTION ----

  pickAction(scores) {
    // Add noise to scores for variety
    const noisy = {};
    for (const [action, score] of Object.entries(scores)) {
      noisy[action] = score + (Math.random() * this.noise * 2 - this.noise);
    }

    // Sort by score descending
    const sorted = Object.entries(noisy).sort((a, b) => b[1] - a[1]);

    // With accuracy chance, pick the best; otherwise pick randomly from top 3
    if (Math.random() < this.accuracy) {
      return sorted[0][0];
    }

    const topN = sorted.slice(0, 3);
    return topN[Math.floor(Math.random() * topN.length)][0];
  }

  // ---- ACTION EXECUTION ----

  executeAction(bot, opp, action) {
    const faceLeft = bot.x > opp.x;
    const distX = Math.abs(bot.x - opp.x);
    const isVeryClose = distX < 55;

    switch (action) {
      case 'approach':
        this.inputs[faceLeft ? 'left' : 'right'] = true;
        // If we've reached attack range, switch to attack
        if (isVeryClose && Math.random() > this.mistakeChance) {
          this.inputs.basic = true;
        }
        break;

      case 'retreat':
        this.inputs[faceLeft ? 'right' : 'left'] = true;
        // Occasional jump to escape
        if (Math.random() < 0.05 && bot.isGrounded) {
          this.inputs.jump = true;
        }
        break;

      case 'attack':
        if (isVeryClose) {
          if (Math.random() > this.mistakeChance) {
            this.inputs.basic = true;
          }
        } else {
          // Too far — approach instead
          this.inputs[faceLeft ? 'left' : 'right'] = true;
        }
        break;

      case 'special1':
        if (distX < 350) {
          this.inputs.m1 = true;
        } else {
          this.inputs[faceLeft ? 'left' : 'right'] = true;
        }
        break;

      case 'special2':
        if (distX < 250) {
          this.inputs.m2 = true;
        } else {
          this.inputs[faceLeft ? 'left' : 'right'] = true;
        }
        break;

      case 'block':
        if (bot.isGrounded) {
          this.inputs.block = true;
          this.holdingBlock = true;
          this.blockTimer = 12 + Math.floor(Math.random() * 8);
        }
        break;

      case 'idle':
      default:
        break;
    }

    return this.inputs;
  }
}
