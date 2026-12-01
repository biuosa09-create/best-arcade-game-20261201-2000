// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 arena
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Canvas
// shapes and glow for the lantern, the wisp, the shades and the motes; canvas text for the HUD
// and the panels. Text that holds a number is rebuilt only when the number changes, so a frame
// allocates nothing.

import { EMBER_RING, FIELD, FONT, LANTERN, LIVES, PALETTE, PLAYER } from './config.js';
import { KIND_DARTER, KIND_MINI, KIND_SPLITTER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 34, bottom: 74 };
const LIFE_SIZE = 15;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const waveReachedLabel = cachedLabel('WAVE REACHED ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.scale = scale;
    view.x = (width - FIELD.width * scale) / 2;
    view.y = (height - FIELD.height * scale) / 2;
    return ratio;
  }

  /** Canvas pixels back to arena coordinates (for aiming a dash at the cursor). */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return [(px - view.x) / view.scale, (py - view.y) / view.scale];
  }

  function drawBackground(state) {
    const ctx = context;
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    // Arena floor.
    ctx.fillStyle = PALETTE.arenaEdge;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars, twinkling slowly.
    for (const star of state.stars) {
      const alpha = 0.35 + 0.35 * Math.sin(state.elapsed * 1.6 + star.phase);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cfc6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The ember ring: shatters inside it pay double.
    ctx.strokeStyle = PALETTE.emberRing;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, EMBER_RING, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBER RING — SHATTERS PAY DOUBLE INSIDE', LANTERN.x, LANTERN.y + EMBER_RING + 22);
    ctx.restore();
  }

  function drawLantern(state) {
    const ctx = context;
    const flicker = 1 + 0.06 * Math.sin(state.elapsed * 7.3) + 0.04 * Math.sin(state.elapsed * 13.7);
    const glowRadius = 150 * flicker * (0.35 + 0.65 * (state.light / 100));
    const glow = ctx.createRadialGradient(LANTERN.x, LANTERN.y, 10, LANTERN.x, LANTERN.y, glowRadius);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 157, 46, 0.22)');
    glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();
    // The lantern body: a brass cage around a flame.
    ctx.strokeStyle = '#8a6a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y, LANTERN.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5d4517';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + state.elapsed * 0.1;
      ctx.beginPath();
      ctx.moveTo(LANTERN.x + Math.cos(a) * (LANTERN.radius - 6), LANTERN.y + Math.sin(a) * (LANTERN.radius - 6));
      ctx.lineTo(LANTERN.x + Math.cos(a) * (LANTERN.radius + 6), LANTERN.y + Math.sin(a) * (LANTERN.radius + 6));
      ctx.stroke();
    }
    // The flame, tall when the light is high, guttering when it is low.
    const flameH = 12 + 26 * (state.light / 100) * flicker;
    ctx.fillStyle = PALETTE.lanternCore;
    ctx.beginPath();
    ctx.moveTo(LANTERN.x, LANTERN.y - flameH);
    ctx.quadraticCurveTo(LANTERN.x + 13, LANTERN.y + 2, LANTERN.x, LANTERN.y + 12);
    ctx.quadraticCurveTo(LANTERN.x - 13, LANTERN.y + 2, LANTERN.x, LANTERN.y - flameH);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(LANTERN.x, LANTERN.y + 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShade(ctx, shade, state) {
    const edge = shade.kind === KIND_DARTER ? PALETTE.darterEdge : shade.kind === KIND_SPLITTER ? PALETTE.splitterEdge : shade.kind === KIND_MINI ? PALETTE.miniEdge : PALETTE.shadeEdge;
    ctx.save();
    ctx.translate(shade.x, shade.y);
    ctx.rotate(shade.spin);
    // A spiky shadow-moth: a dark body ringed with points.
    ctx.fillStyle = PALETTE.shadeBody;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const spikes = shade.kind === KIND_MINI ? 5 : 8;
    for (let i = 0; i < spikes * 2; i += 1) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? shade.radius : shade.radius * 0.55;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Two glowing eyes, always facing the lantern.
    const toLantern = Math.atan2(LANTERN.y - shade.y, LANTERN.x - shade.x) - shade.spin;
    const eyeR = shade.radius * 0.32;
    for (const side of [-1, 1]) {
      const ex = Math.cos(toLantern + side * 0.5) * eyeR;
      const ey = Math.sin(toLantern + side * 0.5) * eyeR;
      ctx.fillStyle = PALETTE.shadeEye;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    void state;
  }

  function drawPlayer(ctx, state) {
    const p = state.player;
    const blink = p.invulnerable > 0 && Math.floor(state.elapsed * 14) % 2 === 0;
    if (blink) return;
    // Dash trail.
    if (p.dashTime > 0) {
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.7)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x - p.dashX * 34, p.y - p.dashY * 34);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 42);
    glow.addColorStop(0, 'rgba(255, 233, 163, 0.8)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Carried embers orbit the wisp.
    for (let i = 0; i < state.embers; i += 1) {
      const a = state.elapsed * 3 + (i / Math.max(1, state.embers)) * Math.PI * 2;
      ctx.fillStyle = PALETTE.mote;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 26, p.y + Math.sin(a) * 26, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dash cooldown ring.
    if (p.dashCooldown > 0) {
      const frac = 1 - p.dashCooldown / 0.9;
      ctx.strokeStyle = 'rgba(255, 233, 163, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud(state, screen) {
    const ctx = context;
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(scoreLabel(state.score), FIELD.width / 2, 42);
    // Lantern light bar under the score.
    const barW = 220;
    const barX = FIELD.width / 2 - barW / 2;
    ctx.fillStyle = PALETTE.lightBarEmpty;
    ctx.fillRect(barX, 54, barW, 10);
    ctx.fillStyle = state.light < 25 ? PALETTE.danger : PALETTE.lightBar;
    ctx.fillRect(barX, 54, barW * (state.light / 100), 10);
    ctx.strokeStyle = '#5d4517';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, 54, barW, 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('LANTERN LIGHT', FIELD.width / 2, 80);
    // Lives, top left, as little wisps.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('LIVES', 24, 34);
    for (let i = 0; i < LIVES; i += 1) {
      const x = 34 + i * (LIFE_SIZE + LIFE_GAP);
      const y = 52;
      ctx.fillStyle = i < state.lives ? PALETTE.player : 'rgba(154, 143, 192, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, LIFE_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();
      if (i < state.lives) {
        ctx.fillStyle = '#fffbe8';
        ctx.beginPath();
        ctx.arc(x, y, LIFE_SIZE / 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(waveLabel(state.wave), FIELD.width - 24, 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`EMBERS ${state.embers}`, FIELD.width - 24, 64);
    // Chain multiplier, under the wave when it is above x1.
    if (state.multiplier > 1) {
      ctx.fillStyle = PALETTE.mote;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(`CHAIN x${state.multiplier}`, FIELD.width - 24, 92);
    }
    // Wave banner.
    if (screen === SCREEN_PLAY && state.waveBanner > 0) {
      ctx.globalAlpha = Math.min(1, state.waveBanner);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.lanternCore;
      ctx.font = `700 44px ${FONT}`;
      ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 180);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawPanel(lines, prompt) {
    const ctx = context;
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, PANEL.width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, PANEL.width, height);
    ctx.textAlign = 'center';
    let lineY = y + 52;
    for (const line of lines) {
      ctx.fillStyle = line.accent ? PALETTE.lanternCore : line.muted ? PALETTE.muted : PALETTE.text;
      ctx.font = line.big ? `700 40px ${FONT}` : line.small ? `400 17px ${FONT}` : `600 20px ${FONT}`;
      ctx.fillText(line.text, FIELD.width / 2, lineY);
      lineY += line.big ? 54 : line.small ? 30 : PANEL.line;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(prompt, FIELD.width / 2, y + height - 26);
    ctx.restore();
  }

  function draw(state, screen, best) {
    const ratio = resize();
    void ratio;
    const ctx = context;
    drawBackground(state);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    drawLantern(state);
    // Motes.
    for (const m of state.motes) {
      if (!m.active) continue;
      const blink = m.life < 3 && Math.floor(state.elapsed * 8) % 2 === 0;
      if (blink) continue;
      const glow = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, 18);
      glow.addColorStop(0, 'rgba(125, 255, 176, 0.7)');
      glow.addColorStop(1, 'rgba(46, 255, 143, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.mote;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of state.shades) {
      if (s.active) drawShade(ctx, s, state);
    }
    // Particles.
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (screen !== SCREEN_TITLE) drawPlayer(ctx, state);
    ctx.restore();

    drawHud(state, screen);

    if (screen === SCREEN_TITLE) {
      drawPanel([
        { text: 'EMBERKEEP', big: true, accent: true },
        { text: 'Guard the Last Lantern', muted: true, small: true },
        { text: 'Shades hunt the lantern. Dash through them to shatter them.' },
        { text: 'Gather the motes they drop — bank them at the lantern to feed its flame.' },
        { text: 'Shatters inside the ember ring pay double. Chains raise the multiplier.', small: true },
        { text: 'WASD / arrows — fly      Space / click — dash', small: true },
        { text: 'P — pause      R — restart      M — mute', small: true },
      ], 'Press Space or click to play');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel([
        { text: 'PAUSED', big: true, accent: true },
        { text: `Score ${state.score}   •   Wave ${state.wave}`, small: true },
      ], 'Press P or Space to keep playing');
    } else if (screen === SCREEN_OVER) {
      drawPanel([
        { text: 'THE LANTERN GOES DARK', big: true, accent: true },
        { text: finalLabel(state.score), big: true },
        { text: waveReachedLabel(state.wave) },
        { text: bestLabel(best) },
        { text: 'The shades scatter. The ember waits for a new keeper.', muted: true, small: true },
      ], 'Press R, Space or click to play again');
    }
  }

  return { draw, toField };
}
