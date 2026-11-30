// EMBERFALL VALE — input: keyboard (WASD/arrows, E, C, 1-5, Space) and mouse.
// Clicks are translated to world coordinates by the main loop.
export function createInput() {
  const input = {
    left: false, right: false, up: false, down: false,
    dodge: false, interact: false, craftToggle: false,
    clickX: 0, clickY: 0, clickWorldX: 0, clickWorldY: 0, clicked: false,
    mouseX: 0, mouseY: 0, hotbar: 0, anyKey: false,
  };
  const keys = {};
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys[e.code] = true;
    input.anyKey = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = true;
    if (e.code === 'Space') { input.dodge = true; e.preventDefault(); }
    if (e.code === 'KeyE') input.interact = true;
    if (e.code === 'KeyC') input.craftToggle = true;
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 5) input.hotbar = n;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = false;
    if (e.code === 'Space') input.dodge = false;
  });
  window.addEventListener('mousedown', (e) => {
    input.mouseX = e.clientX; input.mouseY = e.clientY;
    input.clickX = e.clientX; input.clickY = e.clientY;
    input.clicked = true;
  });
  window.addEventListener('mousemove', (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = input.dodge = false;
  });
  return input;
}
