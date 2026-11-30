// The screenshot scenes behind ?shot=day|build|night|title. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (walk to the nearest needed node, swing when close, eat when hungry,
// build when the resources are in hand), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** The autopilot's current errand: which node kind it wants next. */
function wantedKind(world) {
  const inv = world.state.inventory;
  const hasFire = world.state.structures.some((s) => s.kind === 'campfire');
  const hasShelter = world.state.structures.some((s) => s.kind === 'shelter');
  if (!hasFire) {
    if (inv.wood < 5) return 'tree';
    if (inv.stone < 3) return 'rock';
    return null;
  }
  if (!hasShelter && inv.wood < 8) return 'tree';
  if (inv.berry < 3) return 'bush';
  return 'tree';
}

function nearestNodeOf(world, kind) {
  const p = world.state.player;
  let best = null;
  let bestDist = Infinity;
  for (const node of world.state.nodes) {
    if (!node.alive || node.kind !== kind) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** One autopilot decision: a command shaped like the input module's. */
function autopilot(world) {
  const p = world.state.player;
  const inv = world.state.inventory;
  const cmd = { dx: 0, dy: 0, swing: false, eat: false, buildFire: false, buildShelter: false, aimX: null, aimY: null };
  if (inv.berry > 0 && p.hunger < 65) cmd.eat = true;
  const hasFire = world.state.structures.some((s) => s.kind === 'campfire');
  const hasShelter = world.state.structures.some((s) => s.kind === 'shelter');
  if (!hasFire && inv.wood >= 5 && inv.stone >= 3) {
    cmd.buildFire = true;
    return cmd;
  }
  if (hasFire && !hasShelter && inv.wood >= 8) {
    cmd.buildShelter = true;
    return cmd;
  }
  // At night, stand by the campfire and let the wolves circle it.
  if (world.state.isNight && hasFire) {
    const fire = world.state.structures.find((s) => s.kind === 'campfire');
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d > 46) {
      cmd.dx = (fire.x - p.x) / d;
      cmd.dy = (fire.y - p.y) / d;
    }
    const wolf = world.state.wolves[0];
    if (wolf) {
      cmd.aimX = wolf.x;
      cmd.aimY = wolf.y;
      if (Math.hypot(wolf.x - p.x, wolf.y - p.y) < 80) cmd.swing = true;
    }
    return cmd;
  }
  const kind = wantedKind(world);
  if (!kind) return cmd;
  const node = nearestNodeOf(world, kind);
  if (!node) return cmd;
  const d = Math.hypot(node.x - p.x, node.y - p.y);
  cmd.aimX = node.x;
  cmd.aimY = node.y;
  if (d > 62) {
    cmd.dx = (node.x - p.x) / d;
    cmd.dy = (node.y - p.y) / d;
  } else {
    cmd.swing = true;
  }
  return cmd;
}

/** Step the world forward `seconds` under the autopilot. */
function playFor(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, autopilot(world), false);
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * day: mid-morning, mid-gather. build: campfire and shelter standing.
 * night: deep into night one, wolves circling the firelight. title: the
 * attract-mode title screen.
 */
export function stageShot(name, world) {
  world.reset(7);
  if (name === 'title') {
    for (let i = 0; i < 6 / SAMPLE; i += 1) world.step(SAMPLE, { dx: 0, dy: 0, swing: false, eat: false, buildFire: false, buildShelter: false, aimX: null, aimY: null }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    playFor(world, 26);
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'build') {
    // Gather and build, then stop soon after both structures stand so the
    // player, the campfire and the shelter are all in the frame.
    const idle = { dx: 0, dy: 0, swing: false, eat: false, buildFire: false, buildShelter: false, aimX: null, aimY: null };
    for (let t = 0; t < 150; t += 1) {
      playFor(world, 1);
      const hasFire = world.state.structures.some((s) => s.kind === 'campfire');
      const hasShelter = world.state.structures.some((s) => s.kind === 'shelter');
      if (hasFire && hasShelter) break;
    }
    for (let i = 0; i < 2 / SAMPLE; i += 1) world.step(SAMPLE, idle, false);
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'night') {
    // Gather and build through the first day, then stand by the fire as the
    // wolves arrive. Night starts at 90 s; 108 s is 18 s into night one.
    playFor(world, 108);
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  playFor(world, 20);
  return { screen: SCREEN_PLAY, best: world.score() };
}
