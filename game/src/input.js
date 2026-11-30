// Keyboard and mouse: WASD/arrows to move, mouse click (or Space) to gather
// and attack, E to eat, 1-4 to craft, P or Escape to pause, Enter to start.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let actions = 0;

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    if (!event.repeat) pressed.add(key);
    keys.add(key);
    if (key === 'Enter' || key === ' ') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'Escape') actions |= ACTION_PAUSE;
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  canvas.addEventListener('mousedown', (event) => {
    mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  window.addEventListener('mouseup', () => { mouseDown = false; });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const length = Math.hypot(x, y);
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  /** Actions since the last call, as one-shot flags; held keys stay readable. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    const craft = pressed.has('1') ? 'campfire' : pressed.has('2') ? 'torch' : pressed.has('3') ? 'spear' : pressed.has('4') ? 'meal' : null;
    const eat = pressed.has('e');
    pressed.clear();
    return { confirm: Boolean(taken & ACTION_CONFIRM), pause: Boolean(taken & ACTION_PAUSE), craft, eat };
  }

  function gatherHeld() {
    return mouseDown || keys.has(' ');
  }

  return { direction, takeActions, gatherHeld, mouse: () => ({ x: mouseX, y: mouseY, down: mouseDown }) };
}
