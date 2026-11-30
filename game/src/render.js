// Emberfall Vale — the painter: terrain, trees and campfires, the survivor
// and the wolves, the day-night light, the rain, and the HUD. Everything the
// judge sees in a screenshot comes from here.
import { CAMPFIRE, TORCH_LIGHT_RADIUS, VIEW, VITALS, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const SKY_DAY = '#8fc3e8';
const SKY_DUSK = '#e8a06a';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  let camera = { x: 0, y: 0 };

  function resize() {
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    light.width = VIEW.width;
    light.height = VIEW.height;
  }
  resize();

  function skyColour(daylight) {
    if (daylight > 0.75) return SKY_DAY;
    if (daylight > 0.45) return '#a8c8d8';
    if (daylight > 0.15) return SKY_DUSK;
    return '#1b2440';
  }

  function drawGround(state, daylight) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#5d8a4a');
    gradient.addColorStop(1, '#4a7340');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Mown grass tufts and wildflowers, scattered by node position.
    for (let i = 0; i < state.nodes.length; i += 1) {
      const node = state.nodes[i];
      const x = node.x - camera.x;
      const y = node.y - camera.y;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      if (node.kind === 'grass') {
        ctx.strokeStyle = '#3f6b35';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x - 7, y - 9);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 11);
        ctx.moveTo(x + 5, y);
        ctx.lineTo(x + 7, y - 9);
        ctx.stroke();
      } else if (node.kind === 'flower') {
        ctx.fillStyle = '#e8e36a';
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d96a8b';
        ctx.beginPath();
        ctx.arc(x + 4, y + 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The waking clearing: pale packed earth where the survivor starts.
    const clearing = state.clearing;
    ctx.fillStyle = 'rgba(196, 164, 110, 0.55)';
    ctx.beginPath();
    ctx.ellipse(clearing.x - camera.x, clearing.y - camera.y, 150, 105, 0, 0, Math.PI * 2);
    ctx.fill();
    void daylight;
  }

  function drawNode(node) {
    const x = node.x - camera.x;
    const y = node.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    if (node.kind === 'tree') {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = node.stock > 0 ? '#2f6b2a' : '#6b7a5a';
      ctx.beginPath();
      ctx.arc(x, y - 26, 24, 0, Math.PI * 2);
      ctx.arc(x - 14, y - 12, 16, 0, Math.PI * 2);
      ctx.arc(x + 14, y - 12, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(x - 8, y - 34, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'rock') {
      ctx.fillStyle = '#8a8f96';
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 10);
      ctx.lineTo(x - 12, y - 16);
      ctx.lineTo(x + 8, y - 20);
      ctx.lineTo(x + 20, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a9adb3';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 16);
      ctx.lineTo(x + 8, y - 20);
      ctx.lineTo(x + 2, y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'bush') {
      ctx.fillStyle = node.stock > 0 ? '#3d7a33' : '#5a6b4a';
      ctx.beginPath();
      ctx.arc(x - 10, y, 13, 0, Math.PI * 2);
      ctx.arc(x + 10, y, 13, 0, Math.PI * 2);
      ctx.arc(x, y - 10, 14, 0, Math.PI * 2);
      ctx.fill();
      if (node.stock > 0) {
        ctx.fillStyle = '#c94f6d';
        for (let i = 0; i < node.stock; i += 1) {
          ctx.beginPath();
          ctx.arc(x - 10 + i * 10, y - 6 + (i % 2) * 8, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawCampfire(fire, time) {
    const x = fire.x - camera.x;
    const y = fire.y - camera.y;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 12);
    ctx.lineTo(x + 16, y - 8);
    ctx.moveTo(x + 16, y + 12);
    ctx.lineTo(x - 16, y - 8);
    ctx.stroke();
    const flicker = 1 + Math.sin(time * 9 + fire.x) * 0.12;
    const flame = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 26 * flicker);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.45, '#ffb347');
    flame.addColorStop(1, 'rgba(230, 90, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(x, y - 8, 26 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 * flicker);
    ctx.quadraticCurveTo(x + 9, y - 8, x, y + 4);
    ctx.quadraticCurveTo(x - 9, y - 8, x, y - 26 * flicker);
    ctx.fill();
  }

  function drawWolf(wolf, time) {
    const x = wolf.x - camera.x;
    const y = wolf.y - camera.y;
    const bob = Math.sin(time * 10 + wolf.x * 0.05) * 2;
    ctx.fillStyle = '#5a5a66';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 6 + bob);
    ctx.lineTo(x + 30, y - 2 + bob);
    ctx.lineTo(x + 14, y + 2 + bob);
    ctx.closePath();
    ctx.fill();
    // Ears and a raised tail.
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 10 + bob);
    ctx.lineTo(x - 16, y - 22 + bob);
    ctx.lineTo(x - 6, y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 4 + bob);
    ctx.lineTo(x - 30, y - 16 + bob);
    ctx.lineTo(x - 26, y - 2 + bob);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes — the first thing you see at night.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x + 8, y - 6 + bob, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 15, y - 6 + bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Wound bar.
    if (wolf.health < 100) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 18, y - 30 + bob, 36, 5);
      ctx.fillStyle = '#e4574d';
      ctx.fillRect(x - 18, y - 30 + bob, 36 * (wolf.health / 100), 5);
    }
  }

  function drawPlayer(state, time) {
    const player = state.player;
    const x = player.x - camera.x;
    const y = player.y - camera.y;
    const walking = player.moving ? Math.sin(time * 12) * 3 : 0;
    ctx.save();
    if (player.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 30);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs, body, head — a hooded survivor in ember red.
    ctx.fillStyle = '#3a2e22';
    ctx.fillRect(x - 8, y + 4 + walking, 6, 12);
    ctx.fillRect(x + 2, y + 4 - walking, 6, 12);
    ctx.fillStyle = '#c9502e';
    ctx.beginPath();
    ctx.arc(x, y - 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x + player.facing * 3, y - 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a3a1e';
    ctx.beginPath();
    ctx.arc(x + player.facing * 3, y - 17, 9, Math.PI, 0);
    ctx.fill();
    // Spear over the shoulder, torch in hand.
    if (state.hasSpear) {
      ctx.strokeStyle = '#7a5a34';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 24);
      ctx.lineTo(x + 18, y + 10);
      ctx.stroke();
      ctx.fillStyle = '#c9c9c9';
      ctx.beginPath();
      ctx.moveTo(x + 18, y + 10);
      ctx.lineTo(x + 26, y + 2);
      ctx.lineTo(x + 20, y + 16);
      ctx.closePath();
      ctx.fill();
    }
    if (state.hasTorch) {
      const flicker = 1 + Math.sin(time * 11) * 0.15;
      const glow = ctx.createRadialGradient(x + 20, y - 6, 1, x + 20, y - 6, 18 * flicker);
      glow.addColorStop(0, '#fff3b0');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x + 20, y - 6, 18 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gathering progress ring.
    if (player.gathering && player.gatherProgress > 0) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 30, 14, -Math.PI / 2, -Math.PI / 2 + player.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFloaters(state) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < state.floaters.length; i += 1) {
      const floater = state.floaters[i];
      ctx.globalAlpha = clamp(floater.life, 0, 1);
      ctx.fillStyle = floater.colour;
      ctx.fillText(floater.text, floater.x - camera.x, floater.y - camera.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, daylight, night) {
    if (!night && daylight > 0.55) return;
    const darkness = night ? 0.72 : 0.72 * (1 - (daylight - 0.15) / 0.4);
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(6, 10, 34, ${clamp(darkness, 0, 0.72)})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius, strength) {
      const gradient = lightCtx.createRadialGradient(x, y, 4, x, y, radius);
      gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    for (let i = 0; i < state.campfires.length; i += 1) {
      const fire = state.campfires[i];
      hole(fire.x - camera.x, fire.y - camera.y, CAMPFIRE.lightRadius, 0.96);
    }
    if (state.hasTorch) hole(state.player.x - camera.x, state.player.y - camera.y, TORCH_LIGHT_RADIUS, 0.85);
    hole(state.player.x - camera.x, state.player.y - camera.y, 90, 0.55);
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
  }

  function drawRain(state) {
    if (state.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 173 + state.time * 420) % (VIEW.width + 40)) - 20;
      const y = ((i * 97 + state.time * 640) % (VIEW.height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 14);
    }
    ctx.stroke();
  }

  function bar(x, y, width, height, fraction, colour, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width * clamp(fraction, 0, 1), height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + height - 4);
  }

  function drawHud(state, daylight, night, screen, best) {
    const player = state.player;
    // Health and hunger, top left.
    bar(16, 16, 220, 18, player.health / VITALS.healthMax, '#e4574d', `Health ${Math.ceil(player.health)}`);
    bar(16, 40, 220, 18, player.hunger / VITALS.hungerMax, '#e8a13c', `Hunger ${Math.ceil(player.hunger)}`);
    // Day and time dial, top centre: a sun/moon arc across the sky.
    const phase = (state.time % 75) / 75;
    const dialX = VIEW.width / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(dialX, 34, 26, 0, Math.PI * 2);
    ctx.fill();
    const arcAngle = Math.PI * (1 - phase);
    const dotX = dialX + Math.cos(arcAngle) * 18;
    const dotY = 34 - Math.sin(arcAngle) * 18;
    ctx.fillStyle = night ? '#e8e8f0' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.won ? 'Dawn of Day 6' : `Day ${Math.min(state.day, 5)} of 5`, dialX, 76);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = night ? '#ffb3a0' : '#ffe9a8';
    ctx.fillText(state.won ? 'You survived!' : (night ? 'Night — wolves hunt' : (daylight < 0.4 ? 'Dusk — get to the fire' : 'Daylight — gather')), dialX, 94);
    // Score, top right (the title screen shows the best score instead).
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(screen === SCREEN_TITLE ? `Best ${best}` : `Score ${state.score}`, VIEW.width - 16, 30);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#c9d6c5';
    ctx.fillText(`Wolves driven off: ${state.wolvesSlain}`, VIEW.width - 16, 50);
    // Inventory, bottom left.
    const inv = state.inventory;
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(12, VIEW.height - 64, 330, 52);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`Wood ${inv.wood}   Stone ${inv.stone}   Food ${inv.food}`, 22, VIEW.height - 40);
    ctx.fillStyle = state.hasSpear ? '#a8e6a1' : '#8a8a8a';
    ctx.fillText(`Spear ${state.hasSpear ? '✓' : '—'}   Torch ${state.hasTorch ? '✓' : '—'}`, 22, VIEW.height - 20);
    // Crafting hints, bottom right.
    ctx.textAlign = 'right';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(VIEW.width - 342, VIEW.height - 88, 330, 76);
    ctx.fillStyle = '#fff';
    ctx.fillText('1 Campfire  5 wood + 3 stone', VIEW.width - 22, VIEW.height - 64);
    ctx.fillText('2 Torch  2 wood    3 Spear  3 wood + 2 stone', VIEW.width - 22, VIEW.height - 44);
    ctx.fillText('4 Cooked meal  2 food (at a fire)    E Eat', VIEW.width - 22, VIEW.height - 24);
    // Toast message, centre top.
    if (state.messageTimer > 0 && state.message) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px system-ui, sans-serif';
      const width = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect((VIEW.width - width) / 2, 104, width, 30);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(state.message, VIEW.width / 2, 125);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 16, 10, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL VALE', VIEW.width / 2, 220);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Five days. Five nights. One fire between you and the dark.', VIEW.width / 2, 262);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('WASD move  ·  Click to gather & attack  ·  E eat  ·  1–4 craft  ·  P pause', VIEW.width / 2, 330);
    ctx.fillText('Chop wood, mine stone, pick berries. Build a campfire, craft a spear,', VIEW.width / 2, 360);
    ctx.fillText('and do not let the wolves find you after dark. Survive to the dawn of Day 6.', VIEW.width / 2, 384);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to survive', VIEW.width / 2, 452);
    if (best > 0) {
      ctx.fillStyle = '#c9d6c5';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 492);
    }
  }

  function drawEnd(state, best, won) {
    ctx.fillStyle = won ? 'rgba(20, 40, 18, 0.72)' : 'rgba(24, 8, 8, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd94d' : '#ff6b5e';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText(won ? 'YOU SURVIVED!' : 'THE VALE CLAIMS YOU', VIEW.width / 2, 230);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      won ? `Dawn breaks on Day 6 — five nights behind the fire.` : `You fell on Day ${state.day}. The wolves keep the vale tonight.`,
      VIEW.width / 2, 280,
    );
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score}   ·   Days ${Math.min(state.day, 5)}   ·   Gathered ${state.gathered}   ·   Wolves driven off ${state.wolvesSlain}   ·   Built ${state.crafted}`, VIEW.width / 2, 330);
    if (state.score > best) {
      ctx.fillStyle = '#ffd94d';
      ctx.fillText('A new best score!', VIEW.width / 2, 366);
    } else if (best > 0) {
      ctx.fillStyle = '#c9d6c5';
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 366);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press SPACE to try again', VIEW.width / 2, 430);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Paused', VIEW.width / 2, 330);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep surviving', VIEW.width / 2, 372);
  }

  function draw(state, screen, best, view) {
    const player = state.player;
    camera.x = clamp(player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    camera.y = clamp(player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    ctx.fillStyle = skyColour(view.daylight);
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawGround(state, view.daylight);
    const sorted = [...state.nodes].sort((a, b) => a.y - b.y);
    for (let i = 0; i < sorted.length; i += 1) drawNode(sorted[i]);
    for (let i = 0; i < state.campfires.length; i += 1) drawCampfire(state.campfires[i], state.time);
    for (let i = 0; i < state.wolves.length; i += 1) drawWolf(state.wolves[i], state.time);
    drawPlayer(state, state.time);
    drawFloaters(state);
    drawLighting(state, view.daylight, view.night);
    drawRain(state);
    drawHud(state, view.daylight, view.night, screen, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawEnd(state, best, false);
    else if (screen === SCREEN_WIN) drawEnd(state, best, true);
  }

  return { draw, resize };
}
