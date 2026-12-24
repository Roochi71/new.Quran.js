import * as THREE from 'three';

// ==========================================
// FREE CAMERA + SAVE COORDINATES (temporary)
// works only on scroll 3
// ==========================================

const FREE_VIEW_INDEX = 3;

const MIN_DISTANCE = 0.01;

const WHEEL_ZOOM_SPEED = 0.0012;

const PINCH_ZOOM_SPEED = 0.01;

const state = {
  visible: false,
  free: true,
  raf: 0,
  originalButtons: null,
  saved: {
    left: null,
    right: null
  }
};

// ==========================================
// STYLES
// ==========================================

const style = document.createElement('style');

style.textContent = `
  #cf-panel {
    position: fixed;
    left: 35px;
    bottom: 40px;
    width: 360px;
    z-index: 9999;
    padding: 14px 16px;
    color: #f5f2e9;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-family: Arial, sans-serif;
    font-size: 12px;
    direction: ltr;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(12px);
    transition:
      opacity 0.4s ease,
      transform 0.4s ease,
      visibility 0.4s ease;
  }

  #cf-panel.visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }

  .cf-title {
    margin-bottom: 10px;
    color: #d4b777;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.4px;
  }

  .cf-row {
    display: flex;
    gap: 10px;
    margin-bottom: 6px;
    font-family: Menlo, Consolas, monospace;
  }

  .cf-label {
    width: 52px;
    flex-shrink: 0;
    color: #d4b777;
  }

  .cf-value {
    white-space: nowrap;
  }

  .cf-section {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid rgba(194, 165, 105, 0.3);
  }

  .cf-saved-title {
    margin-bottom: 4px;
    color: #d4b777;
    font-weight: 600;
  }

  .cf-saved-value {
    margin-bottom: 8px;
    font-family: Menlo, Consolas, monospace;
    font-size: 11px;
    line-height: 1.5;
    color: rgba(255,255,255,0.8);
    white-space: pre;
  }

  .cf-buttons {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  .cf-button {
    flex: 1;
    height: 36px;
    color: #f5f2e9;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 8px;
    font-size: 13px;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease;
  }

  .cf-button:hover {
    background: rgba(212, 183, 119, 0.2);
  }

  .cf-button.on {
    color: #18301f;
    background: #d4b777;
  }

  .cf-hint {
    margin-top: 10px;
    color: rgba(255,255,255,0.55);
    font-size: 11px;
    line-height: 1.6;
  }
`;

document.head.appendChild(style);

// ==========================================
// PANEL
// ==========================================

const panel = document.createElement('div');

panel.id = 'cf-panel';

panel.innerHTML = `
  <div class="cf-title">Camera Coordinates</div>

  <div class="cf-row">
    <span class="cf-label">pos</span>
    <span class="cf-value" id="cf-pos">-</span>
  </div>

  <div class="cf-row">
    <span class="cf-label">target</span>
    <span class="cf-value" id="cf-target">-</span>
  </div>

  <div class="cf-buttons">
    <button class="cf-button" id="cf-save-left" type="button">Save LEFT</button>
    <button class="cf-button" id="cf-save-right" type="button">Save RIGHT</button>
  </div>

  <div class="cf-section">
    <div class="cf-saved-title">LEFT</div>
    <div class="cf-saved-value" id="cf-left">not saved</div>

    <div class="cf-saved-title">RIGHT</div>
    <div class="cf-saved-value" id="cf-right">not saved</div>
  </div>

  <div class="cf-buttons">
    <button class="cf-button" id="cf-copy" type="button">Copy</button>
    <button class="cf-button on" id="cf-free" type="button">Free: ON</button>
  </div>

  <div class="cf-hint">
    Left drag: move &middot; Wheel: zoom &middot;
    Right drag (or Ctrl + drag): rotate<br>
    To leave this view: turn Free OFF or press 1 / 2 / 3
  </div>
`;

document.body.appendChild(panel);

const posEl = document.getElementById('cf-pos');

const targetEl = document.getElementById('cf-target');

const leftEl = document.getElementById('cf-left');

const rightEl = document.getElementById('cf-right');

const saveLeftButton =
  document.getElementById('cf-save-left');

const saveRightButton =
  document.getElementById('cf-save-right');

const copyButton = document.getElementById('cf-copy');

const freeButton = document.getElementById('cf-free');

// stop the panel from touching the 3D scene

[
  'wheel',
  'pointerdown',
  'pointerup',
  'pointermove'
].forEach(name => {
  panel.addEventListener(
    name,
    e => e.stopPropagation(),
    { passive: true }
  );
});

// ==========================================
// HELPERS
// ==========================================

function getView() {
  return window.quranView || null;
}

function format(v) {
  return (
    `[${v.x.toFixed(6)}, ` +
    `${v.y.toFixed(6)}, ` +
    `${v.z.toFixed(6)}]`
  );
}

function snapshot() {
  const view = getView();

  if (!view) return null;

  return {
    pos: format(view.camera.position),
    target: format(view.controls.target)
  };
}

function snapshotText(s) {
  return `pos: ${s.pos},\ntarget: ${s.target}`;
}

// ==========================================
// FREE MODE
// - left drag moves the camera
// - right drag rotates
// - the book ignores clicks while free
// ==========================================

function setBookInteractive(interactive) {
  const view = getView();

  if (!view) return;

  const group =
    view.scene.getObjectByName(
      'Interactive_Quran'
    );

  if (!group) return;

  // the camera still draws layer 1,
  // but the book's click detection only sees layer 0

  view.camera.layers.enable(1);

  group.traverse(obj => {
    if (obj.isMesh) {
      obj.layers.set(interactive ? 0 : 1);
    }
  });
}

function applyFree() {
  const view = getView();

  if (!view) return;

  const on = state.visible && state.free;

  if (on) {
    if (!state.originalButtons) {
      state.originalButtons = {
        ...view.controls.mouseButtons
      };
    }

    view.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE
    };

    view.controls.enablePan = true;

    view.controls.enableRotate = true;

    view.controls.screenSpacePanning = true;

    setBookInteractive(false);

  } else {
    if (state.originalButtons) {
      view.controls.mouseButtons =
        state.originalButtons;

      state.originalButtons = null;
    }

    setBookInteractive(true);
  }
}

function updateFreeButton() {
  freeButton.textContent =
    state.free ? 'Free: ON' : 'Free: OFF';

  freeButton.classList.toggle(
    'on',
    state.free
  );
}

freeButton.addEventListener('click', () => {
  state.free = !state.free;

  updateFreeButton();

  applyFree();

  freeButton.blur();
});

// ==========================================
// SAVE LEFT / RIGHT
// ==========================================

function renderSaved() {
  leftEl.textContent = state.saved.left
    ? snapshotText(state.saved.left)
    : 'not saved';

  rightEl.textContent = state.saved.right
    ? snapshotText(state.saved.right)
    : 'not saved';
}

function flash(button, text, original) {
  button.textContent = text;

  clearTimeout(button._timer);

  button._timer = setTimeout(() => {
    button.textContent = original;
  }, 1200);
}

saveLeftButton.addEventListener('click', () => {
  const s = snapshot();

  if (!s) return;

  state.saved.left = s;

  renderSaved();

  console.log(
    'LEFT camera:\n' + snapshotText(s)
  );

  flash(saveLeftButton, 'Saved!', 'Save LEFT');

  saveLeftButton.blur();
});

saveRightButton.addEventListener('click', () => {
  const s = snapshot();

  if (!s) return;

  state.saved.right = s;

  renderSaved();

  console.log(
    'RIGHT camera:\n' + snapshotText(s)
  );

  flash(saveRightButton, 'Saved!', 'Save RIGHT');

  saveRightButton.blur();
});

// ==========================================
// COPY
// ==========================================

function fallbackCopy(text) {
  const area =
    document.createElement('textarea');

  area.value = text;

  area.style.position = 'fixed';

  area.style.opacity = '0';

  document.body.appendChild(area);

  area.select();

  try {
    document.execCommand('copy');
  } catch {}

  area.remove();
}

function buildCopyText() {
  const parts = [];

  if (state.saved.left) {
    parts.push(
      'LEFT\n' + snapshotText(state.saved.left)
    );
  }

  if (state.saved.right) {
    parts.push(
      'RIGHT\n' + snapshotText(state.saved.right)
    );
  }

  if (!parts.length) {
    const s = snapshot();

    if (s) {
      parts.push(
        'CURRENT\n' + snapshotText(s)
      );
    }
  }

  return parts.join('\n\n');
}

copyButton.addEventListener('click', async () => {
  const text = buildCopyText();

  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);

  } catch {
    fallbackCopy(text);
  }

  console.log(
    'Camera coordinates:\n' + text
  );

  flash(copyButton, 'Copied!', 'Copy');

  copyButton.blur();
});

// ==========================================
// WHEEL ZOOM TOWARD THE TARGET
// ==========================================

window.addEventListener(
  'wheel',

  e => {
    if (!state.visible || !state.free) return;

    if (e.target?.id !== 'app') return;

    const view = getView();

    if (!view) return;

    // stops the scroll from changing the view

    e.preventDefault();

    e.stopImmediatePropagation();

    const speed = e.ctrlKey
      ? PINCH_ZOOM_SPEED
      : WHEEL_ZOOM_SPEED;

    const factor = Math.exp(e.deltaY * speed);

    const offset = view.camera.position
      .clone()
      .sub(view.controls.target);

    const distance = Math.max(
      MIN_DISTANCE,
      offset.length() * factor
    );

    offset.setLength(distance);

    view.camera.position
      .copy(view.controls.target)
      .add(offset);

    view.controls.update();
  },

  {
    capture: true,
    passive: false
  }
);

// ==========================================
// LIVE COORDINATES
// ==========================================

function tick() {
  if (!state.visible) {
    state.raf = 0;

    return;
  }

  const s = snapshot();

  if (s) {
    posEl.textContent = s.pos;

    targetEl.textContent = s.target;
  }

  state.raf = requestAnimationFrame(tick);
}

// ==========================================
// SHOW ONLY ON SCROLL 3
// ==========================================

function setVisible(visible) {
  if (visible === state.visible) return;

  state.visible = visible;

  panel.classList.toggle('visible', visible);

  if (visible && !state.raf) {
    state.raf = requestAnimationFrame(tick);
  }

  applyFree();
}

window.addEventListener(
  'quranViewChanged',

  e => {
    setVisible(
      e.detail?.index === FREE_VIEW_INDEX
    );
  }
);