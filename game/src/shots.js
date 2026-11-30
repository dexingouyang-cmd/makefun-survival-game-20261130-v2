// The screenshot scenes behind ?shot=start|play|night|end. Each one plays
// the real rules forward from a fresh world for a fixed time, steered by a
// simple autopilot, so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 22;
const PLAY_SECONDS = 32;
const NIGHT_SECONDS = 50;
const END_LIMIT_SECONDS = 400;
const SAMPLE = STEP;

/** Steer toward a point: a unit move vector, or still when already there. */
function steerToward(state, x, y) {
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 12) return { x: 0, y: 0 };
  return { x: dx / distance, y: dy / distance };
}

/**
 * The autopilot's brain, one step at a time: eat when hungry, fight the
 * wolves at night when armed, hide by the fire when not, and by day gather
 * what the next craft needs, then build the campfire and the spear.
 */
function autopilot(world, state) {
  const player = state.player;
  const move = { x: 0, y: 0 };
  const acts = { gather: false, attack: false, eat: false, craft: null };
  const night = world.isNight();

  if (player.hunger < 42 && state.inventory.food > 0) acts.eat = true;

  if (night && state.wolves.length > 0) {
    const wolf = world.nearestWolf(player.x, player.y, 420);
    if (wolf) {
      if (state.hasSpear) {
        const toWolf = steerToward(state, wolf.x, wolf.y);
        move.x = toWolf.x;
        move.y = toWolf.y;
        const distance = Math.hypot(wolf.x - player.x, wolf.y - player.y);
        if (distance < PLAYER.attackRange) acts.attack = true;
        return { move, acts };
      }
      const fire = world.nearestCampfire(player.x, player.y);
      if (fire) {
        const toFire = steerToward(state, fire.x, fire.y);
        move.x = toFire.x;
        move.y = toFire.y;
        return { move, acts };
      }
      const toClearing = steerToward(state, state.clearing.x, state.clearing.y);
      move.x = toClearing.x;
      move.y = toClearing.y;
      return { move, acts };
    }
  }

  // Daytime work list, in order: campfire, spear, then stock up.
  if (state.campfires.length === 0) {
    if (state.inventory.wood >= 5 && state.inventory.stone >= 3) {
      acts.craft = 'campfire';
      return { move, acts };
    }
    return gatherStep(world, state, state.inventory.wood < 5 ? 'tree' : 'rock');
  }
  if (!state.hasSpear) {
    if (state.inventory.wood >= 3 && state.inventory.stone >= 2) {
      acts.craft = 'spear';
      return { move, acts };
    }
    return gatherStep(world, state, state.inventory.wood < 3 ? 'tree' : 'rock');
  }
  if (!state.hasTorch && state.inventory.wood >= 2 && !night) {
    acts.craft = 'torch';
    return { move, acts };
  }
  if (state.inventory.food < 6) return gatherStep(world, state, 'bush');
  if (state.inventory.wood < 10) return gatherStep(world, state, 'tree');
  if (state.inventory.stone < 6) return gatherStep(world, state, 'rock');
  // Stocked: wait by the fire for the night.
  const fire = world.nearestCampfire(player.x, player.y);
  if (fire) {
    const toFire = steerToward(state, fire.x + 40, fire.y + 40);
    move.x = toFire.x;
    move.y = toFire.y;
  }
  return { move, acts };
}

/** Move to the nearest node of `kind` and gather when in range. */
function gatherStep(world, state, kind) {
  const move = { x: 0, y: 0 };
  const acts = { gather: false, attack: false, eat: false, craft: null };
  const node = world.nearestNode(kind, state.player.x, state.player.y, 100000);
  if (!node) return { move, acts };
  const distance = Math.hypot(node.x - state.player.x, node.y - state.player.y);
  if (distance < PLAYER.gatherRange - 6) {
    acts.gather = true;
    return { move, acts };
  }
  const toNode = steerToward(state, node.x, node.y);
  move.x = toNode.x;
  move.y = toNode.y;
  return { move, acts };
}

/** Run the simulation forward for `seconds`, steered by the autopilot. */
function simulate(world, seconds, pilot) {
  let events = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    const decision = pilot ? pilot(world, world.state) : { move: { x: 0, y: 0 }, acts: { gather: false, attack: false, eat: false, craft: null } };
    events = world.step(SAMPLE, decision.move, decision.acts);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    simulate(world, START_SECONDS, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, autopilot);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    simulate(world, NIGHT_SECONDS, autopilot);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  simulate(world, END_LIMIT_SECONDS, autopilot);
  if (world.state.won) return { screen: SCREEN_WIN, best: world.state.score };
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
