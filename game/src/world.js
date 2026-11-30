// Emberfall Vale — the world: terrain, resources, the survivor, the wolves,
// the day-night clock, gathering, crafting and the win/lose rules. Pure
// simulation: it knows nothing about the canvas; the renderer paints it.
import {
  CAMPFIRE, COUNT, CRAFT, DAYLIGHT_FRACTION, DAY_LENGTH, DAYS_TO_WIN,
  PLAYER, STEP, TORCH_LIGHT_RADIUS, VITALS, WOLF, WORLD, YIELD,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_EAT = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_DAY = 128;
export const EVENT_NIGHT = 256;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FLOWER = 'flower';
export const KIND_GRASS = 'grass';

const WOLF_NAMES = ['Ash', 'Briar', 'Cinder', 'Dusk', 'Ember', 'Frost', 'Hollow', 'Moss'];

/** A resource node the survivor can gather from until its stock runs out. */
function makeNode(kind, x, y, random) {
  const stock = kind === KIND_TREE ? 3 : kind === KIND_ROCK ? 3 : 2;
  return { kind, x, y, stock, maxStock: stock, sway: random.next() * Math.PI * 2 };
}

export function createWorld(random) {
  const state = freshState(random);
  const world = { state, random };

  function freshState(random) {
    const nodes = [];
    const used = [];
    function clearOf(x, y, gap) {
      for (let i = 0; i < used.length; i += 1) {
        const dx = used[i][0] - x;
        const dy = used[i][1] - y;
        if (dx * dx + dy * dy < gap * gap) return false;
      }
      return true;
    }
    function scatter(kind, count, gap) {
      for (let placed = 0, tries = 0; placed < count && tries < count * 30; tries += 1) {
        const x = random.range(90, WORLD.width - 90);
        const y = random.range(90, WORLD.height - 90);
        if (!clearOf(x, y, gap)) continue;
        nodes.push(makeNode(kind, x, y, random));
        used.push([x, y]);
      }
    }
    scatter(KIND_TREE, COUNT.trees, 110);
    scatter(KIND_ROCK, COUNT.rocks, 120);
    scatter(KIND_BUSH, COUNT.bushes, 110);
    scatter(KIND_FLOWER, COUNT.flowers, 40);
    scatter(KIND_GRASS, COUNT.grass, 26);
    // A small clearing at the centre: the survivor wakes here, and it is
    // where the first campfire belongs.
    const clearing = { x: WORLD.width / 2, y: WORLD.height / 2 };
    return {
      time: 0,
      day: 1,
      over: false,
      won: false,
      score: 0,
      wolvesSlain: 0,
      gathered: 0,
      crafted: 0,
      rain: 0,
      rainTimer: random.range(18, 40),
      player: {
        x: clearing.x, y: clearing.y, facing: 1,
        health: VITALS.healthMax, hunger: VITALS.hungerMax,
        moving: false, gathering: null, gatherProgress: 0,
        attacking: 0, attackCooldown: 0, hurtFlash: 0,
      },
      inventory: { wood: 0, stone: 0, food: 3 },
      hasSpear: false,
      hasTorch: false,
      campfires: [],
      wolves: [],
      floaters: [],
      nodes,
      clearing,
      message: '',
      messageTimer: 0,
    };
  }

  function daylight() {
    // 0 at night; by day a smooth arc, 0 at dawn, 1 at noon, 0 at dusk.
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    if (phase > DAYLIGHT_FRACTION) return 0;
    return Math.sin((phase / DAYLIGHT_FRACTION) * Math.PI);
  }

  function isNight() {
    return (state.time % DAY_LENGTH) / DAY_LENGTH > DAYLIGHT_FRACTION;
  }

  function addFloater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, life: 1.2 });
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 3.5;
  }

  function nearestNode(kind, x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (let i = 0; i < state.nodes.length; i += 1) {
      const node = state.nodes[i];
      if (node.kind !== kind || node.stock <= 0) continue;
      const dx = node.x - x;
      const dy = node.y - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (let i = 0; i < state.wolves.length; i += 1) {
      const wolf = state.wolves[i];
      const dx = wolf.x - x;
      const dy = wolf.y - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = wolf;
      }
    }
    return best;
  }

  function nearestCampfire(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (let i = 0; i < state.campfires.length; i += 1) {
      const fire = state.campfires[i];
      const dx = fire.x - x;
      const dy = fire.y - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = fire;
      }
    }
    return best;
  }

  function spawnWolfPack() {
    const count = Math.min(2 + state.day, 8);
    const angle = random.next() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const a = angle + (i / count) * Math.PI * 2;
      const radius = random.range(620, 780);
      const x = Math.max(60, Math.min(WORLD.width - 60, state.player.x + Math.cos(a) * radius));
      const y = Math.max(60, Math.min(WORLD.height - 60, state.player.y + Math.sin(a) * radius));
      state.wolves.push({
        name: WOLF_NAMES[(state.day * 3 + i) % WOLF_NAMES.length],
        x, y, health: WOLF.health, biteTimer: 0, howlTimer: random.range(0, 2),
      });
    }
    say(`Night ${state.day} — ${count} wolves are hunting. Stay near the fire!`);
  }

  function finishGather(node) {
    node.stock -= 1;
    const kind = node.kind;
    const gain = kind === KIND_TREE ? YIELD.wood : kind === KIND_ROCK ? YIELD.stone : YIELD.food;
    const key = kind === KIND_TREE ? 'wood' : kind === KIND_ROCK ? 'stone' : 'food';
    state.inventory[key] += gain;
    state.gathered += gain;
    addFloater(node.x, node.y - 34, `+${gain} ${key}`, '#ffe9a8');
    if (node.stock <= 0) addFloater(node.x, node.y - 52, kind === KIND_BUSH ? 'picked clean' : 'used up', '#c9d6c5');
    return EVENT_GATHER;
  }

  function tryGather(dt, gatherHeld) {
    const player = state.player;
    if (!gatherHeld) {
      player.gathering = null;
      player.gatherProgress = 0;
      return EVENT_NONE;
    }
    const target = nearestNode(KIND_TREE, player.x, player.y, PLAYER.gatherRange)
      || nearestNode(KIND_ROCK, player.x, player.y, PLAYER.gatherRange)
      || nearestNode(KIND_BUSH, player.x, player.y, PLAYER.gatherRange);
    if (!target) {
      player.gathering = null;
      player.gatherProgress = 0;
      return EVENT_NONE;
    }
    player.gathering = target;
    player.gatherProgress += dt / PLAYER.gatherSeconds;
    if (player.gatherProgress >= 1) {
      player.gatherProgress = 0;
      return finishGather(target);
    }
    return EVENT_NONE;
  }

  function tryAttack() {
    const player = state.player;
    if (!state.hasSpear || player.attackCooldown > 0) return EVENT_NONE;
    const wolf = nearestWolf(player.x, player.y, PLAYER.attackRange);
    if (!wolf) return EVENT_NONE;
    player.attacking = 0.22;
    player.attackCooldown = PLAYER.attackSeconds;
    wolf.health -= PLAYER.attackDamage;
    addFloater(wolf.x, wolf.y - 26, `-${PLAYER.attackDamage}`, '#ffb3a0');
    if (wolf.health <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.wolvesSlain += 1;
      state.inventory.food += YIELD.meat;
      addFloater(wolf.x, wolf.y - 44, `+${YIELD.meat} meat`, '#ffe9a8');
      return EVENT_WOLF_DOWN;
    }
    return EVENT_HIT;
  }

  function eatFood() {
    if (state.inventory.food <= 0) {
      say('No food left — gather berries from the bushes.');
      return EVENT_NONE;
    }
    state.inventory.food -= 1;
    const player = state.player;
    player.hunger = Math.min(VITALS.hungerMax, player.hunger + VITALS.eatFoodHunger);
    player.health = Math.min(VITALS.healthMax, player.health + VITALS.eatFoodHealth);
    addFloater(player.x, player.y - 30, '+food', '#a8e6a1');
    return EVENT_EAT;
  }

  /** Craft by name: campfire, torch, spear or meal. Returns an event mask. */
  function craft(name) {
    const player = state.player;
    if (name === 'campfire') {
      if (state.inventory.wood < CRAFT.campfire.wood || state.inventory.stone < CRAFT.campfire.stone) {
        say(`Campfire needs ${CRAFT.campfire.wood} wood and ${CRAFT.campfire.stone} stone.`);
        return EVENT_NONE;
      }
      const fire = nearestCampfire(player.x, player.y);
      if (fire && Math.hypot(fire.x - player.x, fire.y - player.y) < CAMPFIRE.buildRadius) {
        say('Too close to another campfire.');
        return EVENT_NONE;
      }
      state.inventory.wood -= CRAFT.campfire.wood;
      state.inventory.stone -= CRAFT.campfire.stone;
      state.campfires.push({ x: player.x + 44, y: player.y + 30, born: state.time });
      state.crafted += 1;
      addFloater(player.x, player.y - 30, 'Campfire built!', '#ffb347');
      say('Campfire built — its light keeps the wolves away.');
      return EVENT_CRAFT;
    }
    if (name === 'torch') {
      if (state.hasTorch) {
        say('You already carry a torch.');
        return EVENT_NONE;
      }
      if (state.inventory.wood < CRAFT.torch.wood) {
        say(`A torch needs ${CRAFT.torch.wood} wood.`);
        return EVENT_NONE;
      }
      state.inventory.wood -= CRAFT.torch.wood;
      state.hasTorch = true;
      state.crafted += 1;
      say('Torch lit — you carry your own light now.');
      return EVENT_CRAFT;
    }
    if (name === 'spear') {
      if (state.hasSpear) {
        say('You already carry a spear.');
        return EVENT_NONE;
      }
      if (state.inventory.wood < CRAFT.spear.wood || state.inventory.stone < CRAFT.spear.stone) {
        say(`A spear needs ${CRAFT.spear.wood} wood and ${CRAFT.spear.stone} stone.`);
        return EVENT_NONE;
      }
      state.inventory.wood -= CRAFT.spear.wood;
      state.inventory.stone -= CRAFT.spear.stone;
      state.hasSpear = true;
      state.crafted += 1;
      say('Spear crafted — click near a wolf to drive it off.');
      return EVENT_CRAFT;
    }
    if (name === 'meal') {
      const fire = nearestCampfire(player.x, player.y);
      if (!fire || Math.hypot(fire.x - player.x, fire.y - player.y) > CAMPFIRE.lightRadius) {
        say('Cook a meal at a campfire.');
        return EVENT_NONE;
      }
      if (state.inventory.food < CRAFT.meal.food) {
        say(`A cooked meal needs ${CRAFT.meal.food} food.`);
        return EVENT_NONE;
      }
      state.inventory.food -= CRAFT.meal.food;
      player.hunger = Math.min(VITALS.hungerMax, player.hunger + VITALS.cookedMealHunger);
      player.health = Math.min(VITALS.healthMax, player.health + VITALS.cookedMealHealth);
      addFloater(player.x, player.y - 30, 'Cooked meal +42', '#a8e6a1');
      return EVENT_EAT;
    }
    return EVENT_NONE;
  }

  function stepWolves(dt) {
    const player = state.player;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      wolf.howlTimer -= dt;
      wolf.biteTimer -= dt;
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const distance = Math.hypot(dx, dy) || 1;
      // Wolves circle the firelight instead of stepping into it.
      const fire = nearestCampfire(wolf.x, wolf.y);
      const fireDistance = fire ? Math.hypot(fire.x - wolf.x, fire.y - wolf.y) : Infinity;
      let moveX = dx / distance;
      let moveY = dy / distance;
      if (fireDistance < WOLF.fireKeepOut) {
        const fx = (wolf.x - fire.x) / (fireDistance || 1);
        const fy = (wolf.y - fire.y) / (fireDistance || 1);
        moveX = fx * 0.8 + moveX * 0.2;
        moveY = fy * 0.8 + moveY * 0.2;
      }
      wolf.x += moveX * WOLF.speed * dt;
      wolf.y += moveY * WOLF.speed * dt;
      wolf.x = Math.max(30, Math.min(WORLD.width - 30, wolf.x));
      wolf.y = Math.max(30, Math.min(WORLD.height - 30, wolf.y));
      if (distance < WOLF.radius + PLAYER.radius + 6 && wolf.biteTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        player.health -= WOLF.biteDamage;
        player.hurtFlash = 0.5;
        addFloater(player.x, player.y - 30, `-${WOLF.biteDamage}`, '#ff6b5e');
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
        }
      }
    }
  }

  function scoreNow() {
    return state.day * 1000 + state.gathered * 10 + state.wolvesSlain * 50
      + state.crafted * 40 + Math.round(state.player.health);
  }

  /** Advance the world one fixed step. `move` is {x, y} in -1..1, `acts` is a set of action flags. */
  function step(dt, move, acts) {
    if (state.over || state.won) return EVENT_NONE;
    let events = EVENT_NONE;
    const wasNight = isNight();
    state.time += dt;
    const nowNight = isNight();
    if (!wasNight && nowNight) {
      events |= EVENT_NIGHT;
      spawnWolfPack();
    }
    const dayNow = Math.floor(state.time / DAY_LENGTH) + 1;
    if (dayNow !== state.day) {
      state.day = dayNow;
      state.wolves.length = 0;
      events |= EVENT_DAY;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        state.score = scoreNow();
        return events | EVENT_WIN;
      }
      say(`Day ${state.day} — the sun is up. Gather while it lasts.`);
    }

    // Weather: short rain showers that dim the light and quicken hunger.
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.rain = state.rain > 0 ? 0 : random.range(6, 12);
      state.rainTimer = state.rain > 0 ? state.rain : random.range(22, 45);
      if (state.rain > 0) say('Rain rolls in — hunger bites faster in the wet.');
    }

    const player = state.player;
    const speed = PLAYER.speed * (player.gathering ? 0.4 : 1);
    player.x = Math.max(24, Math.min(WORLD.width - 24, player.x + move.x * speed * dt));
    player.y = Math.max(24, Math.min(WORLD.height - 24, player.y + move.y * speed * dt));
    player.moving = move.x !== 0 || move.y !== 0;
    if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    player.attacking = Math.max(0, player.attacking - dt);
    player.hurtFlash = Math.max(0, player.hurtFlash - dt);

    // Hunger always falls; starving hurts. A fire and a full belly heal.
    player.hunger -= VITALS.hungerDrainPerSecond * dt * (state.rain > 0 ? 1.4 : 1);
    if (player.hunger <= 0) {
      player.hunger = 0;
      player.health -= VITALS.starveDamagePerSecond * dt;
      if (player.health <= 0) {
        player.health = 0;
        state.over = true;
      }
    } else {
      const fire = nearestCampfire(player.x, player.y);
      const nearFire = fire && Math.hypot(fire.x - player.x, fire.y - player.y) < CAMPFIRE.lightRadius;
      const regen = nearFire ? VITALS.regenNearFirePerSecond : VITALS.regenFedPerSecond;
      if (player.hunger > 50) player.health = Math.min(VITALS.healthMax, player.health + regen * dt);
    }

    if (acts.gather) events |= tryGather(dt, true);
    else if (player.gathering) {
      player.gathering = null;
      player.gatherProgress = 0;
    }
    if (acts.attack) events |= tryAttack();
    if (acts.eat) events |= eatFood();
    if (acts.craft) events |= craft(acts.craft);
    if (nowNight) stepWolves(dt);

    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const floater = state.floaters[i];
      floater.life -= dt;
      floater.y -= 22 * dt;
      if (floater.life <= 0) state.floaters.splice(i, 1);
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    state.score = scoreNow();
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  function reset() {
    const next = freshState(random);
    for (const key of Object.keys(next)) state[key] = next[key];
  }

  world.step = step;
  world.reset = reset;
  world.craft = craft;
  world.eatFood = eatFood;
  world.daylight = daylight;
  world.isNight = isNight;
  world.nearestNode = nearestNode;
  world.nearestWolf = nearestWolf;
  world.nearestCampfire = nearestCampfire;
  world.say = say;
  return world;
}
