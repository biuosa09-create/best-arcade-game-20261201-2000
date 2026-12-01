// Emberkeep's rules and state, with no drawing and no browser in it: the wisp, the lantern,
// the shades that hunt it, the motes they drop, the waves and the score. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sound, announce)
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns: the shades, motes and particles live in pools allocated once, at boot.

import {
  CHAIN_MAX, CHAIN_STEP, CHAIN_WINDOW, EMBER_RING, FIELD, LANTERN, LIGHT_DRAIN,
  LIGHT_DRAIN_PER_WAVE, LIGHT_MAX, LIGHT_REFILL, LIGHT_STOLEN, LIVES, MOTE,
  PLAYER, POOL_MOTES, POOL_PARTICLES, POOL_SHADES, SHADE, WAVE,
} from './config.js';

export const KIND_DRIFTER = 0;
export const KIND_DARTER = 1;
export const KIND_SPLITTER = 2;
export const KIND_MINI = 3;

export const EVENT_HIT = 1;
export const EVENT_SHATTER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_DEPOSIT = 8;
export const EVENT_LANTERN_HURT = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_LIGHT_OUT = 64;
export const EVENT_OVER = 128;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 170,
    vx: 0, vy: 0, radius: PLAYER.radius,
    dashTime: 0, dashCooldown: 0, dashX: 0, dashY: 1,
    invulnerable: 0, facingX: 0, facingY: -1,
  };
  const shades = [];
  for (let index = 0; index < POOL_SHADES; index += 1) {
    shades.push({ active: false, kind: KIND_DRIFTER, x: 0, y: 0, vx: 0, vy: 0, radius: 20, speed: 60, wait: 0, lungeX: 0, lungeY: 0, lunging: 0, spin: 0 });
  }
  const motes = [];
  for (let index = 0; index < POOL_MOTES; index += 1) {
    motes.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const particles = [];
  for (let index = 0; index < POOL_PARTICLES; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({ x: random.range(0, FIELD.width), y: random.range(0, FIELD.height), r: random.range(0.6, 2.2), phase: random.range(0, Math.PI * 2) });
  }

  const state = {
    player, shades, motes, particles, stars,
    score: 0, lives: LIVES, wave: 1, light: LIGHT_MAX, embers: 0,
    chain: 0, multiplier: 1, chainTimer: 0,
    elapsed: 0, spawned: 0, spawnTimer: 1.2, waveBanner: 0,
    lastShatterRing: false, lastDepositCount: 0, lastShatterScore: 0,
  };

  function waveQuota(wave) {
    return WAVE.baseQuota + WAVE.perWave * (wave - 1);
  }

  function waveSpeed(wave) {
    return Math.min(WAVE.maxSpeed, WAVE.speedPerWave * (wave - 1));
  }

  function spawnInterval(wave) {
    return Math.max(WAVE.minInterval, WAVE.spawnInterval * Math.pow(WAVE.intervalScale, wave - 1));
  }

  function burst(x, y, count, color, speed, size) {
    let made = 0;
    for (let index = 0; index < particles.length && made < count; index += 1) {
      const p = particles[index];
      if (p.active) continue;
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.4, speed);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = random.range(0.35, 0.8);
      p.life = p.maxLife;
      p.size = random.range(size * 0.6, size * 1.4);
      p.color = color;
      made += 1;
    }
  }

  function dropMote(x, y, count) {
    let made = 0;
    for (let index = 0; index < motes.length && made < count; index += 1) {
      const m = motes[index];
      if (m.active) continue;
      const angle = random.range(0, Math.PI * 2);
      m.active = true;
      m.x = x;
      m.y = y;
      m.vx = Math.cos(angle) * 70;
      m.vy = Math.sin(angle) * 70;
      m.life = MOTE.life;
      made += 1;
    }
  }

  function spawnShade(kind, x, y) {
    for (let index = 0; index < shades.length; index += 1) {
      const s = shades[index];
      if (s.active) continue;
      const def = kind === KIND_DARTER ? SHADE.darter : kind === KIND_SPLITTER ? SHADE.splitter : kind === KIND_MINI ? SHADE.mini : SHADE.drifter;
      s.active = true;
      s.kind = kind;
      s.x = x;
      s.y = y;
      s.radius = def.radius;
      s.speed = def.speed + waveSpeed(state.wave) + random.range(-8, 8);
      s.vx = 0;
      s.vy = 0;
      s.wait = random.range(0.4, SHADE.darter.lungeWait);
      s.lunging = 0;
      s.spin = random.range(0, Math.PI * 2);
      return s;
    }
    return null;
  }

  function spawnFromEdge() {
    const side = random.int(0, 3);
    const margin = 30;
    let x = 0;
    let y = 0;
    if (side === 0) { x = random.range(0, FIELD.width); y = -margin; }
    else if (side === 1) { x = FIELD.width + margin; y = random.range(0, FIELD.height); }
    else if (side === 2) { x = random.range(0, FIELD.width); y = FIELD.height + margin; }
    else { x = -margin; y = random.range(0, FIELD.height); }
    let kind = KIND_DRIFTER;
    const roll = random.next();
    if (state.wave >= 3 && roll < 0.2) kind = KIND_SPLITTER;
    else if (state.wave >= 2 && roll < 0.45) kind = KIND_DARTER;
    spawnShade(kind, x, y);
  }

  function activeShades() {
    let count = 0;
    for (const s of shades) if (s.active) count += 1;
    return count;
  }

  function clearShades() {
    for (const s of shades) {
      if (s.active) burst(s.x, s.y, 6, '#8f7bff', 160, 3);
      s.active = false;
    }
  }

  function shatter(shade, events) {
    const nearLantern = distance(shade.x, shade.y, LANTERN.x, LANTERN.y) < EMBER_RING;
    const def = shade.kind === KIND_DARTER ? SHADE.darter : shade.kind === KIND_SPLITTER ? SHADE.splitter : shade.kind === KIND_MINI ? SHADE.mini : SHADE.drifter;
    state.chain += 1;
    state.chainTimer = CHAIN_WINDOW;
    state.multiplier = Math.min(CHAIN_MAX, 1 + Math.floor(state.chain / CHAIN_STEP));
    const points = def.score * state.multiplier * (nearLantern ? 2 : 1);
    state.score += points;
    state.lastShatterScore = points;
    state.lastShatterRing = nearLantern;
    const color = shade.kind === KIND_DARTER ? '#ff5d7a' : shade.kind === KIND_SPLITTER ? '#b678ff' : shade.kind === KIND_MINI ? '#7ad7ff' : '#8f7bff';
    burst(shade.x, shade.y, 14, color, 260, 4);
    dropMote(shade.x, shade.y, shade.kind === KIND_SPLITTER ? 2 : 1);
    if (shade.kind === KIND_SPLITTER) {
      spawnShade(KIND_MINI, shade.x - 14, shade.y);
      spawnShade(KIND_MINI, shade.x + 14, shade.y);
    }
    shade.active = false;
    return events | EVENT_SHATTER;
  }

  function loseLife(events, reason) {
    state.lives -= 1;
    state.chain = 0;
    state.multiplier = 1;
    state.chainTimer = 0;
    player.invulnerable = PLAYER.invulnerable;
    burst(player.x, player.y, 22, '#ffe9a3', 320, 4);
    if (state.lives <= 0) return events | EVENT_OVER;
    if (reason === 'light') {
      state.light = LIGHT_REFILL;
      clearShades();
      return events | EVENT_LIGHT_OUT;
    }
    return events | EVENT_HIT;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 170;
    player.vx = 0;
    player.vy = 0;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.facingX = 0;
    player.facingY = -1;
    for (const s of shades) s.active = false;
    for (const m of motes) m.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.light = LIGHT_MAX;
    state.embers = 0;
    state.chain = 0;
    state.multiplier = 1;
    state.chainTimer = 0;
    state.elapsed = 0;
    state.spawned = 0;
    state.spawnTimer = 1.2;
    state.waveBanner = 2.2;
    state.lastShatterRing = false;
    state.lastDepositCount = 0;
    state.lastShatterScore = 0;
  }

  /**
   * Advance one fixed step. `steer` is a normalised [x, y] direction, `dash` requests a dash
   * (toward `dashTarget`, or the steered direction when it is null), and `attract` keeps the
   * title screen's lantern alive behind the menu. Returns the event bit flags.
   */
  function step(dt, steer, dash, dashTarget, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) {
        state.chain = 0;
        state.multiplier = 1;
      }
    }

    // The lantern burns down; the wisp's job is to keep feeding it.
    state.light -= (LIGHT_DRAIN + LIGHT_DRAIN_PER_WAVE * (state.wave - 1)) * dt;
    if (state.light <= 0 && !attract) {
      state.light = 0;
      events = loseLife(events, 'light');
      if (events & EVENT_OVER) return events;
    }

    // Steering: accelerate toward the steered direction, drag when idle.
    const [sx, sy] = steer;
    if (player.dashTime > 0) {
      player.dashTime -= dt;
      player.vx = player.dashX * PLAYER.dashSpeed;
      player.vy = player.dashY * PLAYER.dashSpeed;
    } else {
      player.vx += sx * PLAYER.accel * dt;
      player.vy += sy * PLAYER.accel * dt;
      const drag = Math.exp(-PLAYER.friction * dt);
      player.vx *= drag;
      player.vy *= drag;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.maxSpeed) {
        player.vx = (player.vx / speed) * PLAYER.maxSpeed;
        player.vy = (player.vy / speed) * PLAYER.maxSpeed;
      }
      if (sx !== 0 || sy !== 0) {
        player.facingX = sx;
        player.facingY = sy;
      }
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    if (dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      let dx = player.facingX;
      let dy = player.facingY;
      if (dashTarget) {
        const tx = dashTarget[0] - player.x;
        const ty = dashTarget[1] - player.y;
        const len = Math.hypot(tx, ty);
        if (len > 4) {
          dx = tx / len;
          dy = ty / len;
        }
      } else if (sx !== 0 || sy !== 0) {
        dx = sx;
        dy = sy;
      }
      player.dashX = dx;
      player.dashY = dy;
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      burst(player.x, player.y, 8, '#ffb347', 200, 3);
    }

    player.x = clamp(player.x + player.vx * dt, 16, FIELD.width - 16);
    player.y = clamp(player.y + player.vy * dt, 16, FIELD.height - 16);
    if (player.x === 16 || player.x === FIELD.width - 16) player.vx = 0;
    if (player.y === 16 || player.y === FIELD.height - 16) player.vy = 0;

    // Waves: spawn the quota, then clear the wave when the last shade falls.
    if (!attract) {
      if (state.spawned < waveQuota(state.wave)) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnFromEdge();
          state.spawned += 1;
          state.spawnTimer = spawnInterval(state.wave);
        }
      } else if (activeShades() === 0) {
        const bonus = WAVE.clearBonus + WAVE.clearBonusPerWave * state.wave;
        state.score += bonus;
        state.wave += 1;
        state.spawned = 0;
        state.spawnTimer = 1.6;
        state.waveBanner = 2.2;
        state.light = Math.min(LIGHT_MAX, state.light + 18);
        events |= EVENT_WAVE_CLEAR;
      }
    }

    // Shades hunt the lantern; darters pause, then lunge at the wisp.
    const dashing = player.dashTime > 0;
    for (const s of shades) {
      if (!s.active) continue;
      s.spin += dt * 2;
      const toLanternX = LANTERN.x - s.x;
      const toLanternY = LANTERN.y - s.y;
      const toLantern = Math.hypot(toLanternX, toLanternY) || 1;
      if (s.kind === KIND_DARTER) {
        if (s.lunging > 0) {
          s.lunging -= dt;
          s.vx = s.lungeX * SHADE.darter.lungeSpeed;
          s.vy = s.lungeY * SHADE.darter.lungeSpeed;
        } else {
          s.wait -= dt;
          s.vx = (toLanternX / toLantern) * s.speed * 0.5;
          s.vy = (toLanternY / toLantern) * s.speed * 0.5;
          if (s.wait <= 0) {
            const toPlayerX = player.x - s.x;
            const toPlayerY = player.y - s.y;
            const toPlayer = Math.hypot(toPlayerX, toPlayerY) || 1;
            s.lungeX = toPlayerX / toPlayer;
            s.lungeY = toPlayerY / toPlayer;
            s.lunging = 0.45;
            s.wait = SHADE.darter.lungeWait;
          }
        }
      } else {
        const targetX = s.kind === KIND_MINI ? player.x : LANTERN.x;
        const targetY = s.kind === KIND_MINI ? player.y : LANTERN.y;
        const tx = targetX - s.x;
        const ty = targetY - s.y;
        const len = Math.hypot(tx, ty) || 1;
        s.vx = (tx / len) * s.speed;
        s.vy = (ty / len) * s.speed;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // A shade that reaches the lantern snuffs some of its light.
      if (distance(s.x, s.y, LANTERN.x, LANTERN.y) < LANTERN.radius + s.radius * 0.6) {
        s.active = false;
        if (!attract) {
          state.light -= LIGHT_STOLEN;
          burst(LANTERN.x, LANTERN.y, 10, '#ff5d7a', 200, 3);
          events |= EVENT_LANTERN_HURT;
          if (state.light <= 0) {
            state.light = 0;
            events = loseLife(events, 'light');
            if (events & EVENT_OVER) return events;
          }
        }
        continue;
      }

      // Touching the wisp: a dash shatters the shade, a bare touch costs a life.
      if (distance(s.x, s.y, player.x, player.y) < s.radius + player.radius) {
        if (dashing) {
          events = shatter(s, events);
        } else if (player.invulnerable <= 0 && !attract) {
          s.active = false;
          burst(s.x, s.y, 10, '#ff5d7a', 220, 3);
          events = loseLife(events, 'hit');
          if (events & EVENT_OVER) return events;
        }
      }
    }

    // Motes drift, are magnetised to the wisp, and are banked at the lantern.
    for (const m of motes) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        continue;
      }
      const d = distance(m.x, m.y, player.x, player.y);
      if (d < PLAYER.magnetRadius) {
        const pull = 900 * (1 - d / PLAYER.magnetRadius);
        m.vx += ((player.x - m.x) / (d || 1)) * pull * dt;
        m.vy += ((player.y - m.y) / (d || 1)) * pull * dt;
      }
      m.vx *= Math.exp(-1.5 * dt);
      m.vy *= Math.exp(-1.5 * dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (d < player.radius + MOTE.radius) {
        m.active = false;
        state.embers += 1;
        state.score += MOTE.score;
        burst(m.x, m.y, 5, '#7dffb0', 140, 3);
        events |= EVENT_PICKUP;
      }
    }

    // Banking embers at the lantern feeds its flame and pays the deposit.
    if (state.embers > 0 && distance(player.x, player.y, LANTERN.x, LANTERN.y) < LANTERN.radius + player.radius + 8) {
      state.score += state.embers * MOTE.depositScore;
      state.light = Math.min(LIGHT_MAX, state.light + state.embers * MOTE.lightPerDeposit);
      state.lastDepositCount = state.embers;
      burst(LANTERN.x, LANTERN.y, 16, '#ffd76a', 240, 4);
      state.embers = 0;
      events |= EVENT_DEPOSIT;
    }

    // Particles fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy *= Math.exp(-2 * dt);
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
