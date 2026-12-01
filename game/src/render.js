// Emberfall Vale — all canvas drawing: terrain, nodes, player, wolves,
// campfire and torch light, rain, the HUD, and the title / win / over screens.
import {
  VIEW_W,
  VIEW_H,
  WORLD_W,
  WORLD_H,
  CAMPFIRE_RADIUS,
  CAMPFIRE_LIGHT,
  TORCH_LIGHT,
  PLAYER_LIGHT,
  TOTAL_DAYS,
  COSTS,
} from "./config.js";
import {
  SCREEN_TITLE,
  SCREEN_WIN,
  SCREEN_OVER,
  phaseProgress,
  canCraft,
} from "./world.js";

export function cameraFor(world) {
  const p = world.player;
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2)),
  };
}

// A deterministic hash of a grid cell, so grass patches never move.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 1000) / 1000;
}

function inView(cam, x, y, margin) {
  return x > cam.x - margin && x < cam.x + VIEW_W + margin && y > cam.y - margin && y < cam.y + VIEW_H + margin;
}

function drawGround(ctx, world, cam) {
  ctx.fillStyle = "#79b657";
  ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
  const cell = 90;
  const x0 = Math.floor(cam.x / cell);
  const y0 = Math.floor(cam.y / cell);
  const x1 = Math.ceil((cam.x + VIEW_W) / cell);
  const y1 = Math.ceil((cam.y + VIEW_H) / cell);
  for (let gx = x0; gx <= x1; gx += 1) {
    for (let gy = y0; gy <= y1; gy += 1) {
      const h = hash(gx, gy);
      if (h < 0.45) continue;
      ctx.fillStyle = h < 0.72 ? "#6cab4e" : "#86c063";
      ctx.beginPath();
      ctx.ellipse(gx * cell + 45, gy * cell + 45, 52, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The clearing at the middle of the vale, where the player starts.
  ctx.fillStyle = "#8cc46a";
  ctx.beginPath();
  ctx.ellipse(WORLD_W / 2, WORLD_H / 2, 150, 105, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const f of world.flowers) {
    if (!inView(cam, f.x, f.y, 10)) continue;
    const sx = f.x;
    const sy = f.y;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, f.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff8d6";
    ctx.beginPath();
    ctx.arc(sx, sy, f.size * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, world, cam) {
  const sway = Math.sin(world.time * 0.8);
  for (const n of world.nodes) {
    if (!inView(cam, n.x, n.y, 60)) continue;
    const sx = n.x;
    const sy = n.y;
    const frac = n.amount / n.max;
    if (n.kind === "tree") {
      if (n.amount <= 0) {
        ctx.fillStyle = "#7a5230";
        ctx.fillRect(sx - 7, sy - 8, 14, 10);
        continue;
      }
      const lean = sway * 2 + Math.sin(n.wobble) * 2;
      const s = 0.6 + 0.4 * frac;
      ctx.fillStyle = "#7a5230";
      ctx.fillRect(sx - 5, sy - 6, 10, 22);
      ctx.fillStyle = "#2f7d32";
      ctx.beginPath();
      ctx.arc(sx + lean, sy - 26 * s, 24 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#388e3c";
      ctx.beginPath();
      ctx.arc(sx - 12 * s + lean, sy - 12 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx + 12 * s + lean, sy - 12 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === "rock") {
      const s = 0.55 + 0.45 * frac;
      ctx.fillStyle = "#8d99a6";
      ctx.beginPath();
      ctx.ellipse(sx, sy, 24 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#aab6c2";
      ctx.beginPath();
      ctx.ellipse(sx - 5, sy - 5, 12 * s, 8 * s, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bush: berries stay while there is food left to pick.
      ctx.fillStyle = "#2e6b34";
      ctx.beginPath();
      ctx.arc(sx - 10, sy, 13, 0, Math.PI * 2);
      ctx.arc(sx + 10, sy, 13, 0, Math.PI * 2);
      ctx.arc(sx, sy - 9, 14, 0, Math.PI * 2);
      ctx.fill();
      if (n.amount > 0) {
        ctx.fillStyle = "#e5484d";
        for (let i = 0; i < n.amount; i += 1) {
          const bx = sx - 10 + i * 9;
          const by = sy - 6 + (i % 2) * 8;
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawFires(ctx, world, cam) {
  for (const f of world.fires) {
    if (!inView(cam, f.x, f.y, 80)) continue;
    const sx = f.x;
    const sy = f.y;
    ctx.fillStyle = "#8d99a6";
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 14, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#7a5230";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 6);
    ctx.lineTo(sx + 12, sy - 2);
    ctx.moveTo(sx - 12, sy - 2);
    ctx.lineTo(sx + 12, sy + 6);
    ctx.stroke();
    const flick = Math.sin(world.time * 13 + f.x) * 3 + Math.sin(world.time * 29 + f.y) * 2;
    ctx.fillStyle = "#ff7b00";
    ctx.beginPath();
    ctx.moveTo(sx - 11, sy + 4);
    ctx.quadraticCurveTo(sx, sy - 30 - flick, sx + 11, sy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy + 4);
    ctx.quadraticCurveTo(sx, sy - 18 - flick, sx + 6, sy + 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWolves(ctx, world, cam) {
  for (const w of world.wolves) {
    if (!inView(cam, w.x, w.y, 60)) continue;
    const sx = w.x;
    const sy = w.y;
    const dx = world.player.x - w.x;
    const dy = world.player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const fx = dx / d;
    const fy = dy / d;
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a3f4a";
    ctx.beginPath();
    ctx.ellipse(sx, sy, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + fx * 20, sy + fy * 20 - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx + fx * 20 - 7, sy - 12);
    ctx.lineTo(sx + fx * 20 - 3, sy - 20);
    ctx.lineTo(sx + fx * 20 + 1, sy - 12);
    ctx.moveTo(sx + fx * 20 + 3, sy - 12);
    ctx.lineTo(sx + fx * 20 + 7, sy - 20);
    ctx.lineTo(sx + fx * 20 + 11, sy - 12);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = "#3a3f4a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - fx * 22, sy - 2);
    ctx.lineTo(sx - fx * 32, sy - 8);
    ctx.stroke();
  }
}

function drawWolfEyes(ctx, world, cam) {
  for (const w of world.wolves) {
    if (!inView(cam, w.x, w.y, 60)) continue;
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    const dx = world.player.x - w.x;
    const dy = world.player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const fx = dx / d;
    const fy = dy / d;
    const px = -fy;
    const py = fx;
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath();
    ctx.arc(sx + fx * 20 + px * 5, sy + fy * 20 - 5 + py * 5, 2.4, 0, Math.PI * 2);
    ctx.arc(sx + fx * 20 - px * 5, sy + fy * 20 - 5 - py * 5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, cam) {
  const p = world.player;
  const sx = p.x;
  const sy = p.y;
  const bob = p.moving ? Math.sin(world.time * 12) * 2 : 0;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(sx, sy + 15, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (world.inv.spear) {
    ctx.strokeStyle = "#8d6e3f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + p.face * 6, sy + 14);
    ctx.lineTo(sx + p.face * 26, sy - 26);
    ctx.stroke();
    ctx.fillStyle = "#cfd8dc";
    ctx.beginPath();
    ctx.moveTo(sx + p.face * 26, sy - 26);
    ctx.lineTo(sx + p.face * 30, sy - 18);
    ctx.lineTo(sx + p.face * 22, sy - 20);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#e8b04b";
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b97f2e";
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 14, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#f2c89b";
  ctx.beginPath();
  ctx.arc(sx + p.face * 3, sy - 16 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6d4c2f";
  ctx.beginPath();
  ctx.arc(sx + p.face * 3, sy - 19 + bob, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  if (world.inv.torch) {
    const flick = Math.sin(world.time * 11 + 2) * 1.5;
    ctx.fillStyle = "#ff7b00";
    ctx.beginPath();
    ctx.arc(sx - p.face * 16, sy - 4 + bob + flick * 0.4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath();
    ctx.arc(sx - p.face * 16, sy - 5 + bob + flick * 0.4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloaters(ctx, world, cam) {
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

let darkCanvas = null;

function drawDarkness(ctx, world, cam) {
  if (!darkCanvas) {
    darkCanvas = document.createElement("canvas");
    darkCanvas.width = VIEW_W;
    darkCanvas.height = VIEW_H;
  }
  const d = darkCanvas.getContext("2d");
  d.clearRect(0, 0, VIEW_W, VIEW_H);
  d.globalCompositeOperation = "source-over";
  d.fillStyle = "rgba(5, 12, 30, 0.8)";
  d.fillRect(0, 0, VIEW_W, VIEW_H);
  d.globalCompositeOperation = "destination-out";
  const holes = [
    { x: world.player.x, y: world.player.y, r: world.inv.torch ? TORCH_LIGHT : PLAYER_LIGHT },
  ];
  for (const f of world.fires) holes.push({ x: f.x, y: f.y, r: CAMPFIRE_LIGHT });
  for (const h of holes) {
    const sx = h.x - cam.x;
    const sy = h.y - cam.y;
    const g = d.createRadialGradient(sx, sy, 10, sx, sy, h.r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.7, "rgba(0,0,0,0.85)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    d.fillStyle = g;
    d.beginPath();
    d.arc(sx, sy, h.r, 0, Math.PI * 2);
    d.fill();
  }
  ctx.drawImage(darkCanvas, 0, 0);
}

function drawRain(ctx, world) {
  ctx.strokeStyle = "rgba(180, 200, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 97.3 + world.time * 700) % (VIEW_W + 60)) - 30;
    const y = ((i * 173.1 + world.time * 1200) % (VIEW_H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = "#22301f";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * frac), h);
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 6, y + h - 4);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
}

function drawHud(ctx, world) {
  const p = world.player;
  bar(ctx, 16, 16, 190, 16, p.hp / 100, "#e5484d", `Health ${Math.round(p.hp)}`);
  bar(ctx, 16, 38, 190, 16, p.hunger / 100, "#f5a623", `Hunger ${Math.round(p.hunger)}`);

  // Score, wolves driven off, and the day dial, top right.
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillText(`Score ${world.score}`, VIEW_W - 16, 28);
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(`Wolves driven off: ${world.wolvesDriven}`, VIEW_W - 16, 48);
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText(`Day ${Math.min(world.day, TOTAL_DAYS)} of ${TOTAL_DAYS} — ${world.phase}`, VIEW_W - 16, 68);
  const cx = VIEW_W - 110;
  const cy = 118;
  const r = 52;
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r - 6, cy);
  ctx.lineTo(cx + r + 6, cy);
  ctx.stroke();
  const prog = phaseProgress(world);
  const ang = Math.PI * (1 - prog);
  const mx = cx + Math.cos(ang) * r;
  const my = cy - Math.sin(ang) * r;
  if (world.phase === "day") {
    ctx.fillStyle = "#ffd23e";
    ctx.beginPath();
    ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd23e";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * 12, my + Math.sin(a) * 12);
      ctx.lineTo(mx + Math.cos(a) * 16, my + Math.sin(a) * 16);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#e8ecf5";
    ctx.beginPath();
    ctx.arc(mx, my, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b9c2d4";
    ctx.beginPath();
    ctx.arc(mx - 2, my - 2, 2, 0, Math.PI * 2);
    ctx.arc(mx + 3, my + 2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.raining) {
    ctx.fillStyle = "#9db8e8";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText("Rain", VIEW_W - 16, 140);
  }

  // Inventory, bottom left.
  panel(ctx, 16, VIEW_H - 86, 236, 70);
  ctx.fillStyle = "#ffffff";
  ctx.font = "14px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    `Wood ${world.inv.wood}   Stone ${world.inv.stone}   Food ${world.inv.food}   Meals ${world.inv.meals}`,
    28,
    VIEW_H - 60,
  );
  ctx.fillText(
    `Spear ${world.inv.spear ? "✓" : "—"}    Torch ${world.inv.torch ? "✓" : "—"}`,
    28,
    VIEW_H - 36,
  );

  // Craft menu, bottom right.
  panel(ctx, VIEW_W - 272, VIEW_H - 122, 256, 106);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("Craft", VIEW_W - 260, VIEW_H - 100);
  const rows = [
    ["1", "campfire", `Campfire · ${COSTS.campfire.wood} wood ${COSTS.campfire.stone} stone`],
    ["2", "torch", `Torch · ${COSTS.torch.wood} wood`],
    ["3", "spear", `Spear · ${COSTS.spear.wood} wood ${COSTS.spear.stone} stone`],
    ["4", "meal", `Meal · ${COSTS.meal.food} food, by a fire`],
  ];
  ctx.font = "13px system-ui, sans-serif";
  rows.forEach(([key, item, text], i) => {
    ctx.globalAlpha = canCraft(world, item).ok ? 1 : 0.45;
    ctx.fillText(`[${key}] ${text}`, VIEW_W - 260, VIEW_H - 80 + i * 18);
  });
  ctx.globalAlpha = 1;

  // Message banner.
  if (world.banner) {
    ctx.font = "15px system-ui, sans-serif";
    const w = ctx.measureText(world.banner.text).width + 28;
    panel(ctx, (VIEW_W - w) / 2, 66, w, 30);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(world.banner.text, VIEW_W / 2, 86);
    ctx.textAlign = "left";
  }

  // Objective, bottom centre.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Survive to the dawn of Day 6", VIEW_W / 2, VIEW_H - 10);
  ctx.textAlign = "left";
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(3, 12, 8, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.66);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "bold 48px Georgia, serif";
  ctx.fillText("EMBERFALL VALE", VIEW_W / 2, 168);
  ctx.fillStyle = "#ffffff";
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText("Gather. Craft. Survive five nights in the vale.", VIEW_W / 2, 204);
  ctx.font = "15px system-ui, sans-serif";
  const lines = [
    "WASD / arrows — move",
    "Click — gather a tree, rock or bush · attack a wolf with a spear",
    "E — eat (gathers when you stand by a node)",
    "1–4 — craft campfire, torch, spear, cooked meal",
    "P — pause",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 268 + i * 26));
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Press SPACE or click to survive", VIEW_W / 2, 440);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function statLines(ctx, world, y0) {
  ctx.font = "16px system-ui, sans-serif";
  const lines = [
    `Score ${world.score}`,
    `Days survived: ${Math.min(world.day, TOTAL_DAYS)}`,
    `Gathered: ${world.gathered}`,
    `Wolves driven off: ${world.wolvesDriven}`,
    `Campfires built: ${world.built}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y0 + i * 28));
}

function drawWin(ctx, world) {
  overlay(ctx, 0.72);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("YOU SURVIVED!", VIEW_W / 2, 170);
  ctx.fillStyle = "#ffffff";
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText("Dawn of Day 6 — the vale is yours.", VIEW_W / 2, 210);
  statLines(ctx, world, 268);
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.fillText("Press SPACE to play again", VIEW_W / 2, 448);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function drawOver(ctx, world) {
  overlay(ctx, 0.72);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff8a80";
  ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("THE VALE CLAIMS YOU", VIEW_W / 2, 170);
  ctx.fillStyle = "#ffffff";
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText(`You fell on Day ${world.day}.`, VIEW_W / 2, 210);
  statLines(ctx, world, 268);
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.fillText("Press SPACE to try again", VIEW_W / 2, 448);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

function drawPaused(ctx) {
  overlay(ctx, 0.5);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText("Paused — press P to continue", VIEW_W / 2, VIEW_H / 2);
  ctx.textAlign = "left";
}

export function render(ctx, world) {
  const cam = cameraFor(world);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, world, cam);
  drawNodes(ctx, world, cam);
  drawFires(ctx, world, cam);
  drawWolves(ctx, world, cam);
  drawPlayer(ctx, world, cam);
  drawFloaters(ctx, world, cam);
  ctx.restore();
  if (world.phase === "night") {
    drawDarkness(ctx, world, cam);
    drawWolfEyes(ctx, world, cam);
  }
  if (world.raining) drawRain(ctx, world);
  if (world.screen !== SCREEN_TITLE) drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_WIN) drawWin(ctx, world);
  else if (world.screen === SCREEN_OVER) drawOver(ctx, world);
  else if (world.paused) drawPaused(ctx);
}
