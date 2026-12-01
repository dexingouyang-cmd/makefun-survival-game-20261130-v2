// Emberfall Vale — keyboard, mouse and touch input. The state is plain data:
// which keys are held, and the latest click as an edge the loop consumes.
import { VIEW_W, VIEW_H } from "./config.js";

export function createInput() {
  return {
    keys: new Set(),
    click: null,
    clickEdge: false,
    eatEdge: false,
    craftEdge: null,
    startEdge: false,
    pauseEdge: false,
  };
}

export function attachInput(input, canvas, toWorld) {
  const MOVE = {
    KeyW: "w",
    ArrowUp: "w",
    KeyA: "a",
    ArrowLeft: "a",
    KeyS: "s",
    ArrowDown: "s",
    KeyD: "d",
    ArrowRight: "d",
  };
  window.addEventListener("keydown", (e) => {
    const m = MOVE[e.code];
    if (m) {
      input.keys.add(m);
      e.preventDefault();
      return;
    }
    if (e.code === "KeyE") input.eatEdge = true;
    else if (e.code === "Digit1") input.craftEdge = "1";
    else if (e.code === "Digit2") input.craftEdge = "2";
    else if (e.code === "Digit3") input.craftEdge = "3";
    else if (e.code === "Digit4") input.craftEdge = "4";
    else if (e.code === "Space") {
      input.startEdge = true;
      e.preventDefault();
    } else if (e.code === "KeyP") input.pauseEdge = true;
  });
  window.addEventListener("keyup", (e) => {
    const m = MOVE[e.code];
    if (m) input.keys.delete(m);
  });
  function point(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    input.click = toWorld(x, y);
    input.clickEdge = true;
  }
  canvas.addEventListener("mousedown", point);
  canvas.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      const t = e.touches[0];
      if (t) point(t);
    },
    { passive: false },
  );
}
