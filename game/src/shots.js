// Emberfall Vale — deterministic screenshot scenes for ?shot=start|play|night|end.
// The same seed always gives the same frame: the world is reset, then driven
// forward by a simple autopilot that eats when hungry, gathers what the next
// craft needs by day, and hides by the fire (or fights, spear in hand) at night.
import { createWorld, step, nearestNodeOfKind, nearestWolf, nearestFire, canCraft, SCREEN_TITLE, SCREEN_PLAY } from "./world.js";
import { GATHER_RANGE, ATTACK_RANGE } from "./config.js";

function blankInput() {
  return { keys: new Set(), click: null, clickEdge: false, eatEdge: false, craftEdge: null };
}

// What the autopilot gathers next: campfire first, then spear, then torch,
// then food and a stock of wood and stone.
function nextNeed(world) {
  const inv = world.inv;
  if (world.fires.length === 0) {
    if (inv.wood < 5) return "tree";
    if (inv.stone < 3) return "rock";
  }
  if (!inv.spear) {
    if (inv.wood < 3) return "tree";
    if (inv.stone < 2) return "rock";
  }
  if (!inv.torch && inv.wood < 2) return "tree";
  if (inv.food < 8) return "bush";
  if (inv.wood < 8) return "tree";
  if (inv.stone < 6) return "rock";
  return "bush";
}

function autopilotInput(world) {
  const input = blankInput();
  const p = world.player;
  if (p.hunger < 60 && (world.inv.meals > 0 || world.inv.food > 0)) input.eatEdge = true;

  // Craft the moment a recipe is affordable.
  if (world.fires.length === 0 && canCraft(world, "campfire").ok) input.craftEdge = "1";
  else if (!world.inv.spear && canCraft(world, "spear").ok) input.craftEdge = "3";
  else if (!world.inv.torch && canCraft(world, "torch").ok) input.craftEdge = "2";
  else if (world.inv.food >= 4 && nearestFire(world, p.x, p.y, 140) && canCraft(world, "meal").ok) {
    input.craftEdge = "4";
  }

  let tx = null;
  let ty = null;
  if (world.phase === "night") {
    const wolf = nearestWolf(world, p.x, p.y, 420);
    const fire = nearestFire(world, p.x, p.y, 100000);
    if (fire) {
      // Huddle by the fire: wolves will not close in on a lit campfire.
      tx = fire.x;
      ty = fire.y;
    } else if (world.inv.spear && wolf) {
      tx = wolf.x;
      ty = wolf.y;
      if (Math.hypot(wolf.x - p.x, wolf.y - p.y) <= ATTACK_RANGE) {
        input.click = { x: wolf.x, y: wolf.y };
        input.clickEdge = true;
      }
    } else if (wolf) {
      // No fire and no spear: run away from the wolf, toward open ground.
      tx = p.x + (p.x - wolf.x);
      ty = p.y + (p.y - wolf.y);
    }
  } else {
    const kind = nextNeed(world);
    const node = nearestNodeOfKind(world, kind, p.x, p.y);
    if (node) {
      const d = Math.hypot(node.x - p.x, node.y - p.y);
      if (d <= GATHER_RANGE) {
        input.click = { x: node.x, y: node.y };
        input.clickEdge = true;
      } else {
        tx = node.x;
        ty = node.y;
      }
    }
  }
  if (tx !== null && ty !== null) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    if (dx > 8) input.keys.add("d");
    else if (dx < -8) input.keys.add("a");
    if (dy > 8) input.keys.add("s");
    else if (dy < -8) input.keys.add("w");
  }
  return input;
}

const DT = 1 / 30;

function simulate(world, seconds, autopilot) {
  const steps = Math.ceil(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SCREEN_PLAY && world.screen !== SCREEN_TITLE) break;
    step(world, autopilot ? autopilotInput(world) : blankInput(), DT);
  }
}

// Resets the world in place, stages one named scene, and returns the screen
// the scene ends on: title, play, win or over.
export function stageShot(name, world) {
  const fresh = createWorld(world.seed || 1);
  Object.assign(world, fresh);
  if (name === "start") {
    world.screen = SCREEN_TITLE;
    simulate(world, 22, false);
    return world.screen;
  }
  world.screen = SCREEN_PLAY;
  if (name === "play") simulate(world, 32, true);
  else if (name === "night") simulate(world, 50, true);
  else if (name === "end") simulate(world, 402, true);
  else simulate(world, 32, true);
  return world.screen;
}
