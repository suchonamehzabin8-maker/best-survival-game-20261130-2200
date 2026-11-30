// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the forest. ?shot=day|build|night|title (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_BUILD,
  EVENT_DAY,
  EVENT_DENIED,
  EVENT_EAT,
  EVENT_GATHER,
  EVENT_HOWL,
  EVENT_HURT,
  EVENT_NIGHT,
  EVENT_OVER,
  EVENT_SCARED,
} from './world.js';
import {
  ACTION_BUILD_FIRE,
  ACTION_BUILD_SHELTER,
  ACTION_CONFIRM,
  ACTION_EAT,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createSoundBank } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
world.reset(seed);
const renderer = createRenderer(canvas);
const sounds = createSoundBank();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 0, sounds.muted, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  // A read-only handle for play-testing and screenshots; the game never reads it.
  window.__emberwood = world;
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) sounds.chop();
    if (events & EVENT_SCARED) sounds.pickup();
    if (events & EVENT_HURT) sounds.hurt();
    if (events & EVENT_BUILD) sounds.build();
    if (events & EVENT_EAT) sounds.eat();
    if (events & EVENT_DENIED) sounds.denied();
    if (events & EVENT_NIGHT) sounds.howl();
    if (events & EVENT_HOWL) sounds.howl();
    if (events & EVENT_DAY) sounds.chime();
    if (events & EVENT_OVER) sounds.gameOver();
  }

  function startGame() {
    world.reset(seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone and berries — build a campfire before night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`The forest claims another. Score ${score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sounds.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      sounds.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dx: 0, dy: 0, swing: false, eat: false, buildFire: false, buildShelter: false, aimX: null, aimY: null }, true);
      return;
    }
    const cam = renderer.camera(world.state);
    const mouse = input.mouse;
    const aimX = mouse.inside ? mouse.x + cam.x : null;
    const aimY = mouse.inside ? mouse.y + cam.y : null;
    const dir = input.direction();
    const events = world.step(
      STEP,
      {
        dx: dir.x,
        dy: dir.y,
        swing: input.swinging,
        eat: Boolean(actions & ACTION_EAT),
        buildFire: Boolean(actions & ACTION_BUILD_FIRE),
        buildShelter: Boolean(actions & ACTION_BUILD_SHELTER),
        aimX,
        aimY,
      },
      false,
    );
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HURT) announce(`A wolf bit you. Health ${Math.round(world.state.player.health)}.`);
    else if (events & EVENT_NIGHT) announce('Night falls. Stay near your campfire.');
    else if (events & EVENT_DAY) announce(`Day ${world.state.day}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.score(), best, sounds.muted, world);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('pointerdown', () => sounds.unlock(), { once: true });

  announce('Emberwood. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
