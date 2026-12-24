import * as THREE from 'three';

export const QURAN_MESH_NAME =
  'Tube001__Mas-hafMaterial__107_0';

const TOTAL_PAGES = 604;
const MAX_SPREAD = TOTAL_PAGES / 2 - 1;
const SEGMENTS = 64;
const MIN_STACK = 0.012;

// Smaller textures on phones / tablets to avoid GPU memory crashes
const IS_MOBILE =
  (typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches) ||
  /Android|iPhone|iPad|iPod/i.test(
    typeof navigator !== 'undefined'
      ? navigator.userAgent
      : ''
  );

const LOW_MEMORY = IS_MOBILE && (navigator.deviceMemory || 8) <= 4;
const TEX_W = LOW_MEMORY ? 1440 : IS_MOBILE ? 1728 :
  ((globalThis.navigator?.deviceMemory || 8) <= 4 ? 2048 : 3072);

const PAPER_COLOR = '#fff8e9';
const TEXT_COLOR = '#000000';
const BORDER_COLOR = '#173d2c';
const GOLD_COLOR = '#b89b56';

export const SETTINGS = {
  scale: 1,
  openAngle: 18,
  thickness: 0.14,
  turnDuration: 0.68,
  earlyPageThickness: 0.55,
  earlyPageLimit: 100,
  position: [
    0.0004981825556790087,
    0.9182413537333965,
    0.05892025659440097
  ],
  quaternion: [
    -0.008627170886674508,
    -0.9999208223528601,
    0.005763041851277615,
    -0.0071209757963818275
  ],
  finalScale: 1.06
};

const FONT = '"Amiri Quran", "Traditional Arabic", serif';

// Text used to force the browser to download the ARABIC subset
// of the font (Google Fonts splits fonts by unicode-range).
const FONT_TEST_TEXT =
  'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ﴿١٢٣٤٥٦٧٨٩٠﴾ سُورَةُ';

const PAGE_API = n =>
  `https://api.quran.com/api/v4/verses/by_page/${n}?words=true&word_fields=text_uthmani,line_number&per_page=50&mushaf=2`;

const CHAPTERS_API =
  'https://api.quran.com/api/v4/chapters?language=ar';

const FALLBACK_API = n =>
  `https://api.alquran.cloud/v1/page/${n}/quran-uthmani`;

const pageCache = new Map();
const fallbackCache = new Map();

let chaptersPromise = null;
let fontPromise = null;

// ==========================================
// HIGHLIGHTER STATE
// ==========================================

let HIGHLIGHT = {
  key: null,
  color: 'green',
  page: null
};

const HIGHLIGHT_FILL = {
  green: 'rgba(34, 139, 84, 0.34)',
  black: 'rgba(0, 0, 0, 0.18)'
};

const arabicNumber = n =>
  String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

const NAME_RE = /mas-?haf|mush?af|mashaf|quran|koran/i;
const STAND_RE = /stand|rehal|rahl|rahle|holder|desk/i;

function isTypingTarget(e) {
  const tag = e.target?.tagName?.toLowerCase();

  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    tag === 'button' ||
    Boolean(e.target?.isContentEditable)
  );
}

// ==========================================
// FIND QURAN MESH
// ==========================================

export function findQuranMesh(root) {
  root.updateMatrixWorld(true);

  let book = null;

  root.traverse(obj => {
    if (
      obj.isMesh &&
      obj.name === QURAN_MESH_NAME
    ) {
      book = obj;
    }
  });

  if (book) {
    book.updateWorldMatrix(true, true);
    return [book];
  }

  const found = [];

  root.traverse(obj => {
    if (!obj.isMesh) return;

    const mats = Array.isArray(obj.material)
      ? obj.material
      : [obj.material];

    const text =
      obj.name + ' ' +
      mats.map(m => m?.name || '').join(' ');

    if (
      NAME_RE.test(text) &&
      !STAND_RE.test(text)
    ) {
      found.push(obj);
    }
  });

  const volume = mesh => {
    const s = new THREE.Box3()
      .setFromObject(mesh)
      .getSize(new THREE.Vector3());

    return s.x * s.y * s.z;
  };

  found.sort((a, b) => volume(b) - volume(a));

  return found;
}

// ==========================================
// FONT LOADING (Arabic subset)
// ==========================================

function loadFont() {
  if (!fontPromise) {
    fontPromise = document.fonts
      ? document.fonts
          .load('50px "Amiri Quran"', FONT_TEST_TEXT)
          .catch(() => {})
      : Promise.resolve();
  }

  return fontPromise;
}

// ==========================================
// QURAN DATA
// ==========================================

// Time out both headers and the body so a stalled page can fall back or retry.
async function readPageJSON(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url,{signal:controller.signal});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timeout); }
}

function fetchChapters() {
  if (!chaptersPromise) {
    chaptersPromise = readPageJSON(CHAPTERS_API)
      .then(j => {
        const names = new Map();

        for (const c of j.chapters || []) {
          names.set(c.id, c.name_arabic);
        }

        return names;
      })
      .catch(() => {
        chaptersPromise = null;
        return new Map();
      });
  }

  return chaptersPromise;
}

function fetchPageData(n) {
  if (n > TOTAL_PAGES) return Promise.resolve(null);
  if (!pageCache.has(n)) {
    const promise = readPageJSON(PAGE_API(n))
      .then(j => {
        const lines = new Map();
        const starts = new Map();
        const verseKeys = new Map();

        for (const v of j.verses || []) {
          const [ch, vn] =
            v.verse_key.split(':').map(Number);

          if (!(ch >= 1 && ch <= 114)) continue;
          for (const wd of v.words || []) {
            if (!wd.line_number) continue;

            const text =
              wd.char_type_name === 'end'
                ? `﴿${wd.text_uthmani}﴾`
                : wd.text_uthmani;

            if (!text) continue;

            if (!lines.has(wd.line_number)) {
              lines.set(wd.line_number, []);
              verseKeys.set(wd.line_number, []);
            }

            lines.get(wd.line_number).push(text);

            verseKeys
              .get(wd.line_number)
              .push(v.verse_key);

            if (
              vn === 1 &&
              wd.position === 1 &&
              !starts.has(wd.line_number)
            ) {
              starts.set(wd.line_number, ch);
            }
          }
        }

        if (!lines.size) {
          throw new Error('Empty page');
        }

        return { lines, starts, verseKeys };
      })
      .catch(() => {
        pageCache.delete(n);
        return null;
      });

    pageCache.set(n, promise);
  }

  return pageCache.get(n);
}

function fetchFallback(n) {
  if (n > TOTAL_PAGES) return Promise.resolve(null);
  if (!fallbackCache.has(n)) {
    const promise = readPageJSON(FALLBACK_API(n))
      .then(j => j.data)
      .catch(() => {
        fallbackCache.delete(n);
        return null;
      });

    fallbackCache.set(n, promise);
  }

  return fallbackCache.get(n);
}

// ==========================================
// HIGH QUALITY BLACK TEXT
// ==========================================

function drawSharpText(ctx, text, x, y, maxWidth) {
  ctx.save();

  ctx.fillStyle = TEXT_COLOR;
  // Slight optical weight for the Amiri Quran glyphs without changing metrics.
  const em = parseFloat(ctx.font) || 52;
  ctx.strokeStyle = TEXT_COLOR;
  ctx.lineWidth = IS_MOBILE
    ? Math.min(1.65, Math.max(0.5, em * 0.017))
    : Math.min(1.85, em * 0.011);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (maxWidth !== undefined) ctx.strokeText(text, x, y, maxWidth);
  else ctx.strokeText(text, x, y);

  if (maxWidth !== undefined) {
    ctx.fillText(text, x, y, maxWidth);
  } else {
    ctx.fillText(text, x, y);
  }

  ctx.restore();
}

// ==========================================
// HIGHLIGHTER DRAWING
// ==========================================

function isHighlighted(item, index) {
  return (
    Boolean(HIGHLIGHT.key) &&
    item.keys?.[index] === HIGHLIGHT.key
  );
}

function drawHighlight(
  ctx, left, y, wordWidth, fontSize
) {
  ctx.save();

  ctx.fillStyle =
    HIGHLIGHT_FILL[HIGHLIGHT.color] ||
    HIGHLIGHT_FILL.green;

  ctx.fillRect(
    left,
    y - fontSize * 0.85,
    wordWidth,
    fontSize * 1.3
  );

  ctx.restore();
}

async function drawPage(canvas, n) {
  const ctx = canvas.getContext('2d');

  // If the same canvas is redrawn while an older draw is still
  // waiting (highlight changes, fast page turns), the older one
  // stops so the two never mix on the same canvas.
  const drawId = (canvas.__drawId || 0) + 1;

  canvas.__drawId = drawId;

  const stale = () => canvas.__drawId !== drawId;

  const w = canvas.width;
  const h = canvas.height;

  const quality = w / 1600;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  function background() {
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 9 * quality;

    ctx.strokeRect(
      55 * quality,
      55 * quality,
      w - 110 * quality,
      h - 110 * quality
    );

    ctx.strokeStyle = GOLD_COLOR;
    ctx.lineWidth = 4 * quality;

    ctx.strokeRect(
      75 * quality,
      75 * quality,
      w - 150 * quality,
      h - 150 * quality
    );

    ctx.fillStyle = TEXT_COLOR;
    ctx.font = `${45 * quality}px ${FONT}`;

    ctx.textAlign = 'center';
    ctx.direction = 'ltr';

    drawSharpText(
      ctx,
      arabicNumber(n),
      w / 2,
      h - 100 * quality
    );
  }

  // Wait for the real Arabic font BEFORE drawing anything,
  // so the page number and the text are never drawn with a
  // fallback font.
  // Do not clear the previous ink during font or network waits.
  const [data, chapters] = await Promise.all([
    fetchPageData(n), fetchChapters(), loadFont()
  ]);

  if (stale()) return;

  if (!data) {
    return drawFallback(ctx, w, h, n, background, stale);
  }

  background();

  const left = w * 0.11;
  const right = w * 0.89;
  const width = right - left;

  const top = h * 0.10;
  const bottom = h * 0.88;

  const items = [];

  const lineNumbers = [...data.lines.keys()]
    .sort((a, b) => a - b);

  for (const L of lineNumbers) {
    if (data.starts.has(L)) {
      const ch = data.starts.get(L);

      items.push({
        type: 'banner',
        ch
      });

      if (ch !== 1 && ch !== 9) {
        items.push({
          type: 'basmala'
        });
      }
    }

    items.push({
      type: 'line',
      words: data.lines.get(L),
      keys: data.verseKeys.get(L)
    });
  }

  const baseSlot = (bottom - top) / 15;
  const full = items.length >= 14;

  const slot = full
    ? (bottom - top) / Math.max(15, items.length)
    : Math.min(
        (bottom - top) / items.length,
        baseSlot * 1.9
      );

  const startY = full
    ? top
    : top +
      ((bottom - top) -
        slot * items.length) / 2;

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  const textLines = items.filter(
    it => it.type === 'line'
  );

  function measureLine(words) {
    const widths = words.map(
      t => ctx.measureText(t).width
    );

    const sum = widths.reduce(
      (a, b) => a + b, 0
    );

    const space = ctx.measureText(' ').width;

    return {
      widths,
      sum,
      space,
      natural:
        sum + space * (words.length - 1)
    };
  }

  let fontSize = Math.floor(slot * 0.75);

  while (fontSize > 10) {
    ctx.font = `${fontSize}px ${FONT}`;

    const maxNatural = Math.max(
      ...textLines.map(
        it => measureLine(it.words).natural
      )
    );

    if (maxNatural <= width) break;

    // Estimate the fitting size directly, then confirm it with the real glyph metrics.
    fontSize = Math.max(10, Math.min(fontSize - 1, Math.ceil(fontSize * width / maxNatural)));
  }

  ctx.font = `${fontSize}px ${FONT}`;
  ctx.fillStyle = TEXT_COLOR;

  items.forEach((item, i) => {
    const y = startY + slot * (i + 0.72);

    if (item.type === 'banner') {
      const bh = slot * 0.84;

      const by =
        startY +
        slot * i +
        (slot - bh) / 2;

      ctx.fillStyle = '#e8dbb3';
      ctx.fillRect(left, by, width, bh);

      ctx.strokeStyle = GOLD_COLOR;
      ctx.lineWidth = 3 * quality;

      ctx.strokeRect(left, by, width, bh);

      ctx.fillStyle = TEXT_COLOR;
      ctx.textAlign = 'center';

      ctx.font =
        `${Math.floor(slot * 0.58)}px ${FONT}`;

      const name = chapters.get(item.ch);

      drawSharpText(
        ctx,
        name ? `سُورَةُ ${name}` : '',
        w / 2,
        by + bh * 0.72
      );

      ctx.font = `${fontSize}px ${FONT}`;
      ctx.fillStyle = TEXT_COLOR;
      ctx.textAlign = 'right';

      return;
    }

    if (item.type === 'basmala') {
      ctx.textAlign = 'center';

      drawSharpText(
        ctx,
        'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
        w / 2,
        y
      );

      ctx.textAlign = 'right';

      return;
    }

    const m = measureLine(item.words);

    ctx.textAlign = 'right';

    if (
      m.natural >= width * 0.82 &&
      item.words.length > 1
    ) {
      const gap =
        (width - m.sum) /
        (item.words.length - 1);

      let x = right;

      item.words.forEach((word, k) => {
        if (isHighlighted(item, k)) {
          drawHighlight(
            ctx,
            x - m.widths[k] - gap / 2,
            y,
            m.widths[k] + gap,
            fontSize
          );
        }

        drawSharpText(ctx, word, x, y);

        x -= m.widths[k] + gap;
      });

    } else {
      let x = w / 2 + m.natural / 2;

      item.words.forEach((word, k) => {
        if (isHighlighted(item, k)) {
          drawHighlight(
            ctx,
            x - m.widths[k] - m.space / 2,
            y,
            m.widths[k] + m.space,
            fontSize
          );
        }

        drawSharpText(ctx, word, x, y);

        x -= m.widths[k] + m.space;
      });
    }
  });
}

async function drawFallback(
  ctx, w, h, n, background, stale
) {
  const data = await fetchFallback(n);

  if (stale?.()) return;

  if (!data?.ayahs?.length) {
    background();
    ctx.fillStyle = TEXT_COLOR;

    ctx.font =
      `${36 * w / 1600}px ${FONT}`;

    ctx.textAlign = 'center';

    ctx.fillText(
      'تعذر تحميل الصفحة',
      w / 2,
      h / 2
    );

    return false;
  }

  background();

  const words = [];

  for (const ayah of data.ayahs) {
    words.push(
      ...ayah.text.trim().split(/\s+/),
      `﴿${arabicNumber(ayah.numberInSurah)}﴾`
    );
  }

  const right = w * 0.89;
  const width = w * 0.78;
  const top = h * 0.10;
  const bottom = h * 0.88;

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  function wrap() {
    const result = [];

    let line = '';

    for (const word of words) {
      const test =
        line ? line + ' ' + word : word;

      if (
        line &&
        ctx.measureText(test).width > width
      ) {
        result.push(line);
        line = word;

      } else {
        line = test;
      }
    }

    if (line) {
      result.push(line);
    }

    return result;
  }

  let fontSize = Math.floor(h / 23);
  let lines = [];

  while (fontSize > 12) {
    ctx.font = `${fontSize}px ${FONT}`;

    lines = wrap();

    if (lines.length <= 15) break;

    fontSize--;
  }

  const lineH =
    (bottom - top) /
    Math.max(15, lines.length);

  fontSize = Math.min(
    fontSize,
    Math.floor(lineH * 0.85)
  );

  ctx.font = `${fontSize}px ${FONT}`;

  ctx.fillStyle = TEXT_COLOR;

  lines.forEach((line, i) => {
    drawSharpText(
      ctx,
      line,
      right,
      top + lineH * (i + 0.8),
      width
    );
  });
}

// ==========================================
// MEASURE ORIGINAL BOOK
// ==========================================

function measureBook(sources) {
  const source = sources[0];

  source.updateWorldMatrix(true, true);

  if (!source.geometry?.attributes?.position) {
    return null;
  }

  const matrix = source.matrixWorld;

  const axes = [0, 1, 2].map(i =>
    new THREE.Vector3()
      .setFromMatrixColumn(matrix, i)
      .normalize()
  );

  const points = [];

  const min = [Infinity, Infinity, Infinity];

  const max = [-Infinity, -Infinity, -Infinity];

  for (const mesh of sources) {
    mesh.updateWorldMatrix(true, true);

    const pos =
      mesh.geometry?.attributes?.position;

    if (!pos) continue;

    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3()
        .fromBufferAttribute(pos, i)
        .applyMatrix4(mesh.matrixWorld);

      points.push(p);

      for (let j = 0; j < 3; j++) {
        const v = p.dot(axes[j]);

        min[j] = Math.min(min[j], v);
        max[j] = Math.max(max[j], v);
      }
    }
  }

  const dimensions = max.map(
    (v, i) => v - min[i]
  );

  const order = [0, 1, 2].sort(
    (a, b) =>
      dimensions[a] - dimensions[b]
  );

  const X = axes[order[2]].clone();
  const Y = axes[order[0]].clone();

  if (Y.y < 0) Y.negate();

  const Z = new THREE.Vector3()
    .crossVectors(X, Y)
    .normalize();

  X.crossVectors(Y, Z).normalize();

  if (Z.y > 0) {
    X.negate();
    Z.negate();
  }

  const basis = new THREE.Matrix4()
    .makeBasis(X, Y, Z);

  const quaternion = new THREE.Quaternion()
    .setFromRotationMatrix(basis);

  const inverse =
    quaternion.clone().invert();

  const box = new THREE.Box3();

  for (const p of points) {
    box.expandByPoint(
      p.clone().applyQuaternion(inverse)
    );
  }

  const size = box.getSize(
    new THREE.Vector3()
  );

  return {
    pageW: size.x * 0.5 * SETTINGS.scale,
    pageH: size.z * SETTINGS.scale
  };
}

// ==========================================
// CREATE INTERACTIVE QURAN
// ==========================================

export function createQuranBook({
  scene,
  camera,
  renderer,
  controls,
  source,
  sources,
  invalidate = () => {},
  canInteract = () => true,
  onPageShown = () => {}
}) {
  const list = sources?.length
    ? sources
    : source
      ? [source]
      : [];

  if (!list.length) {
    return {
      update() {},
      dispose() {}
    };
  }

  const frame = measureBook(list);

  if (!frame) {
    return {
      update() {},
      dispose() {}
    };
  }

  const { pageW, pageH } = frame;

  const angle = THREE.MathUtils.degToRad(
    SETTINGS.openAngle
  );

  const thickness =
    pageW * SETTINGS.thickness;

  const coverThickness = pageW * 0.025;

  const epsilon = pageW * 0.001;

  const hidden = new Map();

  function hide(obj) {
    if (!obj || hidden.has(obj)) return;

    hidden.set(obj, obj.visible);

    obj.visible = false;
  }

  list.forEach(hide);

  scene.traverse(obj => {
    if (
      obj.name === 'Quran' ||
      obj.name === 'Mashaf.FBX'
    ) {
      hide(obj);
    }
  });

  // ========================================
  // ORIGINAL POSITION (from SETTINGS)
  // ========================================

  const group = new THREE.Group();

  group.name = 'Interactive_Quran';

  group.position.set(...SETTINGS.position);

  group.quaternion
    .set(...SETTINGS.quaternion)
    .normalize();

  group.scale.setScalar(SETTINGS.finalScale);

  scene.add(group);

  group.updateMatrixWorld(true);

  // ========================================
  // OPTIMIZED HIGH QUALITY TEXTURES
  // ========================================

  const textures = new Map();
  const recycled = [];
  let queuedDirection = 0;
  let waitingManual = -1;
  function queueOne(forward) {
    if (turn?.anim?.complete && pendingPage === null) {
      queuedDirection = forward ? 1 : -1;
      const anim = turn.anim;
      if (anim.duration - anim.elapsed > 0.20) {
        anim.from = turn.t;
        anim.elapsed = 0;
        anim.duration = 0.20;
      }
    }
  }
  function runManual(forward) {
    if (beginTurn(forward)) animateTurn(true);
  }
  let requestVersion = 0;
  let disposed = false;
  let preloadDirection = 1;

  // Upload one prefetched face at a time while idle, before it is revealed.
  const warmQueue = new Map();
  let warmScheduled = false;
  function scheduleWarmup() {
    if (disposed || warmScheduled || !warmQueue.size) return;
    warmScheduled = true;
    requestAnimationFrame(() => {
      const warm = () => {
        warmScheduled = false;
        if (disposed || !warmQueue.size) return;
        if (!turn && !drag) {
          const [n, tex] = warmQueue.entries().next().value;
          warmQueue.delete(n);
          if (tex.ready && textures.get(n) === tex &&
              Math.floor((n-1)/2) !== spread && !renderer.getContext().isContextLost()) {
            renderer.initTexture(tex);
          }
        }
        scheduleWarmup();
      };
      if (window.requestIdleCallback) window.requestIdleCallback(warm, {timeout: 240});
      else setTimeout(warm, 12);
    });
  }

  function paintTexture(n, texture) {
    const canvas = texture.image;
    const task = drawPage(canvas,n).then(result => {
      if (disposed || textures.get(n) !== texture) return false;
      if (texture.pending !== task) return texture.pending;
      texture.ready = result !== false;
      texture.needsUpdate = true;
      if (!texture.ready) texture.pending = null;
      else if (!LOW_MEMORY && Math.floor((n-1)/2) !== spread) {
        warmQueue.set(n, texture);
        scheduleWarmup();
      }
      invalidate();
      return texture.ready;
    }).catch(error => {
      console.error('Quran page error:',n,error);
      if (texture.pending === task) texture.pending = null;
      return false;
    });
    texture.pending = task;
  }

  // Wait for both faces of the destination spread. A newer selection cancels this wait.
  function waitForSpread(target, action, manual=false) {
    if (manual && waitingManual === target) return true;
    waitingManual = -1;
    const id = ++requestVersion;
    const first = target*2+1;
    if (target !== spread) cleanTextures(target);
    const pair = [getTexture(first),getTexture(first+1)];
    if (manual || Math.abs(target - spread) === 1) {
      const current = spread*2+1;
      pair.push(getTexture(current),getTexture(current+1));
    }
    if (pair.every(t=>t.ready)) return false;
    pair.forEach((t,i)=>{if (!t.pending && !t.ready) paintTexture(i < 2 ? first+i : spread*2+i-1,t)});
    if (manual) waitingManual = target;
    Promise.all(pair.map(t=>t.pending)).then(results=>{
      if (id === requestVersion) waitingManual = -1;
      if (disposed || id !== requestVersion || !results.every(Boolean)) return;
      if (manual && !canInteract()) return;
      action();
    });
    return true;
  }

  const maxAniso =
    renderer.capabilities.getMaxAnisotropy();

  const maxTextureSize =
    renderer.capabilities.maxTextureSize;

  function getTexture(n) {
    n = THREE.MathUtils.clamp(
      n, 1, TOTAL_PAGES
    );

    if (textures.has(n)) {
      return textures.get(n);
    }

    // Reuse the two faces released by the completed spread. Never bind a
    // recycled face to a visible page until its new paint has succeeded.
    const spare = recycled.pop();
    if (spare) {
      textures.set(n, spare);
      paintTexture(n, spare);
      return spare;
    }
    const canvas = document.createElement('canvas');

    const ratio = pageH / pageW;

    const resolutionScale = Math.min(
      1,
      maxTextureSize / TEX_W,
      Math.min(4096, maxTextureSize) /
        (TEX_W * ratio)
    );

    canvas.width = Math.max(
      1,
      Math.floor(TEX_W * resolutionScale)
    );

    canvas.height = Math.max(
      1,
      Math.round(canvas.width * ratio)
    );

    const ctx = canvas.getContext('2d');

    ctx.imageSmoothingEnabled = true;

    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = PAPER_COLOR;

    ctx.fillRect(
      0, 0, canvas.width, canvas.height
    );

    const texture =
      new THREE.CanvasTexture(canvas);

    // Filter the printed page in canvas space, then decode once per pixel.
    // Linear-light mipmaps otherwise thin black strokes at small scales.
    texture.colorSpace = THREE.NoColorSpace;

    texture.anisotropy = Math.min(maxAniso, IS_MOBILE ? 2 : 8);

    texture.minFilter =
      THREE.LinearMipmapLinearFilter;

    texture.magFilter =
      THREE.LinearFilter;

    texture.generateMipmaps = true;

    textures.set(n, texture);

    paintTexture(n, texture);

    return texture;
  }

  // ========================================
  // MATERIALS
  // ========================================

  const coverMat =
    new THREE.MeshStandardMaterial({
      color: 0x16432c,
      roughness: 0.65
    });

  const edgeMat =
    new THREE.MeshStandardMaterial({
      color: 0xe9dfc6,
      roughness: 0.95
    });

  // Preserve the exact printed text color.
  // Scene lighting cannot wash out the ink.

  const leftMat =
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false
    });

  const rightMat =
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false
    });

  // ========================================
  // COVER
  // ========================================

  const leftGroup = new THREE.Group();
  const rightGroup = new THREE.Group();

  leftGroup.rotation.z = -angle;

  rightGroup.rotation.z = angle;

  group.add(leftGroup, rightGroup);

  function createCover(parent, side) {
    const geo = new THREE.BoxGeometry(
      pageW * 1.035,
      coverThickness,
      pageH * 1.035,
      32, 1, 1
    );

    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);

      const distance =
        (side * x + pageW / 2) / pageW;

      const u = THREE.MathUtils.clamp(
        distance / 0.14, 0, 1
      );

      const weight =
        1 - u * u * (3 - 2 * u);

      pos.setY(
        i,
        pos.getY(i) -
        coverThickness * 1.1 * weight
      );
    }

    pos.needsUpdate = true;

    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(
      geo, coverMat
    );

    mesh.position.set(
      side * pageW / 2,
      coverThickness / 2,
      0
    );

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    parent.add(mesh);

    return mesh;
  }

  const leftCover =
    createCover(leftGroup, -1);

  const rightCover =
    createCover(rightGroup, 1);

  // ========================================
  // ORIGINAL CORRECTED CENTER
  // ========================================

  const BINDING_WIDTH = 0.28;

  const BINDING_SEGMENTS = 64;

  const centerY =
    coverThickness / Math.cos(angle) +
    pageW * 0.006;

  function bindingWeight(d) {
    const u = THREE.MathUtils.clamp(
      d / BINDING_WIDTH, 0, 1
    );

    return 1 - u * u * (3 - 2 * u);
  }

  // ========================================
  // FLAT LEFT PAGE
  // ========================================

  function paperPoint(side, d, h, z) {
    d = THREE.MathUtils.clamp(d, 0, 1);

    const a = side * angle;

    const x = side * pageW * d;

    const y = coverThickness + h;

    const px =
      x * Math.cos(a) -
      y * Math.sin(a);

    const py =
      x * Math.sin(a) +
      y * Math.cos(a);

    if (side === -1) {
      const outerX =
        -pageW * Math.cos(angle) +
        y * Math.sin(angle);

      const outerY =
        pageW * Math.sin(angle) +
        y * Math.cos(angle);

      return {
        x: outerX * d,
        y:
          centerY +
          (outerY - centerY) * d,
        z: z
      };
    }

    const curve =
      Math.sin(Math.PI * d) *
      pageW * 0.018;

    const weight = bindingWeight(d);

    return {
      x: THREE.MathUtils.lerp(
        px - curve * Math.sin(a),
        side * pageW * d * Math.cos(angle),
        weight
      ),

      y: THREE.MathUtils.lerp(
        py + curve * Math.cos(a),
        centerY +
          pageW * d * Math.sin(angle),
        weight
      ),

      z: z
    };
  }

  function createPageGeometry() {
    const geo = new THREE.PlaneGeometry(
      pageW,
      pageH,
      BINDING_SEGMENTS,
      4
    );

    geo.rotateX(-Math.PI / 2);

    return geo;
  }

  const leftPage = new THREE.Mesh(
    createPageGeometry(), leftMat
  );

  const rightPage = new THREE.Mesh(
    createPageGeometry(), rightMat
  );

  group.add(leftPage, rightPage);

  function createBlockGeometry() {
    return new THREE.BoxGeometry(
      pageW,
      1,
      pageH,
      BINDING_SEGMENTS,
      8,
      4
    );
  }

  const leftBlock = new THREE.Mesh(
    createBlockGeometry(), edgeMat
  );

  const rightBlock = new THREE.Mesh(
    createBlockGeometry(), edgeMat
  );

  group.add(leftBlock, rightBlock);

  const originalGeometry = new Map();

  [
    leftBlock,
    rightBlock,
    leftPage,
    rightPage
  ].forEach(mesh => {
    originalGeometry.set(
      mesh,
      mesh.geometry.attributes.position.array.slice()
    );

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });

  function deformPaper(
    mesh, side, height, isBlock
  ) {
    const geo = mesh.geometry;

    const p = geo.attributes.position;

    const original =
      originalGeometry.get(mesh);

    for (let i = 0; i < p.count; i++) {
      const ox = original[i * 3];
      const oy = original[i * 3 + 1];
      const oz = original[i * 3 + 2];

      const u = THREE.MathUtils.clamp(
        (ox + pageW / 2) / pageW,
        0,
        1
      );

      const d = side === 1
        ? u
        : 1 - u;

      const h = isBlock
        ? (oy + 0.5) * height
        : height + epsilon;

      const point =
        paperPoint(side, d, h, oz);

      const weight = bindingWeight(d);

      if (isBlock) {
        point.y -=
          (0.5 - oy) *
          coverThickness *
          0.65 *
          weight;

      } else {
        point.y += epsilon * weight;
      }

      p.setXYZ(
        i,
        point.x,
        point.y,
        point.z
      );
    }

    p.needsUpdate = true;

    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }

  // ========================================
  // INTERNAL BINDING
  // ========================================

  const bindingMat =
    new THREE.MeshStandardMaterial({
      color: 0xfff8e9,
      roughness: 1,
      side: THREE.DoubleSide
    });

  const bindingGeo =
    new THREE.BoxGeometry(
      pageW * 0.012,
      coverThickness * 0.65,
      pageH
    );

  const binding = new THREE.Mesh(
    bindingGeo, bindingMat
  );

  binding.position.set(
    0,
    centerY - coverThickness * 0.325,
    0
  );

  binding.castShadow = false;
  binding.receiveShadow = true;

  group.add(binding);

  // ========================================
  // PAGE TURNING GEOMETRY
  // ========================================

  const vertexCount =
    (SEGMENTS + 1) * 2;

  const positions =
    new Float32Array(vertexCount * 3);

  const uvFront =
    new Float32Array(vertexCount * 2);

  const uvBack =
    new Float32Array(vertexCount * 2);

  const indices = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;

    for (let j = 0; j < 2; j++) {
      const k = i * 2 + j;

      uvFront[k * 2] = 1 - u;
      uvFront[k * 2 + 1] = 1 - j;

      uvBack[k * 2] = u;
      uvBack[k * 2 + 1] = 1 - j;
    }

    if (i < SEGMENTS) {
      const a = i * 2;

      indices.push(
        a,
        a + 2,
        a + 1,
        a + 2,
        a + 3,
        a + 1
      );
    }
  }

  const positionAttr =
    new THREE.BufferAttribute(
      positions, 3
    );

  positionAttr.setUsage(
    THREE.DynamicDrawUsage
  );

  function leafGeometry(uv) {
    const geo = new THREE.BufferGeometry();

    geo.setAttribute(
      'position', positionAttr
    );

    geo.setAttribute(
      'uv',
      new THREE.BufferAttribute(uv, 2)
    );

    geo.setIndex(indices);

    return geo;
  }

  const frontGeo = leafGeometry(uvFront);

  const backGeo = leafGeometry(uvBack);

  const frontMat =
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.FrontSide,
      toneMapped: false
    });

  const backMat =
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      toneMapped: false
    });

  // Applies to fixed and turning paper only. Keep trilinear filtering and
  // anisotropy to avoid flicker on diacritics at oblique viewing angles.
  for (const material of [leftMat, rightMat, frontMat, backMat]) {
    if (IS_MOBILE) {
      // Canvas pixels are already encoded for the sRGB screen. Skip a decode +
      // encode round trip on each fragment. Blend adjacent mip levels smoothly.
      material.customProgramCacheKey = () => 'mobile-paper4';
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #ifdef USE_MAP
            vec4 paper = texture2D(map, vMapUv, -0.55);
            float dark = 1.0 - smoothstep(0.64,0.96,paper.r);
            paper.rgb *= 1.0 - 0.09 * dark;
            diffuseColor *= paper;
          #endif
        `).replace('#include <colorspace_fragment>', '');
      };
      continue;
    }
    material.customProgramCacheKey = () => 'printed-page-r160-v3';
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>', `
          #ifdef USE_MAP
            vec4 ink = texture2D(map, vMapUv, -0.32);
            ink.rgb = mix(pow((ink.rgb + 0.055) / 1.055, vec3(2.4)),
              ink.rgb / 12.92, step(ink.rgb, vec3(0.04045)));
            diffuseColor *= ink;
          #endif
        `
      );
    };
  }
  // Fill the depth buffer with the cheap opaque paper before shading
  // the parts of the mosque hidden beneath the spread.
  group.renderOrder = -2;
  leftPage.renderOrder = rightPage.renderOrder = -1;

  const frontLeaf = new THREE.Mesh(
    frontGeo, frontMat
  );

  const backLeaf = new THREE.Mesh(
    backGeo, backMat
  );

  frontLeaf.frustumCulled = false;
  backLeaf.frustumCulled = false;

  frontLeaf.visible = false;
  backLeaf.visible = false;

  frontLeaf.castShadow = true;
  backLeaf.castShadow = true;

  group.add(frontLeaf, backLeaf);

  // ========================================
  // PAGE STATE
  // ========================================

  let spread = 0;

  let turn = null;

  let drag = null;

  let previousControlsState = true;

  // page requested while a turn is running
  let pendingPage = null;

  // ========================================
  // REDUCED THICKNESS FOR PAGES 1 - 100
  // ========================================

  function pageProgress(s) {
    const currentSpread =
      THREE.MathUtils.clamp(
        s, 0, MAX_SPREAD
      );

    const earlyLimit =
      SETTINGS.earlyPageLimit / 2;

    const earlyWeight =
      SETTINGS.earlyPageThickness;

    const earlyProgress =
      earlyLimit / MAX_SPREAD;

    const reducedProgress =
      earlyProgress * earlyWeight;

    if (currentSpread <= earlyLimit) {
      return (
        currentSpread / MAX_SPREAD
      ) * earlyWeight;
    }

    const remainingProgress =
      (currentSpread - earlyLimit) /
      (MAX_SPREAD - earlyLimit);

    return THREE.MathUtils.lerp(
      reducedProgress,
      1,
      remainingProgress
    );
  }

  function leftHeight(s) {
    const progress = pageProgress(s);

    return thickness * (
      MIN_STACK +
      (1 - MIN_STACK) *
      (1 - progress)
    );
  }

  function rightHeight(s) {
    const progress = pageProgress(s);

    return thickness * (
      MIN_STACK +
      (1 - MIN_STACK) *
      progress
    );
  }

  function layoutBlocks(l, r) {
    const lh = leftHeight(l);

    const rh = rightHeight(r);

    deformPaper(leftBlock, -1, lh, true);

    deformPaper(rightBlock, 1, rh, true);

    deformPaper(leftPage, -1, lh, false);

    deformPaper(rightPage, 1, rh, false);

    group.updateMatrixWorld(true);
  }

  function setPages(left, right) {
    leftMat.map = getTexture(left);

    rightMat.map = getTexture(right);

    leftMat.needsUpdate = true;

    rightMat.needsUpdate = true;
  }

  // ========================================
  // MEMORY MANAGEMENT
  // ========================================

  function cleanTextures(destination = spread + preloadDirection) {
    const keep = new Set([
      spread * 2 + 1,
      spread * 2 + 2
    ]);

    // Protect an in-flight jump, including distant index selections.
    keep.add(destination*2+1);
    keep.add(destination*2+2);
    if (!IS_MOBILE && Math.abs(destination-spread)<=1 && spread < MAX_SPREAD) {
      keep.add(spread * 2 + 3);
      keep.add(spread * 2 + 4);
    }

    if (!IS_MOBILE && Math.abs(destination-spread)<=1 && spread > 0) {
      keep.add(spread * 2);
      keep.add(spread * 2 - 1);
    }

    for (const [n, tex] of textures) {
      if (!keep.has(n)) {
        warmQueue.delete(n);
        textures.delete(n);
        // Draw IDs must increase even when reversing to the same page.
        tex.image.__drawId = (tex.image.__drawId || 0) + 1;
        tex.pending = null;
        tex.ready = false;
        if (recycled.length < 2) recycled.push(tex);
        else {
          tex.dispose();
          tex.image.width = tex.image.height = 1;
        }
      }
    }

    for (const n of pageCache.keys()) {
      if (
        Math.abs(n - (spread * 2 + 1)) > 20
      ) {
        pageCache.delete(n);
      }
    }

    for (const n of fallbackCache.keys()) {
      if (
        Math.abs(n - (spread * 2 + 1)) > 20
      ) {
        fallbackCache.delete(n);
      }
    }
  }

  function setIdle() {
    renderer.shadowMap.needsUpdate = true;
    invalidate();
    frontLeaf.visible = false;

    backLeaf.visible = false;

    frontMat.map = null;

    backMat.map = null;

    spread = THREE.MathUtils.clamp(
      spread, 0, MAX_SPREAD
    );

    layoutBlocks(spread, spread);

    const leftNumber = spread * 2 + 2;

    const rightNumber = spread * 2 + 1;

    if (spread === 0) preloadDirection = 1;
    if (spread === MAX_SPREAD) preloadDirection = -1;
    cleanTextures();

    setPages(leftNumber, rightNumber);

    // Stage only JSON beyond the next turn, without extra GPU canvases.
    const ahead = spread + 2 * preloadDirection;
    if (ahead >= 0 && ahead <= MAX_SPREAD && !navigator.connection?.saveData) {
      fetchPageData(ahead * 2 + 1);
      fetchPageData(ahead * 2 + 2);
    }

    for (const direction of [1,-1]) {
      const next = spread + direction;
      if (next < 0 || next > MAX_SPREAD) continue;
      const first = next*2+1;
      if (!IS_MOBILE || direction === preloadDirection) {
        getTexture(first);
        getTexture(first+1);
      } else {
        // Keep lightweight data for reversing without retaining six GPU textures.
        fetchPageData(first);
        fetchPageData(first+1);
      }
    }
  }

  // ========================================
  // DIRECT PAGE NAVIGATION
  // ========================================

  function goToPage(page) {
    const number = Number(page);
    if (number > TOTAL_PAGES) return false;

    if (!Number.isFinite(number)) {
      return false;
    }

    const targetPage = THREE.MathUtils.clamp(
      Math.floor(number),
      1,
      TOTAL_PAGES
    );

    const dest = Math.floor((targetPage-1)/2);
    if (turn || drag) {
      pendingPage = targetPage;
      return false;
    }
    if (waitForSpread(dest,()=>goToPage(targetPage))) return false;
    // an explicit jump cancels any queued page
    pendingPage = null;

    if (drag) {
      const id = drag.id;

      drag = null;

      releasePointer(id);
    }

    turn = null;

    spread = THREE.MathUtils.clamp(
      Math.floor((targetPage - 1) / 2),
      0,
      MAX_SPREAD
    );

    setIdle();

    group.updateMatrixWorld(true);

    console.log(
      'Quran opened at page:',
      targetPage
    );

    return true;
  }

  // ========================================
  // NATURAL PAGE TURNING
  // ========================================

  function setLeaf(t) {
    // The mosque is static. Rebuild mobile shadows once on settling.
    if (!IS_MOBILE) renderer.shadowMap.needsUpdate = true;
    invalidate();
    if (!turn) return;

    t = THREE.MathUtils.clamp(t, 0, 1);

    const baseAngle =
      angle +
      (Math.PI - angle * 2) * t;

    const curl =
      Math.sin(Math.PI * t) * 0.45;

    const startHeight =
      leftHeight(turn.k) + epsilon;

    const endHeight =
      rightHeight(turn.k + 1) + epsilon;

    const h = THREE.MathUtils.lerp(
      startHeight,
      endHeight,
      t
    );

    const fullHeight =
      coverThickness + h;

    let x = THREE.MathUtils.lerp(
      Math.sin(angle) *
        (coverThickness + startHeight),

      -Math.sin(angle) *
        (coverThickness + endHeight),

      t
    );

    let y =
      fullHeight * Math.cos(angle);

    const startX = x;

    const ds = pageW / SEGMENTS;

    const endpointBlend =
      Math.abs(Math.cos(Math.PI * t));

    for (let i = 0; i <= SEGMENTS; i++) {
      const d = i / SEGMENTS;

      const weight = bindingWeight(d);

      const pageCurve =
        Math.sin(Math.PI * d) *
        pageW *
        0.018 *
        endpointBlend;

      let px =
        x - startX * weight;

      let py =
        y +
        pageCurve +
        (
          centerY -
          fullHeight * Math.cos(angle)
        ) * weight;

      if (t <= 0.000001) {
        const p = paperPoint(
          -1, d, startHeight, 0
        );

        px = p.x;

        py = p.y + epsilon * weight;

      } else if (t >= 0.999999) {
        const p = paperPoint(
          1, d, endHeight, 0
        );

        px = p.x;

        py = p.y + epsilon * weight;
      }

      for (let j = 0; j < 2; j++) {
        const k = (i * 2 + j) * 3;

        positions[k] = px;

        positions[k + 1] =
          py + epsilon * 0.25;

        positions[k + 2] =
          j === 0
            ? -pageH / 2
            : pageH / 2;
      }

      const phi =
        baseAngle + curl * d;

      x -= Math.cos(phi) * ds;

      y += Math.sin(phi) * ds;
    }

    positionAttr.needsUpdate = true;

    frontGeo.computeVertexNormals();

    backGeo.computeVertexNormals();

    frontGeo.computeBoundingSphere();

    backGeo.computeBoundingSphere();
  }

  // ========================================
  // START PAGE TURN
  // ========================================

  function beginTurn(forward, manual=true) {
    if (turn) return false;

    if (
      forward &&
      spread >= MAX_SPREAD
    ) {
      return false;
    }

    if (
      !forward &&
      spread <= 0
    ) {
      return false;
    }

    const targetSpread = spread + (forward ? 1 : -1);
    if (waitForSpread(targetSpread,()=>{
      if (beginTurn(forward,manual)) animateTurn(true);
    },manual)) return false;
    preloadDirection = forward ? 1 : -1;
    const k = forward
      ? spread
      : spread - 1;

    turn = {
      k,
      forward,
      t: forward ? 0 : 1,
      anim: null
    };

    layoutBlocks(k + 1, k);

    setPages(
      k * 2 + 4,
      k * 2 + 1
    );

    frontMat.map =
      getTexture(k * 2 + 2);

    backMat.map =
      getTexture(k * 2 + 3);

    frontMat.needsUpdate = true;

    backMat.needsUpdate = true;

    frontLeaf.visible = true;

    backLeaf.visible = true;

    setLeaf(turn.t);

    return true;
  }

  function animateTurn(complete) {
    if (!turn) return;

    const target = complete
      ? turn.forward ? 1 : 0
      : turn.forward ? 0 : 1;

    turn.anim = {
      from: turn.t,

      to: target,

      elapsed: 0,

      complete,

      duration: Math.max(
        0.18,

        SETTINGS.turnDuration *
        Math.abs(target - turn.t)
      )
    };
  }

  // ========================================
  // SHOW A PAGE (animated when next/previous)
  // ========================================

  function showPage(page) {
    const number = Number(page);
    if (number > TOTAL_PAGES) return false;

    if (!Number.isFinite(number)) {
      return false;
    }

    const n = THREE.MathUtils.clamp(
      Math.floor(number),
      1,
      TOTAL_PAGES
    );

    if (turn || drag) {
      pendingPage = n;

      return false;
    }

    const target = THREE.MathUtils.clamp(
      Math.floor((n - 1) / 2),
      0,
      MAX_SPREAD
    );

    if (waitForSpread(target,()=>{
      if (showPage(n)) onPageShown(n);
    })) return false;
    if (target === spread) {
      return true;
    }

    if (target === spread + 1) {
      if (beginTurn(true,false)) {
        animateTurn(true);

        return true;
      }
    }

    if (target === spread - 1) {
      if (beginTurn(false,false)) {
        animateTurn(true);

        return true;
      }
    }

    return goToPage(n);
  }

  function getPage() {
    return spread * 2 + 1;
  }

  // ========================================
  // HIGHLIGHTER
  // ========================================

  function redrawPage(n) {
    const tex = textures.get(n);

    if (!tex) return;

    paintTexture(n, tex);
  }

  function setHighlight(key, color, page) {
    if (HIGHLIGHT.key === key && HIGHLIGHT.color === color &&
        HIGHLIGHT.page === Number(page)) return;
    const oldPage = HIGHLIGHT.page;

    HIGHLIGHT = {
      key: key || null,
      color: color || 'green',
      page: key
        ? Number(page) || null
        : null
    };

    const pages = new Set(
      [oldPage, HIGHLIGHT.page].filter(Boolean)
    );

    pages.forEach(redrawPage);
  }

  // ========================================
  // MOUSE AND TOUCH INTERACTION
  // ========================================

  const dom = renderer.domElement;

  const raycaster =
    new THREE.Raycaster();

  const pointer =
    new THREE.Vector2();

  const hitPlane =
    new THREE.Plane();

  const hitPoint =
    new THREE.Vector3();

  const normal =
    new THREE.Vector3();

  const center =
    new THREE.Vector3();

  const worldQuaternion =
    new THREE.Quaternion();

  const oldTouchAction =
    dom.style.touchAction;

  dom.style.touchAction = 'none';

  function setRay(e) {
    const rect =
      dom.getBoundingClientRect();

    pointer.set(
      (
        (e.clientX - rect.left) /
        rect.width
      ) * 2 - 1,

      -(
        (e.clientY - rect.top) /
        rect.height
      ) * 2 + 1
    );

    camera.updateMatrixWorld(true);

    group.updateMatrixWorld(true);

    raycaster.setFromCamera(
      pointer, camera
    );
  }

  function findClickedPage(e) {
    setRay(e);

    const hits =
      raycaster.intersectObjects(
        [
          leftPage,
          rightPage,
          leftBlock,
          rightBlock,
          leftCover,
          rightCover
        ],
        false
      );

    if (!hits.length) return null;

    const object = hits[0].object;

    const forward =
      object === leftPage ||
      object === leftBlock ||
      object === leftCover;

    return {
      forward,
      point: hits[0].point
    };
  }

  function onDown(e) {
    if (!canInteract() || e.target !== dom || e.isPrimary === false) return;
    // Recover if the browser lost the previous release outside the canvas.
    if (drag && drag.id === e.pointerId) onCancel(e);
    if (drag || (turn && !turn.anim)) return;

    if (
      e.pointerType === 'mouse' &&
      e.button !== 0
    ) {
      return;
    }

    const hit = findClickedPage(e);

    if (!hit) return;

    const forward = hit.forward;
    // Keep book taps (including the first/last page) out of OrbitControls.
    e.preventDefault();
    e.stopImmediatePropagation();
    if (turn) {
      queueOne(forward);
      return;
    }
    if (waitingManual !== -1 && waitingManual !== spread + (forward ? 1 : -1)) {
      ++requestVersion;
      waitingManual = -1;
    }

    if (
      forward &&
      spread >= MAX_SPREAD
    ) {
      return;
    }

    if (
      !forward &&
      spread <= 0
    ) {
      return;
    }

    if (!beginTurn(forward)) return;

    if (controls) {
      previousControlsState =
        controls.enabled;

      controls.enabled = false;
    }

    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false
    };

    try {
      dom.setPointerCapture(e.pointerId);
    } catch {}

    dom.style.cursor = 'grabbing';
  }

  function onMove(e) {
    if (
      !drag ||
      !turn ||
      turn.anim ||
      e.pointerId !== drag.id
    ) {
      return;
    }

    e.preventDefault();

    e.stopImmediatePropagation();

    const distance = Math.hypot(
      e.clientX - drag.x,
      e.clientY - drag.y
    );

    if (distance > 5) {
      drag.moved = true;
    }

    if (!drag.moved) return;

    setRay(e);

    group.getWorldQuaternion(
      worldQuaternion
    );

    normal.set(0, 1, 0)
      .applyQuaternion(
        worldQuaternion
      );

    center.set(
      0,
      thickness / 2,
      0
    );

    group.localToWorld(center);

    hitPlane.setFromNormalAndCoplanarPoint(
      normal,
      center
    );

    const hit =
      raycaster.ray.intersectPlane(
        hitPlane,
        hitPoint
      );

    if (!hit) return;

    const local = group.worldToLocal(
      hitPoint.clone()
    );

    const width =
      pageW * Math.cos(angle);

    turn.t = THREE.MathUtils.clamp(
      (local.x / width + 1) / 2,
      0,
      1
    );

    setLeaf(turn.t);
  }

  function releasePointer(id) {
    try {
      if (dom.hasPointerCapture(id)) {
        dom.releasePointerCapture(id);
      }
    } catch {}

    if (controls) {
      controls.enabled =
        previousControlsState;
    }

    dom.style.cursor = 'default';
  }

  function onUp(e) {
    if (
      !drag ||
      !turn ||
      e.pointerId !== drag.id
    ) {
      return;
    }

    e.preventDefault();

    e.stopImmediatePropagation();

    const complete =
      !drag.moved ||
      (
        turn.forward
          ? turn.t > 0.5
          : turn.t < 0.5
      );

    const id = drag.id;

    drag = null;

    releasePointer(id);

    animateTurn(complete);
  }

  function onCancel(e) {
    if (
      !drag ||
      e.pointerId !== drag.id
    ) {
      return;
    }

    const id = drag.id;

    drag = null;

    releasePointer(id);

    animateTurn(false);
  }

  function cancelGesture() {
    queuedDirection = 0;
    if (drag) onCancel({ pointerId: drag.id });
    if (waitingManual !== -1) {
      ++requestVersion;
      waitingManual = -1;
    }
  }
  function hiddenGesture() {
    if (document.hidden) cancelGesture();
  }
  window.addEventListener('blur', cancelGesture);
  document.addEventListener('visibilitychange', hiddenGesture);

  function onHover(e) {
    if (!canInteract()) return;
    if (drag || turn) return;

    const hit = findClickedPage(e);

    const canTurn =
      hit &&
      (
        hit.forward
          ? spread < MAX_SPREAD
          : spread > 0
      );

    dom.style.cursor =
      canTurn
        ? 'pointer'
        : 'default';
  }

  function onLeave() {
    if (!drag) {
      dom.style.cursor = 'default';
    }
  }

  // ========================================
  // KEYBOARD CONTROLS
  // ========================================

  function onKey(e) {
    if (!canInteract()) return;
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    ) {
      return;
    }

    if (isTypingTarget(e)) return;

    if (drag) return;
    const key = e.key.toLowerCase();
    const forward = key === 'n' || key === 'pagedown';
    if (forward || key === 'p' || key === 'pageup') {
      e.preventDefault();
      if (turn) queueOne(forward);
      else runManual(forward);
      return;
    }
    if (turn) return;

    if (key === 'home') {
      e.preventDefault();

      pendingPage = null;

      goToPage(1);

      return;
    }

    if (key === 'end') {
      e.preventDefault();

      pendingPage = null;

      goToPage(TOTAL_PAGES);
    }
  }

  // ========================================
  // EVENT LISTENERS
  // ========================================

  window.addEventListener(
    'pointerdown',
    onDown,
    {
      capture: true,
      passive: false
    }
  );

  window.addEventListener(
    'pointermove',
    onMove,
    {
      capture: true,
      passive: false
    }
  );

  window.addEventListener(
    'pointerup',
    onUp,
    {
      capture: true,
      passive: false
    }
  );

  window.addEventListener(
    'pointercancel',
    onCancel,
    true
  );

  dom.addEventListener(
    'pointermove',
    onHover
  );

  dom.addEventListener(
    'pointerleave',
    onLeave
  );

  dom.addEventListener(
    'lostpointercapture',
    onCancel
  );

  window.addEventListener(
    'keydown',
    onKey
  );

  // ========================================
  // INITIAL PAGE
  // ========================================

  setIdle();

  group.updateMatrixWorld(true);

  console.log(
    'Interactive Quran ready'
  );

  console.log(
    'Total pages:',
    TOTAL_PAGES
  );

  console.log(
    'Texture quality:',
    TEX_W
  );

  console.log(
    'Position:',
    group.position.toArray()
  );

  console.log(
    'Quaternion:',
    group.quaternion.toArray()
  );

  console.log(
    'Scale:',
    group.scale.toArray()
  );

  // ========================================
  // UPDATE, PAGE NAVIGATION AND DISPOSE
  // ========================================

  const api = {

    // Connected to app.js table of contents.

    goToPage(page) {
      return goToPage(page);
    },

    // used by player.js

    showPage(page) {
      const result = showPage(page);
      if (result) onPageShown(Number(page));
      return result;
    },

    getPage,

    setHighlight,

    update(dt) {
      if (!turn?.anim) return;

      const a = turn.anim;

      a.elapsed += Math.min(dt, 0.05);

      const u = Math.min(
        a.elapsed / a.duration,
        1
      );

      const ease =
        u * u * (3 - 2 * u);

      turn.t = THREE.MathUtils.lerp(
        a.from,
        a.to,
        ease
      );

      setLeaf(turn.t);

      if (u >= 1) {
        if (a.complete) {
          spread = turn.forward
            ? turn.k + 1
            : turn.k;
        }

        turn = null;
        const nextDirection = queuedDirection;
        queuedDirection = 0;
        if (nextDirection && pendingPage === null) preloadDirection = nextDirection;
        setIdle();

        if (pendingPage !== null) {
          const page = pendingPage;

          pendingPage = null;

          if (showPage(page)) onPageShown(page);
        } else if (nextDirection && canInteract()) {
          runManual(nextDirection > 0);
        }
      }
    },

    dispose() {
      disposed = true;
      window.removeEventListener('blur', cancelGesture);
      document.removeEventListener('visibilitychange', hiddenGesture);
      warmQueue.clear();
      ++requestVersion;
      window.removeEventListener(
        'pointerdown',
        onDown,
        true
      );

      window.removeEventListener(
        'pointermove',
        onMove,
        true
      );

      window.removeEventListener(
        'pointerup',
        onUp,
        true
      );

      window.removeEventListener(
        'pointercancel',
        onCancel,
        true
      );

      dom.removeEventListener(
        'pointermove',
        onHover
      );

      dom.removeEventListener(
        'pointerleave',
        onLeave
      );

      dom.removeEventListener(
        'lostpointercapture',
        onCancel
      );

      window.removeEventListener(
        'keydown',
        onKey
      );

      if (drag) {
        const id = drag.id;

        drag = null;

        releasePointer(id);
      }

      dom.style.touchAction =
        oldTouchAction;

      dom.style.cursor = 'default';

      scene.remove(group);

      group.traverse(obj => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
        }
      });

      [
        coverMat,
        edgeMat,
        leftMat,
        rightMat,
        bindingMat,
        frontMat,
        backMat
      ].forEach(m => m.dispose());

      for (const tex of [...textures.values(), ...recycled]) {
        if (tex.image) {
          tex.image.__drawId = -1;
          tex.image.width = tex.image.height = 1;
        }
        tex.dispose();
      }

      recycled.length = 0;
      textures.clear();

      originalGeometry.clear();

      hidden.forEach((visible, obj) => {
        obj.visible = visible;
      });

      if (window.quranBook === api) {
        delete window.quranBook;
      }
    }
  };

  // lets player.js reach the book

  window.quranBook = api;

  return api;
}
