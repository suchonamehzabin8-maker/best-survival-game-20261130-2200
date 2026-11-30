// Every pixel Emberwood paints: the forest floor, its trees, rocks and berry
// bushes, the campfire and shelter, the wolves, the player, the day/night
// lighting, and the HUD — health, hunger, inventory, the clock and the help
// line — plus the title, pause and game-over screens.
import { DAY, FIRE, PLAYER, SHELTER, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const GRASS = '#4d7a3a';
const PATCH_SHADES = ['#557f40', '#456e33', '#5d8a44'];
const CYCLE = DAY.dayLength + DAY.nightLength;

function phaseName(fraction, isNight) {
  if (isNight) return 'Night';
  if (fraction < 0.12) return 'Dawn';
  if (fraction < 0.35) return 'Morning';
  if (fraction < 0.55) return 'Afternoon';
  return 'Dusk';
}

/** 1 in full daylight, ~0.12 in the dead of night, easing through dusk and dawn. */
function lightLevel(fraction) {
  if (fraction < 0.55) return 1;
  if (fraction < 0.68) return 1 - ((fraction - 0.55) / 0.13) * 0.88;
  if (fraction < 0.95) return 0.12;
  return 0.12 + ((fraction - 0.95) / 0.05) * 0.88;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  let dpr = 1;
  let width = 0;
  let height = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || 1280;
    height = canvas.clientHeight || 720;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    light.width = canvas.width;
    light.height = canvas.height;
  }
  window.addEventListener('resize', resize);
  resize();

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - width, p.x - width / 2)),
      y: Math.max(0, Math.min(WORLD.height - height, p.y - height / 2)),
    };
  }

  function drawGround(state, cam) {
    ctx.fillStyle = GRASS;
    ctx.fillRect(0, 0, width, height);
    for (const patch of state.patches) {
      const x = patch.x - cam.x;
      const y = patch.y - cam.y;
      if (x < -80 || x > width + 80 || y < -80 || y > height + 80) continue;
      ctx.fillStyle = PATCH_SHADES[patch.shade];
      ctx.beginPath();
      ctx.ellipse(x, y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The dirt clearing where Rowan woke up.
    const pond = state.pond;
    const sx = state.spawn.x - cam.x;
    const sy = state.spawn.y - cam.y;
    ctx.fillStyle = '#8a6b45';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 130, 95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d5f3c';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 90, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    // The pond.
    const px = pond.x - cam.x;
    const py = pond.y - cam.y;
    ctx.fillStyle = '#3f7fa8';
    ctx.beginPath();
    ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f93bd';
    ctx.beginPath();
    ctx.ellipse(px - 20, py - 14, pond.rx * 0.7, pond.ry * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, pond.rx - 12, pond.ry - 10, 0, 0.2, 1.4);
    ctx.stroke();
    for (const flower of state.flowers) {
      const x = flower.x - cam.x;
      const y = flower.y - cam.y;
      if (x < 0 || x > width || y < 0 || y > height) continue;
      ctx.fillStyle = flower.color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNode(node, cam, time) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (x < -90 || x > width + 90 || y < -110 || y > height + 90) return;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (node.kind === 'tree') {
      const sway = Math.sin(time * 0.8 + node.phase) * 2;
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(x - 5, y - 18, 10, 26);
      const pine = node.phase > Math.PI;
      if (pine) {
        ctx.fillStyle = node.alive ? '#2f6b2f' : '#5a4a33';
        ctx.beginPath();
        ctx.moveTo(x + sway - 26, y - 8);
        ctx.lineTo(x + sway, y - 72);
        ctx.lineTo(x + sway + 26, y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = node.alive ? '#3a7d3a' : '#6b5a3d';
        ctx.beginPath();
        ctx.moveTo(x + sway - 19, y - 30);
        ctx.lineTo(x + sway, y - 84);
        ctx.lineTo(x + sway + 19, y - 30);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = node.alive ? '#2e6b2e' : '#6b5a3d';
        ctx.beginPath();
        ctx.arc(x + sway - 14, y - 34, 20, 0, Math.PI * 2);
        ctx.arc(x + sway + 14, y - 34, 20, 0, Math.PI * 2);
        ctx.arc(x + sway, y - 52, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = node.alive ? '#4c9440' : '#7d6b47';
        ctx.beginPath();
        ctx.arc(x + sway - 8, y - 48, 14, 0, Math.PI * 2);
        ctx.arc(x + sway + 10, y - 40, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!node.alive) {
        ctx.fillStyle = '#8a6b45';
        ctx.beginPath();
        ctx.arc(x, y - 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5d4126';
        ctx.beginPath();
        ctx.arc(x, y - 2, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (node.kind === 'rock') {
      ctx.fillStyle = node.alive ? '#8d8d94' : '#a9a9ad';
      ctx.beginPath();
      ctx.moveTo(x - 24, y + 6);
      ctx.lineTo(x - 16, y - 20);
      ctx.lineTo(x + 6, y - 26);
      ctx.lineTo(x + 24, y - 4);
      ctx.lineTo(x + 14, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 18);
      ctx.lineTo(x + 4, y - 24);
      ctx.lineTo(x + 12, y - 10);
      ctx.lineTo(x - 6, y - 8);
      ctx.closePath();
      ctx.fill();
      if (!node.alive) {
        ctx.fillStyle = '#7d7d84';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Berry bush: leafy when it holds berries, bare twigs after picking.
      ctx.strokeStyle = node.alive ? '#3c7a34' : '#6b4a2b';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x, y + 4);
        ctx.lineTo(x + i * 12, y - 14 - Math.abs(i) * -4);
        ctx.stroke();
      }
      if (node.alive) {
        ctx.fillStyle = '#2e6b2e';
        ctx.beginPath();
        ctx.arc(x - 12, y - 12, 13, 0, Math.PI * 2);
        ctx.arc(x + 12, y - 12, 13, 0, Math.PI * 2);
        ctx.arc(x, y - 22, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d23b3b';
        for (const [bx, by] of [[-14, -14], [10, -18], [2, -26], [16, -8], [-4, -10]]) {
          ctx.beginPath();
          ctx.arc(x + bx, y + by, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (node.alive && node.hits < 3 && node.kind !== 'bush') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 16, y - 96, 32, 5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(x - 16, y - 96, 32 * (node.hits / 3), 5);
    }
  }

  function drawStructure(s, cam, time) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -260 || x > width + 260 || y < -260 || y > height + 260) return;
    if (s.kind === 'campfire') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y + 10, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8d8d94';
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 4);
      ctx.lineTo(x + 14, y - 4);
      ctx.moveTo(x + 14, y + 4);
      ctx.lineTo(x - 14, y - 4);
      ctx.stroke();
      const flick = Math.sin(time * 11 + s.flame) * 3 + Math.sin(time * 23 + s.flame * 2) * 1.5;
      ctx.fillStyle = '#e8862a';
      ctx.beginPath();
      ctx.moveTo(x - 11, y + 2);
      ctx.quadraticCurveTo(x - 6, y - 26 - flick, x, y - 34 - flick);
      ctx.quadraticCurveTo(x + 6, y - 26 - flick, x + 11, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 2);
      ctx.quadraticCurveTo(x - 3, y - 16 - flick, x, y - 22 - flick);
      ctx.quadraticCurveTo(x + 3, y - 16 - flick, x + 6, y + 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 52, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x - 44, y + 10);
      ctx.lineTo(x, y - 42);
      ctx.lineTo(x + 44, y + 10);
      ctx.stroke();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.moveTo(x - 38, y + 8);
      ctx.lineTo(x, y - 38);
      ctx.lineTo(x + 38, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8874f';
      ctx.beginPath();
      ctx.moveTo(x - 38, y + 8);
      ctx.lineTo(x, y - 38);
      ctx.lineTo(x + 12, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7d5f3c';
      ctx.fillRect(x - 26, y + 2, 52, 8);
    }
  }

  function drawWolf(wolf, cam, time, isNight) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    if (x < -60 || x > width + 60 || y < -60 || y > height + 60) return;
    const bob = Math.sin(time * 9 + wolf.phase) * 2;
    const facing = wolf.flee > 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNight ? '#23232e' : '#4a4a58';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 20 * facing, y - 8 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 14 * facing, y - 16 + bob);
    ctx.lineTo(x + 18 * facing, y - 26 + bob);
    ctx.lineTo(x + 24 * facing, y - 15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isNight ? '#23232e' : '#4a4a58';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + bob);
    ctx.quadraticCurveTo(x - 38, y - 6 + bob, x - 30, y - 14 + bob);
    ctx.stroke();
    ctx.fillStyle = isNight ? '#ff4d4d' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(x + 23 * facing, y - 10 + bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.hp < 2) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 16, y - 34, 32, 4);
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(x - 16, y - 34, 16 * wolf.hp, 4);
    }
  }

  function drawPlayer(state, cam, time) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hooded cloak, with a pale rim so the character reads at a glance.
    ctx.fillStyle = p.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0 ? '#a33' : '#2e6b4e';
    ctx.beginPath();
    ctx.arc(x, y + bob, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#245741';
    ctx.beginPath();
    ctx.arc(x, y - 4 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    // Face and hood point.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.facing) * 4, y - 4 + bob + Math.sin(p.facing) * 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e6b4e';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 10 + bob);
    ctx.lineTo(x + Math.cos(p.facing) * 12, y - 14 + bob + Math.sin(p.facing) * 6);
    ctx.lineTo(x + 8, y - 8 + bob);
    ctx.closePath();
    ctx.fill();
    // Hatchet swing arc.
    if (p.swingAnim > 0) {
      const progress = 1 - p.swingAnim / 0.28;
      const angle = p.facing - 1.1 + progress * 2.2;
      const hx = x + Math.cos(angle) * 30;
      const hy = y + bob + Math.sin(angle) * 30;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y + bob, 30, p.facing - 1.1, angle);
      ctx.stroke();
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * 14, y + bob + Math.sin(angle) * 14);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(state, cam) {
    for (const part of state.particles) {
      const x = part.x - cam.x;
      const y = part.y - cam.y;
      if (x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
      const alpha = Math.max(0, part.life / part.maxLife);
      if (part.kind === 'leaf') {
        ctx.fillStyle = `rgba(122, 168, 74, ${alpha})`;
        ctx.fillRect(x, y, part.size, part.size * 0.6);
      } else if (part.kind === 'firefly') {
        ctx.fillStyle = `rgba(230, 255, 150, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, part.size * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.kind === 'ember') {
        ctx.fillStyle = `rgba(255, 160, 60, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, part.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.kind === 'spark') {
        ctx.fillStyle = `rgba(255, 230, 120, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, part.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.kind === 'stone') {
        ctx.fillStyle = `rgba(180, 180, 190, ${alpha})`;
        ctx.fillRect(x, y, part.size, part.size);
      } else {
        ctx.fillStyle = `rgba(255, 90, 90, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, part.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawLighting(state, cam, fraction) {
    const level = lightLevel(fraction);
    const darkness = 1 - level;
    if (darkness <= 0.02) return;
    lightCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, width, height);
    lightCtx.fillStyle = `rgba(6, 10, 38, ${(darkness * 0.82).toFixed(3)})`;
    lightCtx.fillRect(0, 0, width, height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const p = state.player;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    let glow = lightCtx.createRadialGradient(px, py, 10, px, py, 130);
    glow.addColorStop(0, 'rgba(0,0,0,0.75)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = glow;
    lightCtx.beginPath();
    lightCtx.arc(px, py, 130, 0, Math.PI * 2);
    lightCtx.fill();
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const fx = s.x - cam.x;
      const fy = s.y - cam.y;
      const flicker = FIRE.lightRadius + Math.sin(state.time * 9 + s.flame) * 10;
      glow = lightCtx.createRadialGradient(fx, fy, 20, fx, fy, flicker);
      glow.addColorStop(0, 'rgba(0,0,0,0.95)');
      glow.addColorStop(0.6, 'rgba(0,0,0,0.6)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = glow;
      lightCtx.beginPath();
      lightCtx.arc(fx, fy, flicker, 0, Math.PI * 2);
      lightCtx.fill();
    }
    ctx.drawImage(light, 0, 0, width, height);
    // Warm dusk tint.
    if (fraction >= 0.5 && fraction < 0.68) {
      ctx.fillStyle = `rgba(255, 120, 40, ${(0.1 * (1 - level)).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function bar(x, y, w, h, fraction, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
    ctx.fill();
    ctx.fillStyle = '#222';
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    if (fraction > 0) {
      roundRect(ctx, x, y, Math.max(6, w * fraction), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(state, score, best, muted, fraction) {
    const inv = state.inventory;
    ctx.textBaseline = 'alphabetic';
    // Top-left: day badge + phase + clock dial.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, 14, 12, 208, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${state.day}`, 26, 34);
    ctx.fillStyle = '#fff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(phaseName(fraction, state.isNight), 96, 34);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(state.isNight ? 'Wolves hunt at night' : 'Gather before dark', 26, 54);
    // Clock dial.
    const cx = 196;
    const cy = 38;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
    const hand = fraction * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = state.isNight ? '#cfe3ff' : '#ffd23e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hand) * 12, cy + Math.sin(hand) * 12);
    ctx.stroke();
    ctx.fillStyle = state.isNight ? '#cfe3ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(hand) * 12, cy + Math.sin(hand) * 12, 3, 0, Math.PI * 2);
    ctx.fill();
    // Top-right: score.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, width - 214, 12, 200, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${score}`, width - 28, 34);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`Best ${best}   ${muted ? 'Muted (M)' : 'Sound on (M)'}`, width - 28, 54);
    // Bottom-left: health + hunger.
    bar(14, height - 64, 240, 20, state.player.health / PLAYER.maxHealth, '#e84c4c', 'HEALTH');
    bar(14, height - 36, 240, 20, state.player.hunger / PLAYER.maxHunger, '#e8862a', 'HUNGER');
    // Bottom-right: inventory chips.
    const chips = [
      { label: 'Wood', count: inv.wood, color: '#8a5a2b', key: '' },
      { label: 'Stone', count: inv.stone, color: '#8d8d94', key: '' },
      { label: 'Berry', count: inv.berry, color: '#d23b3b', key: 'F to eat' },
    ];
    let chipX = width - 14;
    for (let i = chips.length - 1; i >= 0; i -= 1) {
      const chip = chips[i];
      const text = `${chip.label} ${chip.count}${chip.key ? ` · ${chip.key}` : ''}`;
      ctx.font = 'bold 14px system-ui, sans-serif';
      const w = ctx.measureText(text).width + 34;
      chipX -= w + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, chipX, height - 60, w, 44, 10);
      ctx.fill();
      ctx.fillStyle = chip.color;
      ctx.beginPath();
      ctx.arc(chipX + 16, height - 38, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(text, chipX + 28, height - 33);
    }
    // Build hints above the inventory.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, width - 374, height - 108, 360, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('1 Campfire (5 wood, 3 stone)   2 Shelter (8 wood)', width - 26, height - 85);
    // Controls line, bottom centre.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const hint = 'WASD / arrows move   ·   Click or E gather & fight   ·   1 campfire   ·   2 shelter   ·   F eat berry   ·   P pause';
    ctx.font = '13px system-ui, sans-serif';
    const hw = ctx.measureText(hint).width + 24;
    roundRect(ctx, (width - hw) / 2, height - 28, hw, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#e8f0e0';
    ctx.textAlign = 'center';
    ctx.fillText(hint, width / 2, height - 13);
    // Toasts under the top bar.
    ctx.textAlign = 'center';
    let toastY = 84;
    for (const toast of state.toasts) {
      const alpha = Math.min(1, toast.life);
      ctx.fillStyle = `rgba(0,0,0,${0.6 * alpha})`;
      const tw = ctx.measureText(toast.text).width + 28;
      roundRect(ctx, (width - tw) / 2, toastY, tw, 28, 8);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(toast.text, width / 2, toastY + 19);
      toastY += 36;
    }
  }

  function drawTitle(state, best, fraction) {
    ctx.fillStyle = 'rgba(4, 10, 6, 0.62)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('EMBERWOOD', width / 2, height / 2 - 118);
    ctx.fillStyle = '#fff';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('Survive the forest. Mind the dark.', width / 2, height / 2 - 78);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Gather wood, stone and berries by day. Build a campfire before night —', width / 2, height / 2 - 34);
    ctx.fillText('its light is the only thing the shadow wolves fear.', width / 2, height / 2 - 10);
    const lines = [
      'WASD / Arrow keys — move',
      'Mouse click or E — gather wood, stone, berries · fight wolves',
      '1 — build campfire (5 wood, 3 stone)      2 — build shelter (8 wood)',
      'F — eat a berry (+hunger)      P — pause      M — mute',
    ];
    ctx.fillStyle = '#e8f0e0';
    ctx.font = '16px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, height / 2 + 34 + i * 26);
    });
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press Enter or click to begin', width / 2, height / 2 + 168);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = '#cfe3ff';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, width / 2, height / 2 + 198);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('Paused', width / 2, height / 2 - 10);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('Press P or Enter to keep surviving', width / 2, height / 2 + 28);
  }

  function drawOver(state, score, best) {
    ctx.fillStyle = 'rgba(10, 4, 4, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('The forest claims another…', width / 2, height / 2 - 90);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} and gathered ${state.gathered} resources.`, width / 2, height / 2 - 40);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`Score ${score}`, width / 2, height / 2 + 6);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Best ${best}`, width / 2, height / 2 + 38);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press Enter to try again', width / 2, height / 2 + 84);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, score, best, muted, world) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fraction = (state.time % CYCLE) / CYCLE;
    const cam = camera(state);
    const ordered = [...state.nodes, ...state.structures].sort((a, b) => a.y - b.y);
    drawGround(state, cam);
    for (const item of ordered) {
      if (item.kind === 'campfire' || item.kind === 'shelter') drawStructure(item, cam, state.time);
      else drawNode(item, cam, state.time);
    }
    for (const wolf of state.wolves) drawWolf(wolf, cam, state.time, state.isNight);
    drawPlayer(state, cam, state.time);
    drawParticles(state, cam);
    drawLighting(state, cam, fraction);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, score, best, muted, fraction);
    if (screen === SCREEN_TITLE) drawTitle(state, best, fraction);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, score, best);
  }

  return { draw, resize, camera };
}
