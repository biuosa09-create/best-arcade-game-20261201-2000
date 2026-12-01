// The screenshot scenes behind ?shot=cover|play|wave|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot —
// chase the nearest shade and dash through it, scoop motes, bank embers at the lantern — so
// the frame is what real play looks like and the same seed always gives the same frame.
// The over scene's pilot never dashes and never banks, so the lantern gutters out and the
// game ends, as a careless player would.

import { EMBER_RING, LANTERN, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 24;
const PLAY_SECONDS = 11;
const WAVE_SECONDS = 30;
const OVER_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;

function nearestShade(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.shades) {
    if (!s.active) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { shade: best, distance: bestD };
}

function nearestMote(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const m of state.motes) {
    if (!m.active) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return { mote: best, distance: bestD };
}

/** The steering and dash the pilot wants this step: [steerX, steerY, dash]. */
function autopilot(state, careless) {
  const p = state.player;
  if (careless) return [0, 0, false];
  const { shade, distance: shadeD } = nearestShade(state, p.x, p.y);
  const { mote, distance: moteD } = nearestMote(state, p.x, p.y);
  // Danger first: a shade too close while the dash is not ready — run away from it.
  if (shade && shadeD < 64 && p.dashCooldown > 0.15 && p.dashTime <= 0) {
    const dx = p.x - shade.x;
    const dy = p.y - shade.y;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len, false];
  }
  // Dash through the nearest shade when it is in range and the dash is ready.
  if (shade && shadeD < 150 && p.dashCooldown <= 0) {
    const dx = shade.x - p.x;
    const dy = shade.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len, true];
  }
  // Bank embers at the lantern when carrying three or more and nothing is close.
  if (state.embers >= 3 && (!shade || shadeD > 90)) {
    const dx = LANTERN.x - p.x;
    const dy = LANTERN.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len, false];
  }
  // A mote close by is worth a detour, while no shade is near.
  if (mote && moteD < 170 && (!shade || shadeD > 80)) {
    const dx = mote.x - p.x;
    const dy = mote.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len, false];
  }
  // Close in on the nearest shade, but hold at dash range while the dash recharges.
  if (shade) {
    if (shadeD > 150) {
      const dx = shade.x - p.x;
      const dy = shade.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      return [dx / len, dy / len, false];
    }
    return [0, 0, false];
  }
  // Nothing to chase: drift back toward the lantern to guard it.
  const dx = LANTERN.x - p.x;
  const dy = LANTERN.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  if (len > EMBER_RING) return [dx / len, dy / len, false];
  return [0, 0, false];
}

function runFor(world, seconds, careless) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const [sx, sy, dash] = autopilot(world.state, careless);
    const events = world.step(STEP, [sx, sy], dash, null, false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (cover, play, wave or over; any other name is the title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    const over = runFor(world, PLAY_SECONDS, false);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'cover') {
    const over = runFor(world, COVER_SECONDS, false);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    const over = runFor(world, WAVE_SECONDS, false);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'over') {
    // A careless pilot: the lantern burns down and the shades close in.
    for (let index = 0; index < OVER_LIMIT_SECONDS / SAMPLE; index += 1) {
      const events = world.step(SAMPLE, [0, 0], false, null, false);
      if (events & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // Title: let the lantern burn a few seconds behind the menu.
  for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, [0, 0], false, null, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
