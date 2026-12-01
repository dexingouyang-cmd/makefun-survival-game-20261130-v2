// Emberfall Vale — world state and rules: generation, day and night, hunger,
// wolves, gathering, crafting, winning and losing. No drawing and no DOM in
// here, so the screenshot stager can run it headless.
import {
  WORLD_W,
  WORLD_H,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  GATHER_RANGE,
  ATTACK_RANGE,
  CLICK_SLOP,
  DAY_LENGTH,
  NIGHT_LENGTH,
  TOTAL_DAYS,
  HUNGER_DRAIN,
  RAIN_HUNGER_MULT,
  STARVE_DRAIN,
  REGEN_RATE,
  WOLF_BITE,
  WOLF_BITE_COOLDOWN,
  WOLF_HP,
  WOLF_SPEED,
  CAMPFIRE_RADIUS,
  NODE_REGROW,
  GATHER_YIELD_MIN,
  GATHER_YIELD_MAX,
  SCORE_GATHER,
  SCORE_WOLF,
  SCORE_DAY,
  SCORE_CRAFT,
  COSTS,
  EAT_RAW,
  EAT_MEAL,
} from "./config.js";
import { mulberry32, range, int, pick, chance } from "./random.js";

export const SCREEN_TITLE = "title";
export const SCREEN_PLAY = "play";
export const SCREEN_WIN = "win";
export const SCREEN_OVER = "over";

export const EVT_GATHER = "gather";
export const EVT_CRAFT = "craft";
export const EVT_EAT = "eat";
export const EVT_ATTACK = "attack";
export const EVT_HIT = "hit";
export const EVT_WOLF_DRIVEN = "wolf-driven";
export const EVT_HOWL = "howl";
export const EVT_WIN = "win";
export const EVT_LOSE = "lose";
export const EVT_RAIN_START = "rain-start";
export const EVT_RAIN_END = "rain-end";
export const EVT_DAWN = "dawn";
export const EVT_NIGHT = "night";

const RESOURCE_OF = { tree: "wood", rock: "stone", bush: "food" };
const LABEL_OF = { wood: "Wood", stone: "Stone", food: "Food" };
const CRAFT_NAME = { campfire: "Campfire", torch: "Torch", spear: "Spear", meal: "Cooked meal" };
const CRAFT_KEY = { 1: "campfire", 2: "torch", 3: "spear", 4: "meal" };

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const nodes = [];
  const kinds = [
    ["tree", 46],
    ["rock", 30],
    ["bush", 26],
  ];
  for (const [kind, count] of kinds) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 4000) {
      guard += 1;
      const x = range(rng, 70, WORLD_W - 70);
      const y = range(rng, 70, WORLD_H - 70);
      if (Math.hypot(x - cx, y - cy) < 150) continue;
      let clear = true;
      for (const n of nodes) {
        if (Math.hypot(n.x - x, n.y - y) < 58) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const max = kind === "bush" ? int(rng, 2, 3) : int(rng, 3, 5);
      nodes.push({ kind, x, y, amount: max, max, regrow: 0, wobble: rng() * Math.PI * 2 });
      placed += 1;
    }
  }
  const flowers = [];
  for (let i = 0; i < 70; i += 1) {
    flowers.push({
      x: range(rng, 40, WORLD_W - 40),
      y: range(rng, 40, WORLD_H - 40),
      color: pick(rng, ["#e86a92", "#f2d06b", "#ffffff", "#c084fc"]),
      size: range(rng, 3, 5),
    });
  }
  return {
    seed,
    rng,
    screen: SCREEN_TITLE,
    paused: false,
    time: 0,
    day: 1,
    phase: "day",
    phaseT: 0,
    raining: false,
    rainT: range(rng, 20, 34),
    player: { x: cx, y: cy, hp: 100, hunger: 100, face: 1, moving: false },
    inv: { wood: 0, stone: 0, food: 0, meals: 0, spear: false, torch: false },
    nodes,
    flowers,
    wolves: [],
    fires: [],
    score: 0,
    gathered: 0,
    wolvesDriven: 0,
    built: 0,
    crafted: 0,
    floaters: [],
    banner: null,
    events: [],
  };
}

export function setBanner(world, text, seconds) {
  world.banner = { text, t: seconds };
}

export function phaseProgress(world) {
  const len = world.phase === "day" ? DAY_LENGTH : NIGHT_LENGTH;
  return Math.min(1, world.phaseT / len);
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bd = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

export function nearestNodeOfKind(world, kind, x, y) {
  let best = null;
  let bd = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== kind || n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

export function nearestWolf(world, x, y, maxDist) {
  let best = null;
  let bd = maxDist;
  for (const w of world.wolves) {
    if (w.flee) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}

export function nearestFire(world, x, y, maxDist) {
  let best = null;
  let bd = maxDist;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}

export function gatherNode(world, node) {
  const take = Math.min(node.amount, int(world.rng, GATHER_YIELD_MIN, GATHER_YIELD_MAX));
  node.amount -= take;
  if (node.amount <= 0) node.regrow = NODE_REGROW;
  const res = RESOURCE_OF[node.kind];
  world.inv[res] += take;
  world.gathered += take;
  world.score += take * SCORE_GATHER;
  world.floaters.push({ x: node.x, y: node.y - 24, text: `+${take} ${LABEL_OF[res]}`, t: 1.2, color: "#ffffff" });
  world.events.push(EVT_GATHER);
  return take;
}

export function eatFood(world) {
  const p = world.player;
  if (world.inv.meals > 0 && p.hunger < 100) {
    world.inv.meals -= 1;
    p.hunger = Math.min(100, p.hunger + EAT_MEAL);
    world.floaters.push({ x: p.x, y: p.y - 26, text: `+${EAT_MEAL} hunger`, t: 1.2, color: "#ffd166" });
    world.events.push(EVT_EAT);
    return true;
  }
  if (world.inv.food > 0 && p.hunger < 100) {
    world.inv.food -= 1;
    p.hunger = Math.min(100, p.hunger + EAT_RAW);
    world.floaters.push({ x: p.x, y: p.y - 26, text: `+${EAT_RAW} hunger`, t: 1.2, color: "#ffd166" });
    world.events.push(EVT_EAT);
    return true;
  }
  return false;
}

export function canCraft(world, item) {
  const inv = world.inv;
  const cost = COSTS[item];
  if (!cost) return { ok: false, reason: "Unknown recipe." };
  if (item === "campfire") {
    if (inv.wood < cost.wood || inv.stone < cost.stone) {
      return { ok: false, reason: `Need ${cost.wood} wood and ${cost.stone} stone for a campfire.` };
    }
  } else if (item === "torch") {
    if (inv.torch) return { ok: false, reason: "You already carry a torch." };
    if (inv.wood < cost.wood) return { ok: false, reason: `Need ${cost.wood} wood for a torch.` };
  } else if (item === "spear") {
    if (inv.spear) return { ok: false, reason: "You already carry a spear." };
    if (inv.wood < cost.wood || inv.stone < cost.stone) {
      return { ok: false, reason: `Need ${cost.wood} wood and ${cost.stone} stone for a spear.` };
    }
  } else if (item === "meal") {
    if (inv.food < cost.food) return { ok: false, reason: `Need ${cost.food} food to cook a meal.` };
    if (!nearestFire(world, world.player.x, world.player.y, 130)) {
      return { ok: false, reason: "Cook by a lit campfire." };
    }
  }
  return { ok: true, reason: "" };
}

export function craft(world, item) {
  const check = canCraft(world, item);
  if (!check.ok) {
    setBanner(world, check.reason, 2.5);
    return false;
  }
  const inv = world.inv;
  const cost = COSTS[item];
  inv.wood -= cost.wood || 0;
  inv.stone -= cost.stone || 0;
  if (item === "campfire") {
    world.fires.push({ x: world.player.x, y: world.player.y, lit: true });
    world.built += 1;
  } else if (item === "torch") {
    inv.torch = true;
  } else if (item === "spear") {
    inv.spear = true;
  } else if (item === "meal") {
    inv.food -= cost.food;
    inv.meals += 1;
  }
  world.crafted += 1;
  world.score += SCORE_CRAFT[item];
  world.events.push(EVT_CRAFT);
  setBanner(world, `${CRAFT_NAME[item]} crafted!`, 2.5);
  return true;
}

function spawnWolves(world) {
  const count = 1 + Math.ceil(world.day / 2);
  for (let i = 0; i < count; i += 1) {
    const side = int(world.rng, 0, 3);
    let x;
    let y;
    if (side === 0) {
      x = range(world.rng, 60, WORLD_W - 60);
      y = 60;
    } else if (side === 1) {
      x = range(world.rng, 60, WORLD_W - 60);
      y = WORLD_H - 60;
    } else if (side === 2) {
      x = 60;
      y = range(world.rng, 60, WORLD_H - 60);
    } else {
      x = WORLD_W - 60;
      y = range(world.rng, 60, WORLD_H - 60);
    }
    world.wolves.push({
      x,
      y,
      hp: WOLF_HP,
      cool: 1,
      strafe: chance(world.rng, 0.5) ? 1 : -1,
      flee: false,
      gone: false,
    });
  }
}

function attackWolf(world, wolf) {
  const p = world.player;
  wolf.hp -= 1;
  const dx = wolf.x - p.x;
  const dy = wolf.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  wolf.x += (dx / d) * 42;
  wolf.y += (dy / d) * 42;
  world.events.push(EVT_ATTACK);
  world.floaters.push({ x: wolf.x, y: wolf.y - 20, text: "Hit!", t: 0.8, color: "#ffe066" });
  if (wolf.hp <= 0) {
    wolf.flee = true;
    world.wolvesDriven += 1;
    world.score += SCORE_WOLF;
    world.events.push(EVT_WOLF_DRIVEN);
    world.floaters.push({ x: wolf.x, y: wolf.y - 34, text: "Wolf driven off! +30", t: 1.4, color: "#ffe066" });
  }
}

function updateWolf(world, wolf, dt) {
  const p = world.player;
  wolf.cool -= dt;
  const dx = p.x - wolf.x;
  const dy = p.y - wolf.y;
  const d = Math.hypot(dx, dy) || 1;
  if (wolf.flee) {
    wolf.x -= (dx / d) * WOLF_SPEED * dt;
    wolf.y -= (dy / d) * WOLF_SPEED * dt;
    if (wolf.x < -80 || wolf.x > WORLD_W + 80 || wolf.y < -80 || wolf.y > WORLD_H + 80) wolf.gone = true;
    return;
  }
  // A lit campfire keeps wolves out: slide around its edge, never closer.
  const fire = nearestFire(world, wolf.x, wolf.y, CAMPFIRE_RADIUS);
  if (fire) {
    const fdx = wolf.x - fire.x;
    const fdy = wolf.y - fire.y;
    const fd = Math.hypot(fdx, fdy) || 1;
    const tx = fire.x + (fdx / fd) * (CAMPFIRE_RADIUS + 12);
    const ty = fire.y + (fdy / fd) * (CAMPFIRE_RADIUS + 12);
    wolf.x += (tx - wolf.x) * Math.min(1, dt * 1.2);
    wolf.y += (ty - wolf.y) * Math.min(1, dt * 1.2);
    wolf.x += (-fdy / fd) * wolf.strafe * 26 * dt;
    wolf.y += (fdx / fd) * wolf.strafe * 26 * dt;
    return;
  }
  if (d > 54) {
    wolf.x += (dx / d) * WOLF_SPEED * dt;
    wolf.y += (dy / d) * WOLF_SPEED * dt;
  } else {
    // Circle the player and bite when close.
    wolf.x += (-dy / d) * wolf.strafe * 46 * dt;
    wolf.y += (dx / d) * wolf.strafe * 46 * dt;
    const nd = Math.hypot(p.x - wolf.x, p.y - wolf.y) || 1;
    if (nd > 60) {
      wolf.x += ((p.x - wolf.x) / nd) * 30 * dt;
      wolf.y += ((p.y - wolf.y) / nd) * 30 * dt;
    }
    if (d < 48 && wolf.cool <= 0) {
      p.hp -= WOLF_BITE;
      wolf.cool = WOLF_BITE_COOLDOWN;
      world.floaters.push({ x: p.x, y: p.y - 26, text: `-${WOLF_BITE} HP`, t: 1.1, color: "#ff6b6b" });
      world.events.push(EVT_HIT);
    }
  }
}

export function step(world, input, dt) {
  // On the title screen the world idles: time passes for the backdrop only.
  if (world.screen === SCREEN_TITLE) {
    world.time += dt;
    return;
  }
  if (world.screen !== SCREEN_PLAY || world.paused) return;
  world.time += dt;
  world.phaseT += dt;
  const p = world.player;

  // Day turns to night, night turns to dawn — and dawn of day 6 is the win.
  if (world.phase === "day" && world.phaseT >= DAY_LENGTH) {
    world.phase = "night";
    world.phaseT = 0;
    spawnWolves(world);
    world.events.push(EVT_HOWL, EVT_NIGHT);
    setBanner(world, `Night ${world.day} falls — wolves stir beyond the treeline.`, 4);
  } else if (world.phase === "night" && world.phaseT >= NIGHT_LENGTH) {
    world.day += 1;
    world.phaseT = 0;
    for (const wolf of world.wolves) wolf.flee = true;
    world.score += SCORE_DAY;
    if (world.day > TOTAL_DAYS) {
      world.phase = "day";
      world.screen = SCREEN_WIN;
      world.events.push(EVT_WIN);
      return;
    }
    world.phase = "day";
    world.events.push(EVT_DAWN);
    setBanner(world, `Dawn of Day ${world.day} — you survived the night.`, 4);
  }

  // Weather comes and goes.
  world.rainT -= dt;
  if (world.rainT <= 0) {
    if (world.raining) {
      if (chance(world.rng, 0.7)) {
        world.raining = false;
        world.events.push(EVT_RAIN_END);
        setBanner(world, "The rain passes.", 3);
      }
      world.rainT = range(world.rng, 16, 30);
    } else {
      if (chance(world.rng, 0.4)) {
        world.raining = true;
        world.events.push(EVT_RAIN_START);
        setBanner(world, "Rain rolls in — hunger bites faster in the wet.", 4);
      }
      world.rainT = range(world.rng, 14, 30);
    }
  }

  // Hunger drains; at zero hunger, health drains instead.
  const drain = HUNGER_DRAIN * (world.raining ? RAIN_HUNGER_MULT : 1) * dt;
  p.hunger = Math.max(0, p.hunger - drain);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DRAIN * dt;
  } else if (p.hunger > 80) {
    p.hp = Math.min(100, p.hp + REGEN_RATE * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    world.screen = SCREEN_OVER;
    world.events.push(EVT_LOSE);
    return;
  }

  // Movement.
  let mx = 0;
  let my = 0;
  const keys = input.keys || new Set();
  if (keys.has("a")) mx -= 1;
  if (keys.has("d")) mx += 1;
  if (keys.has("w")) my -= 1;
  if (keys.has("s")) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * PLAYER_SPEED * dt;
    p.y += (my / len) * PLAYER_SPEED * dt;
    if (mx !== 0) p.face = Math.sign(mx);
    p.moving = true;
  } else {
    p.moving = false;
  }
  p.x = Math.max(24, Math.min(WORLD_W - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD_H - 24, p.y));
  // Trees and rocks are solid; bushes are not.
  for (const n of world.nodes) {
    if (n.kind === "bush" || n.amount <= 0) continue;
    const r = (n.kind === "tree" ? 20 : 22) + PLAYER_RADIUS;
    const dx = p.x - n.x;
    const dy = p.y - n.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < r) {
      p.x = n.x + (dx / d) * r;
      p.y = n.y + (dy / d) * r;
    }
  }

  // Click: attack a nearby wolf with the spear, else gather the node.
  if (input.clickEdge && input.click) {
    const c = input.click;
    const wolf = nearestWolf(world, c.x, c.y, CLICK_SLOP);
    if (wolf && world.inv.spear && dist(p, wolf) <= ATTACK_RANGE) {
      attackWolf(world, wolf);
    } else {
      const node = nearestNode(world, c.x, c.y, CLICK_SLOP);
      if (node && dist(p, node) <= GATHER_RANGE && node.amount > 0) gatherNode(world, node);
    }
  }

  // E: gather the node at your feet, else eat.
  if (input.eatEdge) {
    const node = nearestNode(world, p.x, p.y, GATHER_RANGE);
    if (node && node.amount > 0) gatherNode(world, node);
    else eatFood(world);
  }

  // Crafting keys 1-4.
  if (input.craftEdge) {
    const item = CRAFT_KEY[input.craftEdge];
    if (item) craft(world, item);
  }

  // Wolves hunt, circle, bite — or flee at dawn.
  for (const wolf of world.wolves) updateWolf(world, wolf, dt);
  world.wolves = world.wolves.filter((wolf) => !wolf.gone);

  // Stripped nodes regrow.
  for (const n of world.nodes) {
    if (n.amount <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.amount = n.max;
    }
  }

  // Floating feedback and the message banner fade out.
  for (const f of world.floaters) {
    f.t -= dt;
    f.y -= 22 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.t > 0);
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
}
