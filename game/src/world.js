// Emberwood's world: one state object and one fixed-step update. The player
// gathers wood, stone and berries, builds a campfire and a shelter, and survives
// nights when shadow wolves hunt. Every random choice comes from the seeded
// generator, so a seed replays the same forest.
import {
  BERRY_FOOD,
  COST,
  DAY,
  FIRE,
  NODE,
  PLAYER,
  SHELTER,
  WOLF,
  WORLD,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_HURT = 2;
export const EVENT_BUILD = 4;
export const EVENT_EAT = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAY = 32;
export const EVENT_DENIED = 64;
export const EVENT_OVER = 128;
export const EVENT_SCARED = 256;
export const EVENT_HOWL = 512;

const CYCLE = DAY.dayLength + DAY.nightLength;
const SPAWN = { x: WORLD.width / 2, y: WORLD.height / 2 };
const POND = { x: 560, y: 420, rx: 200, ry: 130 };

function farFromSpawn(x, y, distance) {
  return Math.hypot(x - SPAWN.x, y - SPAWN.y) > distance;
}

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1.15;
}

export function createWorld(random) {
  const state = {
    random,
    seed: 0,
    time: 0,
    day: 1,
    isNight: false,
    wasNight: false,
    player: {
      x: SPAWN.x,
      y: SPAWN.y,
      facing: -Math.PI / 2,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      swingTimer: 0,
      swingAnim: 0,
      hurtTimer: 0,
      moving: false,
    },
    inventory: { wood: 0, stone: 0, berry: 0 },
    nodes: [],
    structures: [],
    wolves: [],
    particles: [],
    toasts: [],
    patches: [],
    flowers: [],
    gathered: 0,
    built: 0,
    scared: 0,
    over: false,
    nightSpawned: false,
    leafTimer: 0,
    fireTimer: 0,
    pond: POND,
    spawn: SPAWN,
  };

  function scatter(kind, count, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 4000) {
      guard += 1;
      const x = random.range(80, WORLD.width - 80);
      const y = random.range(80, WORLD.height - 80);
      if (!farFromSpawn(x, y, 150) || inPond(x, y)) continue;
      let clear = true;
      for (const other of state.nodes) {
        if (Math.hypot(other.x - x, other.y - y) < minGap) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      placed.push({ kind, x, y, hits: kind === 'tree' || kind === 'rock' ? NODE.treeHits : 1, alive: true, regrow: 0, phase: random.next() * Math.PI * 2 });
    }
    return placed;
  }

  function reset(seed) {
    state.seed = seed;
    state.time = 0;
    state.day = 1;
    state.isNight = false;
    state.wasNight = false;
    state.player.x = SPAWN.x;
    state.player.y = SPAWN.y;
    state.player.facing = -Math.PI / 2;
    state.player.health = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.swingTimer = 0;
    state.player.swingAnim = 0;
    state.player.hurtTimer = 0;
    state.player.moving = false;
    state.inventory.wood = 0;
    state.inventory.stone = 0;
    state.inventory.berry = 0;
    state.structures.length = 0;
    state.wolves.length = 0;
    state.particles.length = 0;
    state.toasts.length = 0;
    state.gathered = 0;
    state.built = 0;
    state.scared = 0;
    state.over = false;
    state.nightSpawned = false;
    state.leafTimer = 0;
    state.fireTimer = 0;
    state.pond = POND;
    state.spawn = SPAWN;
    state.nodes = [
      ...scatter('tree', 26, 110),
      ...scatter('rock', 14, 120),
      ...scatter('bush', 12, 130),
    ];
    state.patches = [];
    for (let i = 0; i < 110; i += 1) {
      state.patches.push({
        x: random.range(0, WORLD.width),
        y: random.range(0, WORLD.height),
        r: random.range(18, 60),
        shade: random.pick([0, 1, 2]),
      });
    }
    state.flowers = [];
    for (let i = 0; i < 46; i += 1) {
      const x = random.range(40, WORLD.width - 40);
      const y = random.range(40, WORLD.height - 40);
      if (inPond(x, y)) continue;
      state.flowers.push({ x, y, color: random.pick(['#e8e06a', '#e89ac0', '#f2f2f2', '#c98ae8']) });
    }
  }

  function toast(text) {
    state.toasts.push({ text, life: 2.6 });
    if (state.toasts.length > 4) state.toasts.shift();
  }

  function burst(x, y, kind, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 20,
        life: random.range(0.4, 0.9),
        maxLife: 0.9,
        kind,
        size: random.range(2, 5),
      });
    }
    if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
  }

  function nearestNode(maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const node of state.nodes) {
      if (!node.alive) continue;
      const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const wolf of state.wolves) {
      const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = wolf;
      }
    }
    return best;
  }

  function nearFire(x, y, extra) {
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      if (Math.hypot(s.x - x, s.y - y) < FIRE.wolfKeepOut + extra) return s;
    }
    return null;
  }

  function swing() {
    const p = state.player;
    p.swingTimer = PLAYER.swingCooldown;
    p.swingAnim = 0.28;
    const wolf = nearestWolf(PLAYER.swingRange + 14);
    if (wolf) {
      wolf.hp -= 1;
      wolf.flee = 2.5;
      burst(wolf.x, wolf.y, 'hit', 8, 120);
      if (wolf.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(wolf), 1);
        state.scared += 1;
        toast('Wolf driven off! +15');
        return EVENT_SCARED;
      }
      return EVENT_GATHER;
    }
    const node = nearestNode(PLAYER.swingRange);
    if (!node) return 0;
    node.hits -= 1;
    burst(node.x, node.y - 10, node.kind === 'rock' ? 'stone' : 'leaf', 7, 110);
    if (node.hits > 0) return EVENT_GATHER;
    node.alive = false;
    node.regrow = node.kind === 'bush' ? NODE.bushRegrow : NODE.respawn;
    if (node.kind === 'tree') {
      state.inventory.wood += NODE.treeYield;
      state.gathered += NODE.treeYield;
      toast(`+${NODE.treeYield} Wood`);
    } else if (node.kind === 'rock') {
      state.inventory.stone += NODE.rockYield;
      state.gathered += NODE.rockYield;
      toast(`+${NODE.rockYield} Stone`);
    } else {
      state.inventory.berry += NODE.bushYield;
      state.gathered += NODE.bushYield;
      toast(`+${NODE.bushYield} Berries`);
    }
    burst(node.x, node.y - 10, 'spark', 10, 140);
    return EVENT_GATHER;
  }

  function tryBuild(kind) {
    const cost = kind === 'campfire' ? COST.campfire : COST.shelter;
    const inv = state.inventory;
    if (inv.wood < cost.wood || inv.stone < cost.stone) {
      toast(`Need ${cost.wood} wood${cost.stone ? `, ${cost.stone} stone` : ''}`);
      return EVENT_DENIED;
    }
    inv.wood -= cost.wood;
    inv.stone -= cost.stone;
    const p = state.player;
    const dist = kind === 'campfire' ? 52 : 74;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(p.facing) * dist));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(p.facing) * dist));
    state.structures.push({ kind, x, y, flame: random.next() * Math.PI * 2 });
    state.built += 1;
    toast(kind === 'campfire' ? 'Campfire built — its light keeps wolves back' : 'Shelter built — rest near it to heal');
    return EVENT_BUILD;
  }

  function spawnWolves() {
    const count = Math.min(WOLF.baseCount + (state.day - 1) * WOLF.perNight, WOLF.maxCount);
    for (let i = 0; i < count; i += 1) {
      let x;
      let y;
      let guard = 0;
      do {
        const edge = random.int(0, 3);
        if (edge === 0) {
          x = random.range(60, WORLD.width - 60);
          y = 60;
        } else if (edge === 1) {
          x = random.range(60, WORLD.width - 60);
          y = WORLD.height - 60;
        } else if (edge === 2) {
          x = 60;
          y = random.range(60, WORLD.height - 60);
        } else {
          x = WORLD.width - 60;
          y = random.range(60, WORLD.height - 60);
        }
        guard += 1;
      } while (guard < 20 && Math.hypot(x - state.player.x, y - state.player.y) < 520);
      state.wolves.push({ x, y, hp: 2, biteTimer: 0, flee: 0, phase: random.next() * Math.PI * 2 });
    }
  }

  function step(dt, cmd, demo) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.time += dt;
    const cyclePos = (state.time % CYCLE) / CYCLE;
    const newDay = Math.floor(state.time / CYCLE) + 1;
    const isNight = cyclePos >= DAY.duskAt;
    if (newDay !== state.day) {
      state.day = newDay;
      events |= EVENT_DAY;
      state.wolves.length = 0;
      state.nightSpawned = false;
      toast(`Day ${state.day} — dawn breaks, the wolves scatter`);
    }
    if (isNight && !state.isNight) {
      events |= EVENT_NIGHT;
      if (!state.nightSpawned) {
        state.nightSpawned = true;
        spawnWolves();
        events |= EVENT_HOWL;
        toast('Night falls — shadow wolves stir in the dark');
      }
    }
    state.isNight = isNight;

    // Movement, with a soft push out of trunks and boulders.
    p.moving = cmd.dx !== 0 || cmd.dy !== 0;
    if (p.moving) {
      p.x += cmd.dx * PLAYER.speed * dt;
      p.y += cmd.dy * PLAYER.speed * dt;
      if (cmd.aimX !== null && cmd.aimX !== undefined) {
        p.facing = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
      } else {
        p.facing = Math.atan2(cmd.dy, cmd.dx);
      }
      p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
      p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
      for (const node of state.nodes) {
        if (!node.alive || node.kind === 'bush') continue;
        const d = Math.hypot(node.x - p.x, node.y - p.y);
        const min = node.kind === 'tree' ? 26 : 30;
        if (d > 0.01 && d < min + p.radius) {
          const push = (min + p.radius - d) / d;
          p.x -= (node.x - p.x) * push * 0.5;
          p.y -= (node.y - p.y) * push * 0.5;
        }
      }
    } else if (cmd.aimX !== null && cmd.aimX !== undefined) {
      p.facing = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
    }

    p.swingTimer = Math.max(0, p.swingTimer - dt);
    p.swingAnim = Math.max(0, p.swingAnim - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);

    if (cmd.swing && p.swingTimer <= 0) events |= swing();
    if (cmd.eat) {
      if (state.inventory.berry > 0 && p.hunger < PLAYER.maxHunger) {
        state.inventory.berry -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + BERRY_FOOD);
        burst(p.x, p.y - 16, 'spark', 6, 60);
        events |= EVENT_EAT;
      } else if (state.inventory.berry <= 0) {
        toast('No berries — pick a berry bush (E near it)');
        events |= EVENT_DENIED;
      }
    }
    if (cmd.buildFire) events |= tryBuild('campfire');
    if (cmd.buildShelter) events |= tryBuild('shelter');

    // Hunger, starvation and slow recovery.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.health -= PLAYER.starveDamage * dt;
    } else if (p.hunger > PLAYER.regenHungerAbove && p.health < PLAYER.maxHealth) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regenRate * dt);
    }
    for (const s of state.structures) {
      if (s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < SHELTER.healRadius) {
        p.health = Math.min(PLAYER.maxHealth, p.health + SHELTER.healRate * dt);
      }
    }

    // Regrowing nodes.
    for (const node of state.nodes) {
      if (!node.alive) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          node.alive = true;
          node.hits = node.kind === 'tree' || node.kind === 'rock' ? NODE.treeHits : 1;
        }
      }
    }

    // Wolves hunt, but firelight holds them off.
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
      wolf.flee = Math.max(0, wolf.flee - dt);
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      let mx = dx / dist;
      let my = dy / dist;
      if (wolf.flee > 0) {
        mx = -mx;
        my = -my;
      } else {
        const fire = nearFire(wolf.x, wolf.y, 0);
        if (fire) {
          const fx = wolf.x - fire.x;
          const fy = wolf.y - fire.y;
          const fd = Math.hypot(fx, fy) || 1;
          mx = fx / fd;
          my = fy / fd;
        }
      }
      const speed = wolf.flee > 0 ? WOLF.speed * 1.25 : WOLF.speed;
      wolf.x += mx * speed * dt;
      wolf.y += my * speed * dt;
      wolf.x = Math.max(20, Math.min(WORLD.width - 20, wolf.x));
      wolf.y = Math.max(20, Math.min(WORLD.height - 20, wolf.y));
      if (wolf.flee <= 0 && dist < WOLF.attackRange && wolf.biteTimer <= 0 && !nearFire(p.x, p.y, -40)) {
        wolf.biteTimer = WOLF.biteCooldown;
        p.health -= WOLF.biteDamage;
        p.hurtTimer = 0.5;
        burst(p.x, p.y - 10, 'hit', 10, 140);
        toast('A wolf bites you! (-10)');
        events |= EVENT_HURT;
      }
    }

    // Campfire crackle and drifting leaves keep the world alive.
    state.fireTimer -= dt;
    if (state.fireTimer <= 0 && state.structures.some((s) => s.kind === 'campfire')) {
      state.fireTimer = random.range(0.15, 0.5);
      const fire = state.structures.find((s) => s.kind === 'campfire');
      if (fire) {
        state.particles.push({
          x: fire.x + random.range(-8, 8),
          y: fire.y - 6,
          vx: random.range(-8, 8),
          vy: random.range(-70, -40),
          life: random.range(0.4, 0.9),
          maxLife: 0.9,
          kind: 'ember',
          size: random.range(2, 4),
        });
      }
    }
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      state.leafTimer = random.range(0.4, 1.2);
      state.particles.push({
        x: random.range(0, WORLD.width),
        y: random.range(0, WORLD.height),
        vx: random.range(12, 30),
        vy: random.range(6, 18),
        life: random.range(3, 6),
        maxLife: 6,
        kind: state.isNight ? 'firefly' : 'leaf',
        size: random.range(2, 4),
      });
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const part = state.particles[i];
      part.life -= dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      if (part.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].life -= dt;
      if (state.toasts[i].life <= 0) state.toasts.splice(i, 1);
    }

    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    if (demo) {
      // Attract mode behind the title screen: the world idles, nothing can kill.
      p.health = PLAYER.maxHealth;
      p.hunger = PLAYER.maxHunger;
      state.over = false;
    }
    return events;
  }

  function score() {
    return state.day * 100 + state.gathered * 5 + state.built * 25 + state.scared * 15;
  }

  return {
    state,
    reset,
    step,
    score,
    get dayFraction() {
      return (state.time % CYCLE) / CYCLE;
    },
    get pond() {
      return POND;
    },
    get spawn() {
      return SPAWN;
    },
  };
}
