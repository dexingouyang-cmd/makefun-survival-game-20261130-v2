// Emberfall Vale — the game loop. Reads ?shot= and ?seed=, creates the world,
// stages one screenshot scene when asked, and otherwise runs the normal loop
// with fixed-step updates, input, rendering and sound.
import { VIEW_W, VIEW_H } from "./config.js";
import { createWorld, step, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER } from "./world.js";
import { render, cameraFor } from "./render.js";
import { createInput, attachInput } from "./input.js";
import { sfx } from "./sound.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get("seed") || "1", 10) || 1;
const shot = params.get("shot");

const world = createWorld(seed);
const input = createInput();
let camera = { x: 0, y: 0 };

attachInput(input, canvas, (sx, sy) => ({ x: sx + camera.x, y: sy + camera.y }));

function clearEdges() {
  input.clickEdge = false;
  input.click = null;
  input.eatEdge = false;
  input.craftEdge = null;
  input.startEdge = false;
  input.pauseEdge = false;
}

function playSounds() {
  for (const e of world.events) {
    if (e === "gather") sfx.gather();
    else if (e === "craft") sfx.craft();
    else if (e === "eat") sfx.eat();
    else if (e === "attack") sfx.attack();
    else if (e === "hit") sfx.hit();
    else if (e === "howl") sfx.howl();
    else if (e === "win") sfx.win();
    else if (e === "lose") sfx.lose();
  }
  world.events.length = 0;
}

function updateStatus() {
  if (!statusEl) return;
  const p = world.player;
  if (world.screen === SCREEN_TITLE) {
    statusEl.textContent = "Emberfall Vale. Press Space to survive.";
  } else if (world.screen === SCREEN_WIN) {
    statusEl.textContent = `You survived! Score ${world.score}.`;
  } else if (world.screen === SCREEN_OVER) {
    statusEl.textContent = `Game over on day ${world.day}. Score ${world.score}.`;
  } else {
    statusEl.textContent =
      `Day ${world.day} of 5, ${world.phase}. Health ${Math.round(p.hp)}, ` +
      `hunger ${Math.round(p.hunger)}. Score ${world.score}.`;
  }
}

if (shot) {
  // One staged frame for a screenshot, then stop: no loop, no input.
  stageShot(shot, world);
  camera = cameraFor(world);
  render(ctx, world);
  updateStatus();
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.pauseEdge && world.screen === SCREEN_PLAY) world.paused = !world.paused;
    if (input.startEdge || input.clickEdge) {
      if (world.screen === SCREEN_TITLE) {
        world.screen = SCREEN_PLAY;
        input.clickEdge = false;
        input.click = null;
      } else if (world.screen === SCREEN_WIN || world.screen === SCREEN_OVER) {
        const fresh = createWorld(seed);
        Object.assign(world, fresh);
        world.screen = SCREEN_PLAY;
        input.clickEdge = false;
        input.click = null;
      }
    }
    if (world.screen === SCREEN_PLAY && !world.paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        step(world, input, STEP);
        acc -= STEP;
        n += 1;
      }
      if (n === 5) acc = 0;
      playSounds();
    } else {
      world.events.length = 0;
    }
    clearEdges();
    camera = cameraFor(world);
    render(ctx, world);
    updateStatus();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
