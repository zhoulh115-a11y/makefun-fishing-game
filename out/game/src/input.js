// Keyboard and mouse, reduced to what the game asks each frame: is the main
// button (Space or the mouse) held, what did it just do (press / release), and
// which one-shot keys landed since the last step. The canvas owns the mouse;
// the document owns the keys, and Space never scrolls the page.

export const KEY_SHOP = 'shop';
export const KEY_CONFIRM = 'confirm';
export const KEY_DIGIT_1 = 'digit1';
export const KEY_DIGIT_2 = 'digit2';
export const KEY_DIGIT_3 = 'digit3';
export const KEY_DIGIT_4 = 'digit4';

const KEYMAP = {
  KeyB: KEY_SHOP,
  Enter: KEY_CONFIRM,
  Digit1: KEY_DIGIT_1,
  Digit2: KEY_DIGIT_2,
  Digit3: KEY_DIGIT_3,
  Digit4: KEY_DIGIT_4,
};

export function createInput(canvas) {
  let held = false;
  let pressedEdge = false;
  let releasedEdge = false;
  let clicks = [];
  const keys = new Set();

  function press() {
    if (!held) pressedEdge = true;
    held = true;
  }
  function release() {
    if (held) releasedEdge = true;
    held = false;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) press();
    } else if (KEYMAP[event.code] && !event.repeat) {
      keys.add(KEYMAP[event.code]);
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      release();
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    press();
    // offsetX is in displayed pixels; the game thinks in canvas pixels.
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    clicks.push({ x: event.offsetX * scaleX, y: event.offsetY * scaleY });
  });
  window.addEventListener('pointerup', () => release());
  canvas.addEventListener('pointerleave', () => {});

  return {
    held: () => held,
    /** True once per press; reading it consumes the edge. */
    takePressed() {
      const was = pressedEdge;
      pressedEdge = false;
      return was;
    },
    /** True once per release; reading it consumes the edge. */
    takeReleased() {
      const was = releasedEdge;
      releasedEdge = false;
      return was;
    },
    /** Drain the one-shot keys pressed since the last call. */
    takeKeys() {
      const out = new Set(keys);
      keys.clear();
      return out;
    },
    /** Drain canvas clicks (in canvas pixel coordinates) since the last call. */
    takeClicks() {
      const out = clicks;
      clicks = [];
      return out;
    },
  };
}
