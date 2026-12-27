import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import {
  createQuranBook,
  findQuranMesh,
  SETTINGS
} from './book.js?v=turn5';

// ==========================================
// SETTINGS
// ==========================================

// Intro belongs to the viewer. No separate script or markup required.
function createBismillahIntro() {
  const minimumMs = 4000;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fadeMs = reduced || !window.Element?.prototype?.animate ? 0 : 320;
  let start = performance.now();
  // Replace an earlier inline intro, if present, without duplicating its IDs.
  document.querySelectorAll('#bismillah-loader, #bismillah-intro').forEach(el => el.remove());
  const overlay = document.createElement('div');
  overlay.id = 'viewer-bismillah';
  overlay.dir = 'rtl';
  overlay.lang = 'ar';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#000;color:#fff;overflow:hidden;touch-action:none;user-select:none;';
  const phrase = document.createElement('span');
  phrase.setAttribute('role','status');
  phrase.textContent = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
  const style = document.createElement('style');
  style.textContent = `
    #viewer-bismillah .invocation {
      position:relative;width:min(98vw,108vh,900px);aspect-ratio:800/620;
      display:grid;place-items:center;isolation:isolate;
    }
    #viewer-bismillah .seal {
      position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
    }
    #viewer-bismillah .filigree {
      position:absolute;inset:0 auto 0 11.25%;width:77.5%;height:100%;
      transform-origin:center;will-change:transform;
    }
    #viewer-bismillah .seal svg {display:block;width:100%;height:100%}
    #viewer-bismillah .gems,#viewer-bismillah .seal::after {
      position:absolute;inset:0;pointer-events:none;
    }
    #viewer-bismillah .seal::after {
      content:"";background:linear-gradient(180deg,transparent 27%,#000 39%,#000 61%,transparent 73%);
    }
    #viewer-bismillah .verse {
      position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
      font:400 min(8.1vw,8.9vh,74px)/2 "Amiri Quran","Geeza Pro","Traditional Arabic",serif;
      direction:rtl;white-space:nowrap;color:white;text-align:center;
      padding-bottom:.29em;font-kerning:normal;font-synthesis:none;
      font-feature-settings:"liga" 1,"calt" 1,"kern" 1;
      -webkit-text-stroke:.006em #fff;text-shadow:0 0 .22em #b3fff224;
    }
    @media (prefers-reduced-motion:no-preference) {
      #viewer-bismillah .seal {animation:shamsOpen .52s cubic-bezier(.19,.72,.22,1) both}
      #viewer-bismillah .filigree {
        animation:shamsTurn 80s linear infinite;
      }
      #viewer-bismillah .verse {animation:shamsWhite .42s .06s ease-out both}
      #viewer-bismillah .gems {animation:shamsGleam 3.4s ease-in-out infinite}
    }
    @keyframes shamsOpen {from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
    @keyframes shamsTurn {from{transform:translateZ(0) rotate(0deg)}to{transform:translateZ(0) rotate(360deg)}}
    @keyframes shamsWhite {from{opacity:0}to{opacity:1}}
    @keyframes shamsGleam {0%,100%{opacity:.45}50%{opacity:1}}
  `;
  const group = document.createElement('div');
  group.className = 'invocation';
  phrase.className = 'verse';
  const wreath = Array.from({length:24}, (_,i) => `
    <g transform="rotate(${i*15})">
      <path d="M0 -158 Q-8 -178 -23 -195 L0 -247 L23 -195 Q8 -178 0 -158Z"
        stroke="#72caff" stroke-opacity=".62"/>
      <path d="M0 -174 C-3 -189 -26 -196 0 -228 C26 -196 3 -189 0 -174Z"
        fill="#103c60" stroke="#a4dfff" stroke-opacity=".7"/>
      <path d="M0 -191 L-5 -201 L0 -214 L5 -201Z" fill="#87cefa"/>
      <path d="M-23 -195 L0 -266 L23 -195" stroke="#c7edff" stroke-opacity=".38"/>
      <path transform="rotate(7.5)" d="M0 -184 L-14 -224 L0 -242 L14 -224Z"
        stroke="#59baff" stroke-opacity=".74"/>
      <circle cy="-273" r="2.4" fill="#e0f6ff"/>
    </g>`).join('');
  const points = Array.from({length:8}, (_,i) => `
    <g transform="rotate(${i*45})">
      <path d="M0 -257 Q-1 -279 -8 -283 Q-1 -285 0 -300 Q1 -285 8 -283 Q1 -279 0 -257" fill="#ccedff"/>
    </g>`).join('');
  group.innerHTML = `
    <div class="seal" aria-hidden="true">
      <div class="filigree">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="-310 -310 620 620" fill="none" stroke-linejoin="round" stroke-width="1.25">
          <circle r="148" stroke="#62b8ef" stroke-width=".8"/>
          <circle r="154" stroke="#94dbff" stroke-dasharray="1 6" stroke-width="2"/>
          ${wreath}
          <circle r="253" stroke="#62bcf2" stroke-width=".8"/>
          <circle r="259" stroke="#99dcff" stroke-dasharray="1 7" stroke-width="1.6"/>
        </svg>
      </div>
      <div class="gems">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="-400 -310 800 620" fill="none">${points}</svg>
      </div>
    </div>`;
  group.append(phrase);
  // Fit the actual font, including the fallback used before Amiri loads.
  function fitVerse() {
    if (!group.isConnected) return;
    phrase.style.fontSize = '';
    const width = group.clientWidth * .73;
    if (phrase.offsetWidth > width && width > 0) {
      phrase.style.fontSize = (parseFloat(getComputedStyle(phrase).fontSize) * width / phrase.offsetWidth) + 'px';
    }
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.lang = 'fa';
  retry.textContent = 'تلاش دوباره';
  retry.hidden = true;
  retry.style.cssText = 'position:absolute;top:76%;color:white;background:black;border:1px solid #777;border-radius:24px;padding:10px 22px;font:15px system-ui;cursor:pointer;';
  retry.onclick = () => window.location.reload();
  overlay.append(style, group, retry);
  document.body.append(overlay);
  fitVerse();
  document.fonts?.ready.then(fitVerse);
  window.addEventListener('resize', fitVerse);
  const blockKeys = event => {
    if (/^[1-4]$/.test(event.key)) event.stopImmediatePropagation();
  };
  window.addEventListener('keydown', blockKeys, true);
  let done = false;
  function showRetry() {
    if (!done) retry.hidden = false;
  }
  const timer = setTimeout(showRetry, 30000);
  function removeIntro() {
    holdingIntro = false;
    window.removeEventListener('resize', fitVerse);
    overlay.remove();
    window.removeEventListener('keydown', blockKeys, true);
  }
  function firstFrame() {
    if (done) return;
    done = true;
    holdingIntro = true;
    clearTimeout(timer);
    retry.hidden = true;
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (reduced || !overlay.animate) return removeIntro();
        const fade = overlay.animate([{opacity:1},{opacity:0}],
          {duration:fadeMs,easing:'ease-in-out',fill:'forwards'});
        fade.finished.then(removeIntro, removeIntro);
      }, Math.max(0, minimumMs - fadeMs - (performance.now() - start)));
    });
  }
  return { firstFrame, showRetry, painted() { start = performance.now(); } };
}
let holdingIntro = false;
let viewerIntro = createBismillahIntro();
// Present the loader before the synchronous WebGL setup.
await new Promise(resolve => requestAnimationFrame(() => {
  viewerIntro.painted();
  requestAnimationFrame(resolve);
}));

const DEFAULT_MODEL = './masque1.glb';
const FIT_SIZE = 2;

const HDR_URL =
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/equirectangular/royal_esplanade_1k.hdr';

const QURAN_CAMERA_HEIGHT = 0.035;
const QURAN_CAMERA_PADDING = 1.05;

const IS_MOBILE =
  window.matchMedia?.('(pointer: coarse)').matches ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const lowMemory = IS_MOBILE && (navigator.deviceMemory || 8) <= 4;
let readingResolution = false;
let movingToBook = false;
function getPixelRatio() {
  const ratio = window.devicePixelRatio || 1;
  if (!IS_MOBILE) return Math.min(Math.max(ratio, 1.5), 2);
  if (readingResolution) {
    const pixels = Math.max(1,window.innerWidth * window.innerHeight);
    // Keep integer device scale on high-density phones whenever the budget permits.
    const budget = lowMemory ? 1500000 : 3600000;
    return Math.min(ratio, lowMemory ? 2 : 3,
      Math.max(lowMemory ? 1.25 : 1.6, Math.sqrt(budget / pixels)));
  }
  return Math.min(ratio, lowMemory ? 1.25 : 1.6);
}

let dirty = true;
function invalidate() { dirty = true; }

const [QX, QY, QZ] = SETTINGS.position;

const VIEWS = [
  {
    pos: [0.0021, 1.0305, -0.1673],
    target: [0.002, 1.0369, -0.1298]
  },
  {
    pos: [0.0022, 1.0422, -0.1697],
    target: [0.0028, 1.0244, -0.1361]
  },
  {
    pos: [0.0008, 0.9609, 0.0262],
    target: [0.0008, 0.9608, 0.0263]
  },
  {
    // recalculated by updateQuranCamera()
    pos: [QX, QY + 0.085, QZ],
    target: [QX, QY, QZ]
  }
];

// Keep the original viewing direction and short orbit radius in the index view.
const originalIndex = VIEWS[2];
function fitIndexCamera(box) {
  VIEWS[2] = originalIndex;
  if (!compactReader()) return;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const inv = Math.SQRT1_2;
  const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const halfWidth = halfHeight * camera.aspect;
  const projectedDepth = (size.y + size.z) * inv / 2;
  const required = projectedDepth + Math.max(
    size.x / (2 * halfWidth * .87),
    projectedDepth / (halfHeight * .74)
  );
  const [x,y,z] = originalIndex.pos;
  const originalDistance = (y-center.y+center.z-z)*inv;
  const distance = Math.max(required, originalDistance * (camera.aspect < .85 ? 1.16 : 1.04));
  const pos = [center.x, center.y + distance*inv, center.z - distance*inv];
  VIEWS[2] = { pos, target:[pos[0],pos[1]-.001*inv,pos[2]+.001*inv] };
}

const FLY_DURATION = 0.92;
const WHEEL_COOLDOWN = 260;

const canvas = document.getElementById('app');

// ==========================================
// SHARED HELPERS
// ==========================================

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
// LANGUAGES
// ==========================================

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'ru', name: 'Русский' },
  { code: 'es', name: 'Español' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' }
];

let selectedLanguage = 'en';

const INDEX_TRANSLATIONS = {
  en: {
    title: 'Table of Contents',
    search: 'Search Surah...',
    loading: 'Loading...',
    error: 'Unable to load. Click to retry.',
    page: 'Page',
    verse: 'Verse'
  },
  tr: {
    title: 'İçindekiler',
    search: 'Sure ara...',
    loading: 'Yükleniyor...',
    error: 'Tekrar deneyin.',
    page: 'Sayfa',
    verse: 'Ayet'
  },
  ru: {
    title: 'Оглавление',
    search: 'Поиск суры...',
    loading: 'Загрузка...',
    error: 'Ошибка загрузки. Повторить.',
    page: 'Страница',
    verse: 'Аят'
  },
  es: {
    title: 'Índice',
    search: 'Buscar sura...',
    loading: 'Cargando...',
    error: 'Error de carga. Reintentar.',
    page: 'Página',
    verse: 'Versículo'
  },
  id: {
    title: 'Daftar Isi',
    search: 'Cari surah...',
    loading: 'Memuat...',
    error: 'Gagal memuat. Coba lagi.',
    page: 'Halaman',
    verse: 'Ayat'
  },
  bn: {
    title: 'সূচিপত্র',
    search: 'সূরা খুঁজুন...',
    loading: 'লোড হচ্ছে...',
    error: 'আবার চেষ্টা করুন',
    page: 'পৃষ্ঠা',
    verse: 'আয়াত'
  },
  fr: {
    title: 'Table des matières',
    search: 'Rechercher une sourate...',
    loading: 'Chargement...',
    error: 'Échec du chargement. Réessayer.',
    page: 'Page',
    verse: 'Verset'
  },
  de: {
    title: 'Inhaltsverzeichnis',
    search: 'Sure suchen...',
    loading: 'Wird geladen...',
    error: 'Ladefehler. Erneut versuchen.',
    page: 'Seite',
    verse: 'Vers'
  }
};

// quran.com returns the English surah names when it has no
// German list, so the German names are kept here.
const SURAH_NAMES_DE = [
  'Die Eröffnung', 'Die Kuh', 'Die Sippe Imrans', 'Die Frauen',
  'Der Tisch', 'Das Vieh', 'Die Höhen', 'Die Beute',
  'Die Reue', 'Jona', 'Hud', 'Josef',
  'Der Donner', 'Abraham', 'Al-Hidschr', 'Die Bienen',
  'Die Nachtreise', 'Die Höhle', 'Maria', 'Ta Ha',
  'Die Propheten', 'Die Pilgerfahrt', 'Die Gläubigen', 'Das Licht',
  'Die Unterscheidung', 'Die Dichter', 'Die Ameisen', 'Die Erzählung',
  'Die Spinne', 'Die Römer', 'Luqman', 'Die Niederwerfung',
  'Die Verbündeten', 'Saba', 'Der Schöpfer', 'Ya Sin',
  'Die sich Reihenden', 'Sad', 'Die Scharen', 'Der Vergebende',
  'Ausführlich dargelegt', 'Die Beratung', 'Der Schmuck', 'Der Rauch',
  'Die Kniende', 'Die Sanddünen', 'Muhammad', 'Der Sieg',
  'Die Gemächer', 'Qaf', 'Die Zerstreuenden', 'Der Berg',
  'Der Stern', 'Der Mond', 'Der Barmherzige', 'Das Ereignis',
  'Das Eisen', 'Die Streitende', 'Die Versammlung', 'Die Geprüfte',
  'Die Reihe', 'Der Freitag', 'Die Heuchler', 'Die gegenseitige Übervorteilung',
  'Die Scheidung', 'Das Verbot', 'Die Herrschaft', 'Die Schreibfeder',
  'Die Unausweichliche', 'Die Aufstiegswege', 'Noah', 'Die Dschinn',
  'Der Verhüllte', 'Der Zugedeckte', 'Die Auferstehung', 'Der Mensch',
  'Die Gesandten', 'Die Kunde', 'Die Entreißenden', 'Er runzelte die Stirn',
  'Das Zusammenrollen', 'Das Zerbersten', 'Die Betrüger', 'Das Aufspalten',
  'Die Sternbilder', 'Der Nachtstern', 'Der Höchste', 'Die Überwältigende',
  'Die Morgendämmerung', 'Die Stadt', 'Die Sonne', 'Die Nacht',
  'Der Vormittag', 'Das Öffnen', 'Die Feige', 'Das Blutgerinnsel',
  'Die Bestimmung', 'Der klare Beweis', 'Das Beben', 'Die Rennenden',
  'Das Pochende', 'Das Streben nach Mehr', 'Die Zeit', 'Der Stichler',
  'Der Elefant', 'Quraisch', 'Die Hilfeleistung', 'Der Überfluss',
  'Die Ungläubigen', 'Die Hilfe', 'Die Palmfasern', 'Die Aufrichtigkeit',
  'Das Morgengrauen', 'Die Menschen'
];

// ==========================================
// LANGUAGE, INDEX AND VIEW-NAV STYLES
// ==========================================

const languageStyle = document.createElement('style');

languageStyle.textContent = `
  #quran-language-container,
  #quran-index-container {
    position: fixed;
    top: 35px;
    z-index: 9999;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(-12px);
    transition:
      opacity 0.4s ease,
      transform 0.4s ease,
      visibility 0.4s ease;
    font-family: Arial, sans-serif;
    direction: ltr;
  }

  #quran-language-container {
    right: 35px;
    width: 240px;
  }

  #quran-index-container {
    left: 35px;
    width: 310px;
  }

  #quran-language-container.visible,
  #quran-index-container.visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }

  #quran-language-button,
  #quran-index-button {
    width: 100%;
    min-height: 55px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    color: #ffffff;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.4px;
    cursor: pointer;
    box-sizing: border-box;
  }

  #quran-language-button:hover,
  #quran-index-button:hover {
    background: rgba(26,60,47,0.98);
  }

  .quran-language-button-content,
  .quran-index-button-content {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .quran-language-icon,
  .quran-index-icon {
    width: 21px;
    height: 21px;
    color: #d4b777;
    flex-shrink: 0;
  }

  .quran-language-arrow,
  .quran-index-arrow {
    width: 15px;
    height: 15px;
    color: #d4b777;
    transition: transform 0.3s ease;
  }

  #quran-language-container.open
  .quran-language-arrow,
  #quran-index-container.open
  .quran-index-arrow {
    transform: rotate(180deg);
  }

  #quran-language-list,
  #quran-index-panel {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    right: 0;
    padding: 6px;
    background: rgba(18,43,34,0.97);
    border: 1px solid rgba(194,165,105,0.55);
    border-radius: 10px;
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    box-shadow: 0 12px 35px rgba(0,0,0,0.25);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(-8px);
    transition:
      opacity 0.25s ease,
      transform 0.25s ease,
      visibility 0.25s ease;
  }

  #quran-language-list {
    max-height: 65vh;
    overflow-y: auto;
  }

  #quran-language-container.open
  #quran-language-list,
  #quran-index-container.open
  #quran-index-panel {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }

  .quran-language-option {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: none;
    border-radius: 6px;
    padding: 13px 14px;
    background: transparent;
    color: #f5f2e9;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
    box-sizing: border-box;
    transition: background 0.2s, color 0.2s;
  }

  .quran-language-option:hover,
  .quran-language-option.active {
    background: rgba(212,183,119,0.16);
    color: #e4c88d;
  }

  .quran-language-check {
    opacity: 0;
    color: #d4b777;
    font-size: 15px;
  }

  .quran-language-option.active
  .quran-language-check {
    opacity: 1;
  }

  #quran-index-panel {
    padding: 10px;
  }

  #quran-index-search {
    width: 100%;
    height: 42px;
    padding: 10px 12px;
    margin-bottom: 10px;
    color: #ffffff;
    background: rgba(255,255,255,0.06);
    border: 1px solid rgba(212,183,119,0.35);
    border-radius: 6px;
    font-size: 13px;
    outline: none;
    box-sizing: border-box;
  }

  #quran-index-search::placeholder {
    color: rgba(255,255,255,0.55);
  }

  #quran-index-search:focus {
    border-color: #d4b777;
  }

  #quran-index-list {
    max-height: 65vh;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #b89b56 transparent;
  }

  #quran-index-list::-webkit-scrollbar {
    width: 5px;
  }

  #quran-index-list::-webkit-scrollbar-thumb {
    background: #b89b56;
    border-radius: 10px;
  }

  .quran-index-row {
    display: flex;
    align-items: center;
    border-radius: 7px;
    margin-bottom: 3px;
    transition: background 0.2s ease;
  }

  .quran-index-row:hover,
  .quran-index-row.active {
    background: rgba(212,183,119,0.13);
  }

  .quran-index-option {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 13px 8px;
    color: #f5f2e9;
    background: transparent;
    border: none;
    text-align: left;
    cursor: pointer;
  }

  .quran-index-number {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 29px;
    height: 29px;
    border: 1px solid rgba(212,183,119,0.5);
    border-radius: 6px;
    color: #d4b777;
    font-size: 11px;
    flex-shrink: 0;
  }

  .quran-index-name {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .quran-index-translated {
    color: #f5f2e9;
    font-size: 13px;
    line-height: 1.4;
  }

  .quran-index-arabic {
    color: #d4b777;
    font-size: 15px;
  }

  .quran-index-page {
    color: rgba(255,255,255,0.5);
    font-size: 10px;
    white-space: nowrap;
  }

  .quran-index-expand {
    width: 30px;
    height: 40px;
    background: transparent;
    color: #d4b777;
    border: none;
    cursor: pointer;
    font-size: 16px;
  }

  .quran-index-verses {
    padding: 6px 10px 10px 42px;
    color: #d4b777;
    font-size: 12px;
  }

  .quran-index-verses[hidden] {
    display: none !important;
  }

  .quran-index-verse {
    display: flex;
    justify-content: space-between;
    width: 100%;
    padding: 10px;
    background: transparent;
    color: #f5f2e9;
    border: none;
    border-bottom: 1px solid rgba(212,183,119,0.1);
    font-size: 12px;
    cursor: pointer;
  }

  .quran-index-verse:hover {
    background: rgba(212,183,119,0.15);
    color: #d4b777;
  }

  .quran-index-message {
    width: 100%;
    padding: 20px 8px;
    background: transparent;
    color: #d4b777;
    border: none;
    font-size: 13px;
    text-align: center;
  }

  /* camera up / down buttons for touch screens */
  #quran-view-nav {
    position: fixed;
    left: 15px;
    top: 50%;
    z-index: 9999;
    display: none;
    flex-direction: column;
    gap: 10px;
    transform: translateY(-50%);
  }

  #quran-view-nav button {
    width: 46px;
    height: 46px;
    color: #d4b777;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 50%;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-size: 16px;
    cursor: pointer;
  }

  #quran-view-nav button:active {
    background: rgba(26,60,47,0.98);
  }

  @media (pointer: coarse) {
    #quran-view-nav {
      display: flex;
    }
  }

  @media (max-width: 600px) {
    #quran-language-container {
      top: 20px;
      right: 20px;
      width: 210px;
    }

    #quran-index-container {
      top: 20px;
      left: 15px;
      width: min(280px, calc(100vw - 30px));
    }

    #quran-language-button,
    #quran-index-button {
      min-height: 48px;
      padding: 12px 14px;
    }

    #quran-index-list {
      max-height: 55vh;
    }
  }
`;

document.head.appendChild(languageStyle);

// ==========================================
// LANGUAGE DROPDOWN
// ==========================================

const languageContainer =
  document.createElement('div');

languageContainer.id =
  'quran-language-container';

languageContainer.innerHTML = `
  <button
    id="quran-language-button"
    type="button"
    aria-expanded="false"
    aria-controls="quran-language-list"
  >
    <span class="quran-language-button-content">
      <svg
        class="quran-language-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      >
        <circle cx="12" cy="12" r="9.5"/>
        <ellipse cx="12" cy="12" rx="4.5" ry="9.5"/>
        <path d="M2.5 12h19"/>
        <path d="M4.5 6.5h15"/>
        <path d="M4.5 17.5h15"/>
      </svg>

      <span id="quran-language-label">
        Select Language
      </span>
    </span>

    <svg
      class="quran-language-arrow"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <path d="M6 9l6 6 6-6"/>
    </svg>
  </button>

  <div id="quran-language-list"></div>
`;

document.body.appendChild(languageContainer);

const languageButton =
  document.getElementById('quran-language-button');

const languageLabel =
  document.getElementById('quran-language-label');

const languageList =
  document.getElementById('quran-language-list');

function closeLanguageDropdown() {
  languageContainer.classList.remove('open');

  languageButton.setAttribute(
    'aria-expanded',
    'false'
  );
}

function toggleLanguageDropdown() {
  const isOpen =
    languageContainer.classList.toggle('open');

  languageButton.setAttribute(
    'aria-expanded',
    String(isOpen)
  );
}

languageButton.addEventListener('click', e => {
  e.stopPropagation();

  toggleLanguageDropdown();
});

LANGUAGES.forEach(language => {
  const option =
    document.createElement('button');

  option.type = 'button';

  option.className =
    'quran-language-option';

  option.dataset.language =
    language.code;

  option.innerHTML = `
    <span>${language.name}</span>
    <span class="quran-language-check">✓</span>
  `;

  option.addEventListener('click', e => {
    e.stopPropagation();

    selectedLanguage = language.code;

    languageLabel.textContent =
      language.name;

    languageList
      .querySelectorAll('.quran-language-option')
      .forEach(item => {
        item.classList.toggle(
          'active',
          item.dataset.language === selectedLanguage
        );
      });

    closeLanguageDropdown();

    window.dispatchEvent(
      new CustomEvent('quranLanguageChanged', {
        detail: {
          language: selectedLanguage,
          name: language.name
        }
      })
    );

    console.log(
      'Selected Quran language:',
      selectedLanguage
    );
  });

  languageList.appendChild(option);
});

function updateLanguageVisibility(index) {
  const show = index === 1;

  languageContainer.classList.toggle(
    'visible',
    show
  );

  languageContainer.inert = !show;

  if (!show) {
    closeLanguageDropdown();
  }
}

// ==========================================
// QURAN INDEX STATE
// ==========================================

const INDEX_API =
  'https://api.quran.com/api/v4/chapters';

let indexLanguage = selectedLanguage;

let indexChapters = [];

let indexSelectedChapter = null;

let indexRequestID = 0;

let indexLoading = false;

const indexCache = new Map();

const indexVerseCache = new Map();

// ==========================================
// CREATE QURAN INDEX
// ==========================================

const indexContainer =
  document.createElement('div');

indexContainer.id =
  'quran-index-container';

indexContainer.inert = true;

indexContainer.innerHTML = `
  <button
    id="quran-index-button"
    type="button"
    aria-expanded="false"
    aria-controls="quran-index-panel"
  >
    <span class="quran-index-button-content">
      <svg
        class="quran-index-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      >
        <path d="M4 3h13a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2z"/>
        <path d="M8 3v18"/>
        <path d="M11 8h5"/>
        <path d="M11 12h5"/>
        <path d="M11 16h5"/>
      </svg>

      <span id="quran-index-title">
        Table of Contents
      </span>
    </span>

    <svg
      class="quran-index-arrow"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <path d="M6 9l6 6 6-6"/>
    </svg>
  </button>

  <div id="quran-index-panel">
    <input
      id="quran-index-search"
      type="search"
      placeholder="Search Surah..."
      autocomplete="off"
    />

    <div id="quran-index-list"></div>
  </div>
`;

document.body.appendChild(indexContainer);

const indexButton =
  document.getElementById('quran-index-button');

const indexTitle =
  document.getElementById('quran-index-title');

const indexSearch =
  document.getElementById('quran-index-search');

const indexList =
  document.getElementById('quran-index-list');

function getIndexTranslation() {
  return INDEX_TRANSLATIONS[indexLanguage]
    || INDEX_TRANSLATIONS.en;
}

function updateIndexLabels() {
  const translation =
    getIndexTranslation();

  indexTitle.textContent =
    translation.title;

  indexSearch.placeholder =
    translation.search;
}

function closeQuranIndex() {
  indexContainer.classList.remove('open');

  indexButton.setAttribute(
    'aria-expanded',
    'false'
  );
}

function openQuranIndex() {
  indexContainer.classList.add('open');

  indexButton.setAttribute(
    'aria-expanded',
    'true'
  );

  if (!indexChapters.length && !indexLoading) {
    loadQuranIndex(indexLanguage);
  }
}

indexButton.addEventListener('click', e => {
  e.stopPropagation();

  if (indexContainer.classList.contains('open')) {
    closeQuranIndex();
  } else {
    openQuranIndex();
  }
});

function showIndexMessage(text, retry) {
  indexList.replaceChildren();

  const message =
    document.createElement('button');

  message.type = 'button';

  message.className =
    'quran-index-message';

  message.textContent = text;

  if (retry) {
    message.style.cursor = 'pointer';

    message.addEventListener(
      'click',
      retry
    );
  } else {
    message.disabled = true;
  }

  indexList.appendChild(message);
}

// ==========================================
// FETCH ALL 114 SURAHS
// ==========================================

async function loadQuranIndex(language) {
  const requestID = ++indexRequestID;

  indexLanguage = language;

  updateIndexLabels();

  if (indexCache.has(language)) {
    indexLoading = false;

    indexChapters =
      indexCache.get(language);

    renderQuranIndex();

    return;
  }

  indexLoading = true;

  indexChapters = [];

  showIndexMessage(
    getIndexTranslation().loading
  );

  try {
    const response = await fetch(
      `${INDEX_API}?language=${encodeURIComponent(language)}`
    );

    if (!response.ok) {
      throw new Error(
        'HTTP ' + response.status
      );
    }

    const data = await response.json();

    if (
      !Array.isArray(data.chapters) ||
      data.chapters.length !== 114
    ) {
      throw new Error(
        'Incomplete Quran index'
      );
    }

    const chapters = data.chapters.map(
      chapter => ({
        id: chapter.id,

        arabic: chapter.name_arabic,

        name:
          (language === 'de' &&
            SURAH_NAMES_DE[chapter.id - 1])
          || chapter.translated_name?.name
          || chapter.name_simple,

        originalName:
          chapter.name_simple,

        page:
          chapter.pages[0],

        verses:
          chapter.verses_count
      })
    );

    indexCache.set(language, chapters);

    if (requestID !== indexRequestID) {
      return;
    }

    indexLoading = false;

    indexChapters = chapters;

    renderQuranIndex();

  } catch (error) {
    if (requestID !== indexRequestID) {
      return;
    }

    indexLoading = false;

    console.error(
      'Quran index error:',
      error
    );

    showIndexMessage(
      getIndexTranslation().error,

      () => {
        loadQuranIndex(indexLanguage);
      }
    );
  }
}

// ==========================================
// JUMP DIRECTLY TO SURAH PAGE
// ==========================================

function jumpToQuranPage(page, chapterID) {
  if (
    !book ||
    typeof book.goToPage !== 'function'
  ) {
    console.warn(
      'book.goToPage is not available.'
    );

    return;
  }

  const pageNumber = Number(page);

  if (
    !Number.isFinite(pageNumber) ||
    pageNumber < 1 ||
    pageNumber > 604
  ) {
    return;
  }

  book.goToPage(pageNumber);

  indexSelectedChapter = chapterID;

  indexList
    .querySelectorAll('.quran-index-row')
    .forEach(row => {
      row.classList.toggle(
        'active',
        Number(row.dataset.chapter) === chapterID
      );
    });

  closeQuranIndex();
}

// ==========================================
// FETCH VERSES
// ==========================================

async function fetchIndexVerses(chapterID) {
  if (indexVerseCache.has(chapterID)) {
    return indexVerseCache.get(chapterID);
  }

  const verses = [];

  let page = 1;

  while (page) {
    const response = await fetch(
      `https://api.quran.com/api/v4/verses/by_chapter/${chapterID}?words=false&fields=page_number&per_page=50&page=${page}&mushaf=2`
    );

    if (!response.ok) {
      throw new Error(
        'HTTP ' + response.status
      );
    }

    const data = await response.json();

    verses.push(
      ...(data.verses || [])
    );

    page =
      data.pagination?.next_page || null;
  }

  indexVerseCache.set(
    chapterID,
    verses
  );

  return verses;
}

// ==========================================
// EXPAND VERSES
// ==========================================

async function toggleIndexVerses(
  chapter,
  container,
  expandButton
) {
  if (!container.hidden) {
    container.hidden = true;

    expandButton.textContent = '+';

    expandButton.setAttribute(
      'aria-expanded',
      'false'
    );

    return;
  }

  container.hidden = false;

  expandButton.textContent = '−';

  expandButton.setAttribute(
    'aria-expanded',
    'true'
  );

  if (
    container.dataset.loaded === 'true' ||
    container.dataset.loading === 'true'
  ) {
    return;
  }

  const translation =
    getIndexTranslation();

  container.dataset.loading = 'true';

  container.textContent =
    translation.loading;

  try {
    const verses =
      await fetchIndexVerses(chapter.id);

    if (!container.isConnected) {
      return;
    }

    container.replaceChildren();

    verses.forEach(verse => {
      const verseNumber =
        verse.verse_number
        || Number(
          verse.verse_key.split(':')[1]
        );

      const button =
        document.createElement('button');

      button.type = 'button';
      button.dataset.verse = String(verseNumber);

      button.className =
        'quran-index-verse';

      const name =
        document.createElement('span');

      name.textContent =
        `${translation.verse} ${verseNumber}`;

      const pageLabel =
        document.createElement('span');

      pageLabel.textContent =
        `${translation.page} ${verse.page_number}`;

      button.append(
        name,
        pageLabel
      );

      button.addEventListener('click', e => {
        e.stopPropagation();

        jumpToQuranPage(
          verse.page_number,
          chapter.id
        );
      });

      container.appendChild(button);
    });

    container.dataset.loaded = 'true';

  } catch (error) {
    container.textContent =
      translation.error;

    console.error(error);

  } finally {
    container.dataset.loading = 'false';
  }
}

// ==========================================
// RENDER QURAN INDEX
// ==========================================

function renderQuranIndex() {
  if (indexLoading) return;

  indexList.replaceChildren();

  const translation =
    getIndexTranslation();

  const search =
    indexSearch.value
      .trim()
      .toLowerCase();

  const filtered =
    indexChapters.filter(chapter => {
      const text = [
        chapter.id,
        chapter.name,
        chapter.arabic,
        chapter.originalName
      ].join(' ').toLowerCase();

      return text.includes(search);
    });

  const fragment =
    document.createDocumentFragment();

  filtered.forEach(chapter => {
    const wrapper =
      document.createElement('div');

    const row =
      document.createElement('div');

    row.className =
      'quran-index-row';

    row.dataset.chapter =
      chapter.id;

    if (
      indexSelectedChapter === chapter.id
    ) {
      row.classList.add('active');
    }

    const option =
      document.createElement('button');

    option.type = 'button';

    option.className =
      'quran-index-option';

    const number =
      document.createElement('span');

    number.className =
      'quran-index-number';

    number.textContent =
      chapter.id;

    const name =
      document.createElement('span');

    name.className =
      'quran-index-name';

    const translated =
      document.createElement('span');

    translated.className =
      'quran-index-translated';

    translated.textContent =
      chapter.name;

    const arabic =
      document.createElement('span');

    arabic.className =
      'quran-index-arabic';

    arabic.textContent =
      chapter.arabic;

    name.append(
      translated,
      arabic
    );

    const pageLabel =
      document.createElement('span');

    pageLabel.className =
      'quran-index-page';

    pageLabel.textContent =
      `${translation.page} ${chapter.page}`;

    option.append(
      number,
      name,
      pageLabel
    );

    option.addEventListener('click', e => {
      e.stopPropagation();

      jumpToQuranPage(
        chapter.page,
        chapter.id
      );
    });

    const expandButton =
      document.createElement('button');

    expandButton.type = 'button';

    expandButton.className =
      'quran-index-expand';

    expandButton.textContent = '+';

    expandButton.setAttribute(
      'aria-expanded',
      'false'
    );

    expandButton.setAttribute(
      'aria-label',
      `${chapter.name} - ${chapter.verses} ${translation.verse}`
    );

    const versesContainer =
      document.createElement('div');

    versesContainer.className =
      'quran-index-verses';

    versesContainer.hidden = true;

    expandButton.addEventListener('click', e => {
      e.stopPropagation();

      toggleIndexVerses(
        chapter,
        versesContainer,
        expandButton
      );
    });

    row.append(
      option,
      expandButton
    );

    wrapper.append(
      row,
      versesContainer
    );

    fragment.appendChild(wrapper);
  });

  indexList.appendChild(fragment);
}

indexSearch.addEventListener(
  'input',
  renderQuranIndex
);

// ==========================================
// SYNC LANGUAGE WITH INDEX
// ==========================================

window.addEventListener(
  'quranLanguageChanged',

  e => {
    const language =
      e.detail?.language;

    if (
      !language ||
      !INDEX_TRANSLATIONS[language]
    ) {
      return;
    }

    indexLanguage = language;

    indexSearch.value = '';

    loadQuranIndex(language);
  }
);

// ==========================================
// INDEX ONLY ON CAMERA 3
// ==========================================

function updateIndexVisibility(index) {
  const show = index === 2;

  indexContainer.classList.toggle(
    'visible',
    show
  );

  indexContainer.inert = !show;

  if (show) {
    if (
      indexLanguage !== selectedLanguage ||
      (!indexChapters.length && !indexLoading)
    ) {
      loadQuranIndex(selectedLanguage);
    }
  } else {
    closeQuranIndex();
  }
}

function updateMenus(index) {
  if (index !== -1) movingToBook = false;
  // Keep the same drawing buffer throughout a reader flight, even on the
  // return path. Only release reading resolution after leaving the book.
  readingResolution = IS_MOBILE && (currentView >= 2 || movingToBook);
  const ratio = getPixelRatio();
  if (renderer.getPixelRatio() !== ratio) {
    renderer.setPixelRatio(ratio);
    invalidate();
  }
  document.body.classList.toggle('reader-open', index === 3);
  updatePageZoomButtons(index);
  updateLanguageVisibility(index);

  updateIndexVisibility(index);

  window.dispatchEvent(
    new CustomEvent('quranViewChanged', {
      detail: { index }
    })
  );
}

// ==========================================
// MENU EVENT PROTECTION
// ==========================================

[
  languageContainer,
  indexContainer
].forEach(container => {
  container.addEventListener(
    'wheel',
    e => e.stopPropagation(),
    { passive: true }
  );

  [
    'pointerdown',
    'pointerup',
    'pointermove'
  ].forEach(eventName => {
    container.addEventListener(
      eventName,
      e => e.stopPropagation()
    );
  });

  container.addEventListener(
    'keydown',

    e => {
      e.stopPropagation();

      if (e.key === 'Escape') {
        if (container === languageContainer) {
          closeLanguageDropdown();

          languageButton.focus();
        } else {
          closeQuranIndex();

          indexButton.focus();
        }
      }
    }
  );
});

document.addEventListener('click', e => {
  if (!languageContainer.contains(e.target)) {
    closeLanguageDropdown();
  }

  if (!indexContainer.contains(e.target)) {
    closeQuranIndex();
  }
});

// ==========================================
// RENDERER
// ==========================================

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_MOBILE,
  powerPreference: 'high-performance',
  // Normalized mosque is only 2 units wide. Standard depth permits early
  // depth rejection for the opaque architecture behind the pages.
  logarithmicDepthBuffer: false
});

renderer.setPixelRatio(getPixelRatio());

renderer.setSize(
  window.innerWidth,
  window.innerHeight
);

renderer.outputColorSpace =
  THREE.SRGBColorSpace;

renderer.toneMapping =
  THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.035;

renderer.shadowMap.enabled = true;
// Camera-only motion does not change the directional light's shadow map.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

renderer.shadowMap.type =
  THREE.PCFSoftShadowMap;

const MAX_ANISOTROPY =
  renderer.capabilities.getMaxAnisotropy();

// ==========================================
// SCENE
// ==========================================

const scene = new THREE.Scene();

scene.background =
  new THREE.Color(0x1a1a1f);

const pmrem = new THREE.PMREMGenerator(renderer);

const studio = new RoomEnvironment();
const studioTarget = pmrem.fromScene(studio, 0.04);
scene.environment = studioTarget.texture;
studio.dispose?.();

new RGBELoader().load(
  HDR_URL,

  hdr => {
    hdr.mapping =
      THREE.EquirectangularReflectionMapping;

    scene.environment =
      pmrem.fromEquirectangular(hdr).texture;

    studioTarget.dispose();
    pmrem.dispose();
    invalidate();

    hdr.dispose();
  },

  undefined,

  err => {
    pmrem.dispose();
    console.warn(
      'HDR environment not loaded, using fallback.',
      err
    );
  }
);

// ==========================================
// CAMERA
// ==========================================

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.001,
  200
);

// ==========================================
// ORBIT CONTROLS
// ==========================================

const controls = new OrbitControls(
  camera,
  renderer.domElement
);

controls.enableDamping = true;
controls.addEventListener('change', invalidate);
renderer.domElement.addEventListener('webglcontextrestored', invalidate);
document.addEventListener('visibilitychange', invalidate);
window.addEventListener('pageshow', invalidate);

controls.enableZoom = false;

controls.minDistance = 0.001;

controls.maxDistance = 50;

// ==========================================
// CAMERA NAVIGATION
// ==========================================

let currentView = 0;

let flight = null;

let lastWheel = 0;
let pageZoomSide = null;

const PAGE_ZOOM = {
  left:  { distance: 0.70, angle: 5, offset: 0.10, heightOffset: 0, depthOffset: 0 },
  right: { distance: 0.70, angle: 5, offset: 0.09, heightOffset: 0, depthOffset: 0 }
};
const pageZoomStyle = document.createElement('style');
pageZoomStyle.textContent = `
.quran-page-zoom { position:fixed; top:50%; transform:translateY(-50%); z-index:9999; display:none; padding:12px; color:#d4b777; background:rgba(18,43,34,.94); border:1px solid rgba(194,165,105,.7); border-radius:10px; cursor:pointer; font:13px Arial,sans-serif; }
.quran-page-zoom.active,.quran-page-zoom:hover { background:#d4b777; color:#18301f; }
#quran-zoom-left { left:8%; }
#quran-zoom-right { right:145px; }
@media(max-width:600px){ #quran-zoom-left{left:8px;} #quran-zoom-right{right:85px;} .quran-page-zoom{padding:8px;font-size:11px;} }
`;
if (IS_MOBILE) pageZoomStyle.textContent += `
  #qp-side *,#qp-highlighter,#qp-subtitle,#quran-index-button,#quran-language-button {
    -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
  }
  #quran-zoom-left,#quran-zoom-right {touch-action:manipulation}
`;
const touchReader = IS_MOBILE || window.matchMedia('(any-pointer: coarse)').matches;
if (touchReader) pageZoomStyle.textContent += `
@media (orientation:landscape) {
  html body.reader-open #quran-view-nav {
    top:var(--edge-t);left:var(--edge-l);right:var(--edge-r);width:auto;
    transform:none;flex-direction:row;justify-content:space-between;
  }
  html body.reader-open .quran-page-zoom:is(#quran-zoom-left,#quran-zoom-right) {
    top:calc(var(--edge-t) + 52px);transform:none;width:min(155px,20vw);
    min-height:44px;height:auto;font-size:13px;line-height:1.2;padding:5px 6px;
  }
  html body.reader-open #quran-zoom-left {left:var(--edge-l);right:auto}
  html body.reader-open #quran-zoom-right {left:auto;right:var(--edge-r)}
  html body.reader-open #qp-side,html body.reader-open #qp-side.visible {
    top:auto;bottom:var(--edge-b);left:50%;right:auto;transform:translateX(-50%);
    width:min(480px,calc(100vw - var(--edge-l) - var(--edge-r)));
    display:grid;grid-template-columns:46px 1fr 1.2fr 1.1fr;gap:5px;align-items:center;
  }
  html body.reader-open #qp-speeds .qp-speed {height:46px}
  html body.reader-open #qp-subtitle,html body.reader-open.qp-zoom-sub #qp-subtitle {
    bottom:calc(var(--edge-b) + 54px);
    width:min(720px,calc(100vw - var(--edge-l) - var(--edge-r)));
  }
}
@media (orientation:landscape) {
  html body.reader-open.qp-zoomed #qp-side,
  html body.reader-open.qp-zoomed #qp-side.visible {
    left:var(--edge-l);right:var(--edge-r);width:auto;transform:none;
    grid-template-columns:46px 92px 1fr 92px 84px;gap:6px;
    pointer-events:none;
  }
  html body.reader-open.qp-zoomed #qp-side.visible > * {pointer-events:auto}
  html body.reader-open.qp-zoomed #qp-speeds {grid-column:4}
  html body.reader-open.qp-zoomed #qp-subtitle {
    bottom:var(--edge-b);width:calc(100vw - 384px - var(--edge-l) - var(--edge-r));
  }
}
@media (orientation:landscape) and (max-width:760px) and (min-height:232px) {
  html body.reader-open.qp-zoomed #qp-side,
  html body.reader-open.qp-zoomed #qp-side.visible {
    grid-template-columns:90px 1fr 90px;justify-items:center;gap:4px;
  }
  html body.reader-open.qp-zoomed #qp-speeds {grid-column:3;grid-row:1}
  html body.reader-open.qp-zoomed #qp-volume {grid-column:1;grid-row:2}
  html body.reader-open.qp-zoomed #qp-subtitle-btn {grid-column:3;grid-row:2}
  html body.reader-open.qp-zoomed #qp-subtitle {
    width:calc(100vw - 200px - var(--edge-l) - var(--edge-r));
  }
}

`;
document.head.appendChild(pageZoomStyle);
const pageZoomButtons = ['left','right'].map(side => {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = `quran-zoom-${side}`;
  button.className = 'quran-page-zoom';
  button.textContent = side === 'left' ? 'Zoom Left' : 'Zoom Right';
  button.addEventListener('click', e => {
    e.stopPropagation();
    if (currentView !== 3) return;
    if (!scene.getObjectByName('Interactive_Quran')) return;
    pageZoomSide = pageZoomSide === side ? null : side;
    if (!IS_MOBILE) updateQuranCamera();
    const pose = getPageZoomPose();
    flight = { t:0, fromPos:camera.position.clone(), fromTarget:controls.target.clone(), toPos:pose.pos, toTarget:pose.target };
    updatePageZoomButtons(3);
  });
  document.body.appendChild(button);
  return button;
});
function updatePageZoomButtons(index) {
  updateZoomClass();
  document.body.classList.toggle('qp-zoomed', currentView === 3 && Boolean(pageZoomSide));
  pageZoomButtons.forEach((button,i) => {
    button.style.display = index === 3 ? 'block' : 'none';
    const active = pageZoomSide === (i === 0 ? 'left' : 'right');
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
}
function basePageZoomPose() {
  const pos = new THREE.Vector3(...VIEWS[3].pos);
  const target = new THREE.Vector3(...VIEWS[3].target);
  const quran = scene.getObjectByName('Interactive_Quran');
  if (!pageZoomSide || !quran) return {pos,target};
  const size = new THREE.Box3().setFromObject(quran).getSize(new THREE.Vector3());
  // The original overhead camera looks from negative Z, so screen right is negative X.
  const sign = pageZoomSide === 'left' ? 1 : -1;
  const settings = PAGE_ZOOM[pageZoomSide];
  const distance = pos.distanceTo(target) * settings.distance;
  const angle = THREE.MathUtils.degToRad(settings.angle);
  target.x += sign * size.x * settings.offset;
  target.y += settings.heightOffset;
  target.z += settings.depthOffset;
  // Tilt along the original viewing direction to preserve page orientation.
  pos.copy(target).add(new THREE.Vector3(0,distance*Math.cos(angle),-distance*Math.sin(angle)));
  return {pos,target};
}

function setView(index) {
  invalidate();
  pageZoomSide = null;
  const v = VIEWS[index];

  if (!v) return;
  camera.up.set(0,1,0);
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;
  camera.position.set(...v.pos);

  controls.target.set(...v.target);

  controls.update();

  currentView = index;

  flight = null;

  updateMenus(index);
}

function beginViewFlight(index) {
  pageZoomSide = null;
  const v = VIEWS[index];

  if (!v) return;

  const closePath = currentView >= 2 && index >= 2;
  movingToBook = index >= 2 || currentView >= 2;
  // Consume residual OrbitControls drag without moving the departure pose.
  if (currentView === LOOK_VIEW && controls.enableDamping) {
    const position = camera.position.clone();
    const target = controls.target.clone();
    const orientation = camera.quaternion.clone();
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    camera.position.copy(position);
    camera.quaternion.copy(orientation);
    controls.target.copy(target);
  }
  controls.enableRotate = false;
  currentView = index;
  updateMenus(-1);

  flight = {
    closePath,
    t: 0,

    fromPos:
      camera.position.clone(),

    fromTarget:
      controls.target.clone(),

    toPos:
      new THREE.Vector3(...v.pos),

    toTarget:
      new THREE.Vector3(...v.target)
  };
}

function updateZoomFlight(dt) {
  if (!flight) return;

  const phoneZoom = IS_MOBILE && currentView === 3;
  if (phoneZoom) {
    // Filter short scheduling stalls and avoid extending a zoom at 15-20 Hz.
    const elapsed = Math.min(dt, 0.067);
    flight.interval = (flight.interval ?? Math.min(elapsed, 1/60)) * .55 + elapsed * .45;
    flight.t = Math.min(1, flight.t + flight.interval / 0.76);
  } else {
    flight.t = Math.min(1, flight.t + Math.min(dt, 0.048) / FLY_DURATION);
  }
  const e = phoneZoom ? flight.t * flight.t * (3 - 2 * flight.t) : cinematicEase(flight.t);

  camera.position.lerpVectors(
    flight.fromPos,
    flight.toPos,
    e
  );

  controls.target.lerpVectors(
    flight.fromTarget,
    flight.toTarget,
    e
  );

  // Keep the original zoom radius while moving between two page normals.
  if (currentView === 3 && compactReader() && e < 1) {
    const radius = THREE.MathUtils.lerp(flight.fromPos.distanceTo(flight.fromTarget),
      flight.toPos.distanceTo(flight.toTarget),e);
    camera.position.sub(controls.target).setLength(radius).add(controls.target);
  }

  if (flight.t >= 1) {
    camera.position.copy(
      flight.toPos
    );

    controls.target.copy(
      flight.toTarget
    );

    flight = null;

    // the wheel cooldown starts when the flight ENDS, so
    // trackpad inertia cannot trigger an extra jump right after
    lastWheel = performance.now();

    updateMenus(currentView);
  }
}

// one function for wheel, keyboard and touch buttons
function requestView(next, force = false) {
  next = THREE.MathUtils.clamp(
    next,
    0,
    VIEWS.length - 1
  );

  if (!force && flight) return false;

  if (next === currentView && !flight) {
    return false;
  }

  if (next === 3 || (next === 2 && compactReader())) {
    updateQuranCamera();
  }

  flyTo(next);

  return true;
}

// ==========================================
// AUTOMATIC QURAN TOP CAMERA
// ==========================================

// Fit a spread (or the selected half) in the clear area between the controls.
// The camera axes follow the book, so a touch still hits the correct 3D page.
function compactReader() {
  return window.matchMedia('(max-width: 1024px), (any-pointer: coarse)').matches;
}

function readerBounds(w,h,landscape,zoom,caption,inset) {
  if (landscape && touchReader) {
    // The zoom buttons sit below the two arrows. The player stays below the page.
    const edge = Math.min(155, w * .20) + 6;
    return {left:inset.left+edge, right:w-inset.right-edge,
      top:inset.top+(zoom ? 4 : 51), bottom:h-inset.bottom-61-caption};
  }
  const rail = landscape ? 94 : 3;
  const top = inset.top + (landscape ? (zoom ? 4 : 51) : 103);
  const bottom = inset.bottom + (landscape ? 5 : 61) + caption;
  return {
    left:inset.left + rail, right:w - inset.right - rail,
    top, bottom:h - bottom
  };
}

// Use the chord across the actual printed sheet, not the covers or turning leaf.
function pageFrame(root,side) {
  if (!root || !side) return null;
  const pages = root.children.filter(o => o.isMesh && o.material?.isMeshBasicMaterial &&
    o.geometry?.type === 'PlaneGeometry' && o.material.side === THREE.DoubleSide);
  if (pages.length !== 2) return null;
  const points = pages.map(mesh=>{
    const attr = mesh.geometry.attributes.position;
    const cols = mesh.geometry.parameters.widthSegments + 1;
    const point = i => new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
    const a = point(0), b = point(cols-1), c = point(attr.count-cols), d = point(attr.count-1);
    const mid = a.clone().add(b).add(c).add(d).multiplyScalar(.25);
    const normal = b.sub(a).cross(c.sub(a)).normalize();
    if (normal.y < 0) normal.negate();
    return {mid,normal,mesh};
  });
  // Screen left is positive world X in the overhead Quran view.
  points.sort((a,b)=>b.mid.x-a.mid.x);
  const frame = points[side === 'left' ? 0 : 1];
  return frame.normal.y > .5 ? frame : null;
}

function responsivePose(box,side,root = null) {
  const w = window.innerWidth, h = window.innerHeight;
  const landscape = w > h;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--edge-t) var(--edge-r) var(--edge-b) var(--edge-l);height:var(--caption)';
  document.body.appendChild(probe);
  const css = getComputedStyle(probe);
  const edge = name => parseFloat(css[name]) || 8;
  const inset = {left:edge('paddingLeft'),right:edge('paddingRight'),top:edge('paddingTop'),bottom:edge('paddingBottom')};
  const caption = isSubtitleOn() ? edge('height') : 0;
  const area = readerBounds(w,h,landscape,side,caption,inset);
  probe.remove();
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const sign = side === 'left' ? 1 : -1;
  if (side) {
    center.x += sign * size.x * .25;
    size.x *= .5;
  }
  const forwardTilt = THREE.MathUtils.degToRad(side ? TILT_FORWARD : .002);
  const back = new THREE.Vector3(0,Math.cos(forwardTilt),-Math.sin(forwardTilt));
  if (side) back.applyAxisAngle(new THREE.Vector3(0,0,1), sign * THREE.MathUtils.degToRad(TILT_SIDE_MOBILE));
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0,0,1),back).normalize();
  const up = new THREE.Vector3().crossVectors(back,right).normalize();
  const focal = h / (2*Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5));
  const availableW = Math.max(60,area.right-area.left);
  const availableH = Math.max(60,area.bottom-area.top);
  const dx = (w-area.left-area.right)*.5/focal;
  const dy = (area.top+area.bottom-h)*.5/focal;
  const halfW = availableW / (2*focal*1.035);
  const halfH = availableH / (2*focal*1.035);
  let distance = camera.near * 2;
  for (const x of [-.5,.5]) for (const y of [-.5,.5]) for (const z of [-.5,.5]) {
    const corner = new THREE.Vector3(size.x*x,size.y*y,size.z*z);
    const depth = corner.dot(back);
    distance = Math.max(distance, depth + camera.near*1.1,
      depth + Math.abs(corner.dot(right)-dx*depth)/halfW,
      depth + Math.abs(corner.dot(up)-dy*depth)/halfH);
  }
  // Reuse the original 8-degree framing distance. Change only the viewing axis.
  const frame = pageFrame(root,side);
  if (frame) {
    center.copy(frame.mid);
    back.copy(frame.normal);
    right.crossVectors(new THREE.Vector3(0,0,1),back).normalize();
    up.crossVectors(back,right).normalize();
  }
  if (landscape && touchReader && side && frame) {
    // One flight to the final pose. Reserve the centre for the full selected sheet.
    const rail = w<=760 && h>=232 ? Math.max(102,w*.2+6) : 192;
    const freeW = Math.max(60,w-2*rail-inset.left-inset.right);
    const freeH = Math.max(60,h-inset.top-inset.bottom-caption-8);
    const zoomY = (inset.top-inset.bottom-caption)/(2*focal);
    let fit = camera.near * 2;
    const mesh = frame.mesh;
    const vertices = mesh.geometry.attributes.position;
    const p = new THREE.Vector3();
    distance = camera.near * 2;
    for (let i=0; i<vertices.count; i++) {
      p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).sub(center);
      const depth = p.dot(back);
      fit = Math.max(fit, depth + camera.near*1.1,
        depth + Math.abs(p.dot(right)-dx*depth)*2*focal/freeW,
        depth + Math.abs(p.dot(up)-zoomY*depth)*2*focal/freeH);
      distance = Math.max(distance, depth + camera.near*1.1,
        depth + Math.abs(p.dot(right)-dx*depth)/halfW,
        depth + Math.abs(p.dot(up)-dy*depth)/halfH);
    }
    distance = Math.max(Math.max(fit,distance*0.81) * 0.95, fit * freeH / (freeH + 18));
    // Pan toward the spine, leaving room for the controls at the outer edge.
    distance = Math.max(distance * 0.97, fit * freeH / (freeH + 23));
    if (caption > 0) distance *= 0.94;
    let pan = w * 0.065;
    for (let i=0; i<vertices.count; i++) {
      p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).sub(center);
      const depth = p.dot(back);
      const allowance = (freeW/2 - 4) * (distance-depth)
        + sign * focal * (p.dot(right)-dx*depth);
      pan = Math.min(pan, allowance/distance);
    }
    center.addScaledVector(right, sign*Math.max(0,pan)*distance/focal);
    center.addScaledVector(up,(zoomY-dy)*distance);
  }
  const target = center.addScaledVector(right,dx*distance).addScaledVector(up,dy*distance);
  return {pos:target.clone().addScaledVector(back,distance),target};
}

function updateQuranCamera() {
  const quran =
    scene.getObjectByName('Interactive_Quran');

  if (!quran) return;

  quran.updateWorldMatrix(true, true);

  const box = new THREE.Box3()
    .setFromObject(quran);

  if (box.isEmpty()) return;
  fitIndexCamera(box);
  if (compactReader()) {
    const pose = responsivePose(box,null);
    VIEWS[3].pos = pose.pos.toArray();
    VIEWS[3].target = pose.target.toArray();
    return;
  }

  const center = box.getCenter(
    new THREE.Vector3()
  );

  const size = box.getSize(
    new THREE.Vector3()
  );

  const verticalFov =
    THREE.MathUtils.degToRad(camera.fov);

  const horizontalFov =
    2 * Math.atan(
      Math.tan(verticalFov / 2) *
      camera.aspect
    );

  const heightForWidth =
    (size.x / 2) /
    Math.tan(horizontalFov / 2);

  const heightForDepth =
    (size.z / 2) /
    Math.tan(verticalFov / 2);

  const requiredHeight =
    Math.max(
      heightForWidth,
      heightForDepth
    ) * QURAN_CAMERA_PADDING;

  const cameraY = Math.max(
    center.y + QURAN_CAMERA_HEIGHT,
    box.max.y + requiredHeight
  );

  VIEWS[3].pos = [
    center.x,
    cameraY,
    center.z - 0.000001
  ];

  VIEWS[3].target = [
    center.x,
    center.y,
    center.z
  ];

  console.log(
    'Camera 4 position:',
    VIEWS[3].pos
  );

  console.log(
    'Camera 4 target:',
    VIEWS[3].target
  );
}

// ==========================================
// INITIAL CAMERA
// ==========================================

setView(0);

// ==========================================
// SCROLL BETWEEN CAMERAS
// ==========================================

renderer.domElement.addEventListener(
  'wheel',

  e => {
    e.preventDefault();

    const now = performance.now();

    if (
      flight ||
      now - lastWheel < WHEEL_COOLDOWN
    ) {
      return;
    }

    if (Math.abs(e.deltaY) < 1) {
      return;
    }

    if (
      requestView(
        currentView + (e.deltaY > 0 ? 1 : -1)
      )
    ) {
      lastWheel = now;
    }
  },

  { passive: false }
);

// ==========================================
// CAMERA DRAG
// ==========================================

controls.addEventListener(
  'start',

  () => {
    if (flight) {
      flight = null;

      // the menus used to stay hidden forever after this;
      // show the menus of the view we were flying to
      updateMenus(currentView);
    }
  }
);

// ==========================================
// KEYBOARD CAMERAS
// ==========================================

window.addEventListener(
  'keydown',

  e => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    ) {
      return;
    }

    if (isTypingTarget(e)) return;

    const i = [
      '1',
      '2',
      '3',
      '4'
    ].indexOf(e.key);

    if (i !== -1) {
      requestView(i, true);
    }
  }
);

// ==========================================
// TOUCH CAMERA BUTTONS (phones / tablets)
// ==========================================

const viewNav = document.createElement('div');

viewNav.id = 'quran-view-nav';

viewNav.innerHTML = `
  <button type="button" id="quran-view-up" aria-label="Previous view">▲</button>
  <button type="button" id="quran-view-down" aria-label="Next view">▼</button>
`;

document.body.appendChild(viewNav);

['pointerdown', 'pointerup', 'pointermove', 'wheel']
  .forEach(eventName => {
    viewNav.addEventListener(
      eventName,
      e => e.stopPropagation(),
      { passive: true }
    );
  });

document
  .getElementById('quran-view-up')
  .addEventListener('click', () => {
    requestView(currentView - 1, true);
  });

document
  .getElementById('quran-view-down')
  .addEventListener('click', () => {
    requestView(currentView + 1, true);
  });

// ==========================================
// LIGHTS
// ==========================================

scene.add(
  new THREE.HemisphereLight(
    0xffffff,
    0x444455,
    0.4
  )
);

const sun =
  new THREE.DirectionalLight(
    0xffffff,
    2.2
  );

sun.position.set(5, 8, 6);

sun.castShadow = true;

sun.shadow.mapSize.set(
  lowMemory ? 1024 : IS_MOBILE ? 2048 : 4096,
  lowMemory ? 1024 : IS_MOBILE ? 2048 : 4096
);

sun.shadow.camera.near = 0.5;

sun.shadow.camera.far = 30;

const S = FIT_SIZE * 1.2;

sun.shadow.camera.left = -S;

sun.shadow.camera.right = S;

sun.shadow.camera.top = S;

sun.shadow.camera.bottom = -S;

sun.shadow.bias = -0.0004;

sun.shadow.normalBias = 0.02;

scene.add(sun);

// ==========================================
// GLTF LOADER
// ==========================================

const dracoLoader = new DRACOLoader();

dracoLoader.setDecoderPath(
  'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/'
);

function createLoader(manager) {
  const l = new GLTFLoader(manager);

  l.setDRACOLoader(dracoLoader);

  l.setMeshoptDecoder(MeshoptDecoder);

  return l;
}

// ==========================================
// TEXTURE QUALITY
// ==========================================

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'lightMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'transmissionMap',
  'thicknessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'iridescenceMap'
];

function enhanceMaterial(m) {
  if (!m) return;

  for (const key of TEXTURE_KEYS) {
    const t = m[key];

    if (!t) continue;

    t.anisotropy = MAX_ANISOTROPY;

    t.generateMipmaps = true;

    t.minFilter =
      THREE.LinearMipmapLinearFilter;

    t.magFilter =
      THREE.LinearFilter;

    t.needsUpdate = true;
  }

  if ('envMapIntensity' in m) {
    m.envMapIntensity = 1.12;
  }

  m.needsUpdate = true;
}

function enhanceModel(root) {
  root.traverse(o => {
    if (!o.isMesh) return;

    o.castShadow = true;

    o.receiveShadow = true;

    // Keep the GLB defaults for rigid meshes. Avoid clipping deforming meshes.
    if (o.isSkinnedMesh || o.morphTargetInfluences) o.frustumCulled = false;

    const mats =
      Array.isArray(o.material)
        ? o.material
        : [o.material];

    mats.forEach(enhanceMaterial);
  });
}

// ==========================================
// MODEL STATE
// ==========================================

let currentModel = null;

let mixer = null;

let book = null;

const clock = new THREE.Clock();

// ==========================================
// DISPOSE OLD MODEL
// ==========================================

function disposeModel(root) {
  root.traverse(o => {
    if (!o.isMesh) return;

    o.geometry?.dispose();

    const mats =
      Array.isArray(o.material)
        ? o.material
        : [o.material];

    mats.forEach(m => {
      if (!m) return;

      for (const k in m) {
        if (m[k]?.isTexture) {
          m[k].dispose();
        }
      }

      m.dispose();
    });
  });
}

// ==========================================
// MODEL LOADED
// ==========================================

function onLoaded(gltf) {
  renderer.shadowMap.needsUpdate = true;
  if (book) {
    book.dispose();

    book = null;
  }

  if (currentModel) {
    scene.remove(currentModel);

    disposeModel(currentModel);

    currentModel = null;
  }

  if (mixer) {
    mixer.stopAllAction();

    mixer = null;
  }

  mobileBook = null;
  const model = gltf.scene;

  enhanceModel(model);

  const box =
    new THREE.Box3().setFromObject(model);

  const size = box.getSize(
    new THREE.Vector3()
  );

  const center = box.getCenter(
    new THREE.Vector3()
  );

  const maxDim = Math.max(
    size.x,
    size.y,
    size.z
  ) || 1;

  const scale = FIT_SIZE / maxDim;

  model.scale.setScalar(scale);

  model.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );

  scene.add(model);

  currentModel = model;

  setView(0);

  // ========================================
  // CREATE INTERACTIVE QURAN
  // ========================================

  model.updateMatrixWorld(true);

  const quranMeshes =
    findQuranMesh(model);

  if (quranMeshes.length) {
    book = createQuranBook({
      scene,
      camera,
      renderer,
      controls,
      sources: quranMeshes,
      invalidate,
      canInteract: () => !viewerIntro && !holdingIntro && currentView === 3 && !flight,
      onPageShown: followPageZoom
    });

    scene.updateMatrixWorld(true);
    if (IS_MOBILE) mobileBook = scene.getObjectByName('Interactive_Quran');

    updateQuranCamera();

  } else {
    console.warn(
      'Quran mesh not found in the model.'
    );
  }

  // ========================================
  // MODEL ANIMATIONS
  // ========================================

  if (gltf.animations?.length) {
    mixer =
      new THREE.AnimationMixer(model);

    gltf.animations.forEach(clip => {
      mixer.clipAction(clip).play();
    });
  }
}

function onError(err) {
  viewerIntro?.showRetry();
  console.error(err);
}

// ==========================================
// LOAD DEFAULT MODEL
// ==========================================

createLoader().load(
  DEFAULT_MODEL,
  onLoaded,
  undefined,
  onError
);

// ==========================================
// DRAG AND DROP
// ==========================================

function loadFromFiles(fileList) {
  const files = Array.from(fileList);

  if (!files.length) return;

  const urlMap = new Map();

  let mainUrl = null;

  for (const f of files) {
    const url = URL.createObjectURL(f);

    urlMap.set(
      f.name.toLowerCase(),
      url
    );

    if (/\.(glb|gltf)$/i.test(f.name)) {
      mainUrl = url;
    }
  }

  const cleanup = () => {
    urlMap.forEach(u => {
      URL.revokeObjectURL(u);
    });
  };

  if (!mainUrl) {
    cleanup();

    return;
  }

  const manager =
    new THREE.LoadingManager();

  manager.setURLModifier(url => {
    const name = decodeURIComponent(
      url.split('/')
        .pop()
        .split('?')[0]
    ).toLowerCase();

    return urlMap.get(name) || url;
  });

  createLoader(manager).load(
    mainUrl,

    gltf => {
      onLoaded(gltf);

      cleanup();
    },

    undefined,

    err => {
      cleanup();

      onError(err);
    }
  );
}

window.addEventListener(
  'dragover',

  e => {
    e.preventDefault();
  }
);

window.addEventListener(
  'drop',

  e => {
    e.preventDefault();

    if (e.dataTransfer?.files?.length) {
      loadFromFiles(
        e.dataTransfer.files
      );
    }
  }
);

// ==========================================
// RESIZE
// ==========================================

function resizeReader() {
    camera.aspect =
      window.innerWidth /
      window.innerHeight;

    camera.updateProjectionMatrix();
    invalidate();
    updateZoomClass();

    const dpi = getPixelRatio();
    if (!IS_MOBILE || renderer.getPixelRatio() !== dpi) renderer.setPixelRatio(dpi);
    if (!IS_MOBILE || canvas.width !== Math.floor(innerWidth*dpi) ||
        canvas.height !== Math.floor(innerHeight*dpi)) {
      renderer.setSize(window.innerWidth,window.innerHeight);
    }

    updateQuranCamera();

    if (currentView === 2 && compactReader()) {
      const view = VIEWS[2];
      if (flight) {
        flight.toPos.set(...view.pos);
        flight.toTarget.set(...view.target);
      } else {
        camera.position.set(...view.pos);
        controls.target.set(...view.target);
        controls.update();
      }
    }
    if (currentView === 3) {
      const pose = getPageZoomPose();
      if (flight) {
        flight.toPos.copy(pose.pos);
        flight.toTarget.copy(pose.target);
      } else {
        camera.position.copy(pose.pos);
        controls.target.copy(pose.target);
        controls.update();
      }
    }
}
let resizeFrame = 0;
function requestResize() {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    resizeReader();
  });
}
function syncVisibleArea() {
  const vp = window.visualViewport;
  const css = document.documentElement.style;
  css.setProperty('--visible-height', (vp?.height || window.innerHeight)+'px');
  css.setProperty('--keyboard-offset', (vp?.offsetTop || 0)+'px');
}
window.addEventListener('resize',requestResize);
window.addEventListener('resize',syncVisibleArea);
window.visualViewport?.addEventListener('resize',syncVisibleArea);
window.visualViewport?.addEventListener('scroll',syncVisibleArea);
syncVisibleArea();

// ==========================================
// INITIALIZE MULTILINGUAL INDEX
// ==========================================

updateIndexLabels();

loadQuranIndex(selectedLanguage);

// ==========================================
// RENDER LOOP
// ==========================================
// ==========================================
// ZOOM: MOVE CAMERA BACK FOR THE SUBTITLE
// ==========================================

const zoomSubtitleStyle = document.createElement('style');

zoomSubtitleStyle.textContent = `
  body.qp-zoom-sub #qp-subtitle {
    box-sizing: border-box;
    bottom: 12px;
    max-width: min(620px, calc(100vw - 24px));
    max-height: calc(var(--qp-space) - 20px);
    overflow-y: auto;
    padding: 10px 16px;
    font-size: 16px;
    line-height: 1.45;
    pointer-events: auto;
  }

  @media (max-width: 600px) {
    body.qp-zoom-sub #qp-subtitle {
      font-size: 13px;
    }
  }
`;

document.head.appendChild(zoomSubtitleStyle);

function subtitleSpace() {
  return THREE.MathUtils.clamp(window.innerHeight * 0.17, 110, 150);
}

function isSubtitleOn() {
  return Boolean(
    document
      .getElementById('qp-subtitle-btn')
      ?.classList.contains('active')
  );
}

function updateZoomClass() {
  document.body.style.setProperty('--qp-space', `${subtitleSpace()}px`);

  document.body.classList.toggle(
    'qp-zoom-sub',
    currentView === 3 && Boolean(pageZoomSide) && isSubtitleOn()
  );
}

function subtitleZoomPose() {
  const pose = basePageZoomPose();
  const quran = scene.getObjectByName('Interactive_Quran');

  if (!pageZoomSide || !quran || !isSubtitleOn()) return pose;

  const box = new THREE.Box3().setFromObject(quran);
  const probe = camera.clone();
  const point = new THREE.Vector3();

  const direction = pose.pos.clone().sub(pose.target).normalize();
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);

  // lowest point of the book must stay above the subtitle
  const wantedBottom = -1 + 2 * subtitleSpace() / window.innerHeight;

  let distance = pose.pos.distanceTo(pose.target);

  for (let step = 0; step < 30; step++) {
    let top = 0;

    for (let fix = 0; fix < 6; fix++) {
      probe.position
        .copy(pose.target)
        .addScaledVector(direction, distance);

      probe.lookAt(pose.target);
      probe.updateMatrixWorld(true);

      let bottom = Infinity;
      top = -Infinity;

      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          point.set(pose.target.x, y, z).project(probe);

          bottom = Math.min(bottom, point.y);
          top = Math.max(top, point.y);
        }
      }

      pose.target.z += (bottom - wantedBottom) * distance * tan;
    }

    if (top <= 1.) break;

    distance *= 1.03;
  }

  pose.pos.copy(pose.target).addScaledVector(direction, distance);

  return pose;
};

// subtitle switched on / off while already zoomed
document.addEventListener('click', e => {
  if (!e.target.closest?.('#qp-subtitle-btn')) return;

  updateZoomClass();

  if (currentView !== 3 || (!pageZoomSide && !compactReader())) return;

  const pose = getPageZoomPose();

  flight = {
    t: 0,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: pose.pos,
    toTarget: pose.target
  };
});
// ==========================================
// کج شدن دوربین و دنبال کردن خودکار صفحه
// ==========================================

const TILT_SIDE = 12;        // کجی به پهلو روی رایانه (درجه)
const TILT_SIDE_MOBILE = 8;  // کجی به پهلو روی موبایل
const TILT_FORWARD = 10;     // خم شدن از پایین صفحه

PAGE_ZOOM.left.angle = TILT_FORWARD;
PAGE_ZOOM.right.angle = TILT_FORWARD;

function getPageZoomPose() {
  if (compactReader()) {
    const quran = scene.getObjectByName('Interactive_Quran');
    if (quran) {
      const box = new THREE.Box3().setFromObject(quran);
      if (!box.isEmpty()) return responsivePose(box,pageZoomSide,quran);
    }
  }
  const pose = subtitleZoomPose();

  if (!pageZoomSide) return pose;

  const degrees =
    window.innerWidth <= 600 ? TILT_SIDE_MOBILE : TILT_SIDE;

  const sign = pageZoomSide === 'left' ? 1 : -1;

  const offset = pose.pos.clone().sub(pose.target);

  offset.applyAxisAngle(
    new THREE.Vector3(0, 0, 1),
    sign * THREE.MathUtils.degToRad(degrees)
  );

  pose.pos.copy(pose.target).add(offset);

  return pose;
};

// وقتی پخش روشن است، دوربین به صفحهٔ آیهٔ فعلی می‌رود
function followPageZoom(page) {
  if (currentView !== 3 || !pageZoomSide) return;

  // صفحه‌های فرد سمت راست و صفحه‌های زوج سمت چپ‌اند
  const side = Number(page) % 2 === 1 ? 'right' : 'left';

  if (side === pageZoomSide) return;

  pageZoomSide = side;

  const pose = getPageZoomPose();

  flight = {
    t: 0,
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: pose.pos,
    toTarget: pose.target
  };

  updatePageZoomButtons(3);
}

const UP_NORMAL = new THREE.Vector3(0, 1, 0);
const UP_BOOK = new THREE.Vector3(0, 0, 1);

// ==========================================
// پنهان کردن کادر ماژیک در حالت بزرگ‌نمایی
// ==========================================

const hideMarkerStyle = document.createElement('style');

hideMarkerStyle.textContent = `
  body.qp-zoomed #qp-highlighter {
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
`;

document.head.appendChild(hideMarkerStyle);

// ==========================================
// محدود کردن چرخش دوربین
// ==========================================

const LOOK_SIDE = 25; // نگاه به چپ و راست (درجه)
const LOOK_UP = 40;   // نگاه به سمت سقف (درجه)
const LOOK_VIEW = 2;  // همان حالتی که فهرست سوره‌ها دارد

// جابه‌جایی دوربین با کلیک راست یا دو انگشت، همیشه قفل است
controls.enablePan = false;

const initialLook = new THREE.Spherical().setFromVector3(
  new THREE.Vector3(...VIEWS[LOOK_VIEW].pos).sub(new THREE.Vector3(...VIEWS[LOOK_VIEW].target))
);
function applyLookLimits() {
  const free = currentView === LOOK_VIEW && !flight;

  controls.enableRotate = free;

  if (!free) {
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    return;
  }

  const start = initialLook;

  const side = THREE.MathUtils.degToRad(LOOK_SIDE);
  const up = THREE.MathUtils.degToRad(LOOK_UP);

  controls.minAzimuthAngle = start.theta - side;
  controls.maxAzimuthAngle = start.theta + side;

  controls.minPolarAngle = start.phi;
  controls.maxPolarAngle = start.phi + up;
}

// The close camera path lies above the book, with the mosque behind it.
// Render the surroundings at lower cost, then draw all paper at full reading
// resolution. The normal scene is used for distant views and shadow updates.
let mobileBook = null;
let backdropTexture = null;
const origin = new THREE.Vector2();
const savedViewport = new THREE.Vector4();
let backdrop = null;
function renderMobileReader() {
  const dpr = renderer.getPixelRatio();
  const scale = Math.min(1 / dpr, Math.sqrt(350000 / (canvas.width * canvas.height)));
  const w = Math.max(1, Math.floor(canvas.width * scale));
  const h = Math.max(1, Math.floor(canvas.height * scale));
  if (!backdropTexture || backdropTexture.image.width !== w || backdropTexture.image.height !== h) {
    backdropTexture?.dispose();
    backdropTexture = new THREE.FramebufferTexture(w,h);
    backdropTexture.magFilter = backdropTexture.minFilter = THREE.LinearFilter;
    if (!backdrop) {
      backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        uniforms: { image: { value: null } },
        depthWrite:false, toneMapped:false,
        vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
        fragmentShader: 'uniform sampler2D image; varying vec2 v; void main(){gl_FragColor=texture2D(image,v);}'
      }));
      backdrop.frustumCulled = false;
      backdrop.renderOrder = 100;
      backdrop.visible = false;
      scene.add(backdrop);
    }
    backdrop.material.uniforms.image.value = backdropTexture;
  }
  const background = scene.background;
  renderer.getViewport(savedViewport);
  try {
    mobileBook.visible = false;
    renderer.setViewport(0,0,(w+.01)/dpr,(h+.01)/dpr);
    renderer.render(scene,camera);
    renderer.copyFramebufferToTexture(origin,backdropTexture);
    renderer.setViewport(savedViewport);
    scene.background = null;
    currentModel.visible = false;
    mobileBook.visible = true;
    backdrop.visible = true;
    renderer.render(scene,camera);
  } finally {
    mobileBook.visible = true;
    currentModel.visible = true;
    backdrop.visible = false;
    scene.background = background;
    renderer.setViewport(savedViewport);
  }
}

let shadowElapsed = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.075);
  if (document.hidden) return;
  // Keep the last presented model frame until the overlay fades away.
  if (holdingIntro || (viewerIntro && !currentModel)) return;

  if (flight || mixer) invalidate();
  if (mixer) {
    mixer.update(dt);
    shadowElapsed += dt;
    // Explicit book/scene shadow requests still pass through immediately.
    if (!movingToBook || shadowElapsed >= 1 / 20) {
      renderer.shadowMap.needsUpdate = true;
      shadowElapsed = 0;
    }
  }

  if (book) {
    book.update(dt);
  }

  const wasMoving = movingToBook;
  updateFlight(dt);
  if (flight?.cinematic || (IS_MOBILE && flight && currentView === 3)) camera.lookAt(controls.target);
  else controls.update();
  if (wasMoving && !movingToBook && mixer) renderer.shadowMap.needsUpdate = true;

  // Changes from OrbitControls, texture downloads, turns and resize mark a frame dirty.
  if (!dirty) return;
  dirty = false;

  if (IS_MOBILE && flight && (flight.closePath || (!flight.cinematic && currentView === 3))
      && !mixer && !renderer.shadowMap.needsUpdate && mobileBook?.visible && currentModel?.visible) {
    renderMobileReader();
  } else {
    renderer.render(scene, camera);
  }
  if (viewerIntro && currentModel && currentModel.parent === scene) {
    viewerIntro.firstFrame();
    viewerIntro = null;
  }
});

// ==========================================
// ADD-ON: NATURAL ENVIRONMENT QUALITY
// ==========================================
import { installEnvironmentQuality } from './environment-quality.js';

installEnvironmentQuality({
  renderer,
  scene,
  sun,
  getModel: () => currentModel,
  getQuranMeshes: findQuranMesh,
  mobile: IS_MOBILE, lowMemory
});


// ==========================================
// ADD-ON: CINEMATIC SCROLL CAMERA
// Only transitions between the four existing views use this animation.
// Zoom, automatic page-follow, subtitle movement, and book logic
// continue to use the original flight implementation.
// ==========================================

const CINEMATIC_SCROLL = {
  minimumDuration: 1.45, // seconds: short camera transitions
  maximumDuration: 1.98, // seconds: long camera transitions
  longTravelDistance: 0.22,
  maxFrameDelta: 0.048  // avoid a large jump after a dropped frame
};

function cinematicEase(t) {
  // Smootherstep: velocity and acceleration are zero at both ends.
  // The camera accelerates gently, glides, then settles into the view.
  t = THREE.MathUtils.clamp(t, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function cinematicLookDirection(pos, target, fallback) {
  const direction = target.clone().sub(pos);
  return direction.lengthSq() > 1e-16
    ? direction.normalize()
    : fallback.clone();
}

function flyTo(index) {
  const previousFlight = flight;
  beginViewFlight(index);
  if (!flight || flight === previousFlight) return;

  const fallback = camera.getWorldDirection(new THREE.Vector3());
  const fromDirection = cinematicLookDirection(
    flight.fromPos, flight.fromTarget, fallback
  );
  const initialDistance = Math.max(
    controls.minDistance,
    flight.fromPos.distanceTo(flight.fromTarget),
    1e-6
  );
  const travel = flight.fromPos.distanceTo(flight.toPos);
  const duration = THREE.MathUtils.lerp(
    CINEMATIC_SCROLL.minimumDuration,
    CINEMATIC_SCROLL.maximumDuration,
    THREE.MathUtils.clamp(travel / CINEMATIC_SCROLL.longTravelDistance, 0, 1)
  );

  flight.cinematic = {
    duration,
    fromDirection,
    toDirection: new THREE.Vector3(),
    frameTime: 0,
    initialDistance,
    fromUp: camera.up.clone().normalize(),
    toUp: (index === 3 ? UP_BOOK : UP_NORMAL).clone(),
    rotation: new THREE.Quaternion(),
    partialRotation: new THREE.Quaternion(),
    direction: new THREE.Vector3(),
    settledPos: new THREE.Vector3(),
    identity: new THREE.Quaternion()
  };
};

function updateFlight(dt) {
  if (!flight?.cinematic) {
    updateZoomFlight(dt);
    camera.up.lerp(currentView === 3 ? UP_BOOK : UP_NORMAL, 1 - Math.exp(-6 * dt)).normalize();
    applyLookLimits();
    return;
  }

  const active = flight;
  const motion = active.cinematic;
  const safeDt = Math.min(
    Math.max(Number.isFinite(dt) ? dt : 0, 0),
    CINEMATIC_SCROLL.maxFrameDelta
  );

  // Filter isolated slow frames while following sustained refresh-rate changes.
  let step = safeDt;
  if (movingToBook && safeDt > 0) {
    if (!motion.frameTime) motion.frameTime = Math.min(safeDt, 1 / 60);
    motion.frameTime += (safeDt - motion.frameTime) * 0.32;
    step = motion.frameTime;
  }
  active.t = Math.min(active.t + step / motion.duration, 1);
  const eased = cinematicEase(active.t);

  // The third view has a very short camera-to-target distance. Interpolating
  // a raw target position used to make its look angle change too abruptly.
  // Interpolate the LOOK DIRECTION separately using quaternion rotation.
  // Keep each original endpoint, including automatically calculated book poses.
  const toDirection = motion.toDirection.subVectors(active.toTarget, active.toPos);
  if (toDirection.lengthSq() > 1e-16) toDirection.normalize();
  else toDirection.copy(motion.fromDirection);

  motion.rotation.setFromUnitVectors(motion.fromDirection, toDirection);
  motion.partialRotation.slerpQuaternions(
    motion.identity, motion.rotation, eased
  );
  motion.direction.copy(motion.fromDirection)
    .applyQuaternion(motion.partialRotation).normalize();

  // Honor OrbitControls' original minimum distance. View 3's near-zero
  // target distance is converted to the same settled position OrbitControls
  // would produce itself, avoiding a min-distance jump at the end.
  const endDistance = Math.max(
    controls.minDistance,
    active.toPos.distanceTo(active.toTarget),
    1e-6
  );

  motion.settledPos.copy(active.toTarget)
    .addScaledVector(toDirection, -endDistance);

  camera.position.lerpVectors(
    active.fromPos, motion.settledPos, eased
  );

  // Geometric distance interpolation gives a gentle, continuous look target
  // even when transitioning between a distant view and a close book view.
  const distance = Math.exp(THREE.MathUtils.lerp(
    Math.log(motion.initialDistance),
    Math.log(endDistance),
    eased
  ));

  controls.target.copy(camera.position)
    .addScaledVector(motion.direction, distance);

  // Synchronize the change of camera up-vector with the cinematic motion
  // instead of rolling towards the overhead view immediately.
  camera.up.lerpVectors(motion.fromUp, motion.toUp, eased).normalize();

  if (active.t >= 1) {
    camera.position.copy(motion.settledPos);
    controls.target.copy(active.toTarget);
    camera.up.copy(motion.toUp);

    flight = null;

    // Preserve original wheel protection and all original view UI events.
    lastWheel = performance.now();
    updateMenus(currentView);
  }

  applyLookLimits();
};

// Voluntary support. Keep this UI independent of playback and WebGL.
(() => {
  const copy = {
    en: ['Support Quran 3D','Support Quran 3D','Help keep Quran 3D free for everyone. Your voluntary support helps cover hosting, maintenance and improvements to the site.','May Allah reward your kindness.','Support us','Close','Opens in a new tab'],
    tr: ['Quran 3D’ye destek ol','Quran 3D’ye destek ol','Quran 3D’nin herkes için ücretsiz kalmasına yardımcı olun. Gönüllü desteğinizle sitenin barındırma, bakım ve geliştirme giderlerini karşılayabiliriz.','Allah razı olsun.','Destek ol','Kapat','Yeni sekmede açılır'],
    ru: ['Поддержать Quran 3D','Поддержите Quran 3D','Помогите сохранить бесплатный доступ к Quran 3D для всех. Ваша добровольная поддержка помогает оплачивать хостинг, обслуживание и развитие сайта.','Пусть Аллах вознаградит вас за доброту.','Поддержать','Закрыть','Откроется в новой вкладке'],
    es: ['Apoya Quran 3D','Apoya Quran 3D','Ayúdanos a mantener Quran 3D gratis para todos. Tu aportación voluntaria ayuda a cubrir los gastos de alojamiento, mantenimiento y mejora del sitio.','Que Alá recompense tu generosidad.','Apóyanos','Cerrar','Se abre en otra pestaña'],
    id: ['Dukung Quran 3D','Dukung Quran 3D','Bantu kami menjaga agar Quran 3D tetap gratis untuk semua orang. Dukungan sukarela Anda membantu membiayai hosting, pemeliharaan, dan pengembangan situs.','Semoga Allah membalas kebaikan Anda.','Dukung kami','Tutup','Dibuka di tab baru'],
    bn: ['Quran 3D-কে সহায়তা করুন','Quran 3D-কে সহায়তা করুন','সবার জন্য Quran 3D বিনামূল্যে রাখতে আমাদের সহায়তা করুন। আপনার স্বেচ্ছা অনুদান সাইটের হোস্টিং, রক্ষণাবেক্ষণ ও উন্নয়নের খরচ মেটাতে সাহায্য করে।','আল্লাহ আপনাকে উত্তম প্রতিদান দিন।','সহায়তা করুন','বন্ধ করুন','নতুন ট্যাবে খুলবে'],
    fr: ['Soutenir Quran 3D','Soutenir Quran 3D','Aidez-nous à garder Quran 3D gratuit pour tous. Votre contribution volontaire aide à financer l’hébergement, la maintenance et les améliorations du site.','Qu’Allah récompense votre générosité.','Nous soutenir','Fermer','Ouverture dans un nouvel onglet'],
    de: ['Quran 3D unterstützen','Quran 3D unterstützen','Hilf uns, Quran 3D für alle kostenlos zu halten. Dein freiwilliger Beitrag hilft uns, Hosting, Wartung und die Weiterentwicklung der Website zu finanzieren.','Möge Allah deine Großzügigkeit belohnen.','Jetzt unterstützen','Schließen','Öffnet sich in einem neuen Tab']
  };
  const style = document.createElement('style');
  style.textContent = `
    #q3-support[hidden],#q3-gift:not([open]){display:none}
    #q3-support,#q3-gift{color:#fffcf2;font:15px/1.5 Arial,sans-serif;direction:ltr;box-sizing:border-box}
    #q3-support{position:fixed;z-index:9998;top:35px;left:35px;display:inline-flex;align-items:center;justify-content:center;
      gap:11px;min-height:55px;padding:10px 20px;cursor:pointer;touch-action:manipulation;letter-spacing:.2px;
      background:rgba(15,45,36,.97);border:1px solid #c2a569;border-radius:10px;box-shadow:0 6px 22px #041c193b}
    #q3-support svg{
      color:#f6cc73;width:21px;height:21px;flex:none;overflow:visible;
      fill:currentColor;stroke-width:1.2;transform-origin:50% 50%;
      filter:drop-shadow(0 0 3px rgba(255,196,76,.48));
      animation:q3-heart 1.12s ease-in-out infinite
    }
    @keyframes q3-heart{
      0%,52%,100%{transform:scale(1)}
      7%{transform:scale(.95)}
      15%{transform:scale(1.32)}
      24%{transform:scale(.98)}
      33%{transform:scale(1.19)}
      44%{transform:scale(.99)}
    }
    @media(max-width:1024px),(any-pointer:coarse){
      #q3-support svg{width:22px;height:22px}
    }
    #q3-gift{position:fixed;inset:0;margin:auto;border:1px solid #c9aa68;padding:0;border-radius:22px;
      width:min(412px,calc(100vw - 32px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));
      max-width:none;max-height:calc(100vh - 36px);max-height:calc(100dvh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));
      overflow-y:auto;overscroll-behavior:contain;text-align:center;box-shadow:0 18px 65px #0007;
      background:radial-gradient(ellipse at top,#20523f,#0e3028 60%,#09251f);color-scheme:dark}
    #q3-gift::backdrop{background:rgba(2,15,13,.66);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}
    #q3-gift section{padding:30px clamp(18px,6vw,34px) 24px}
    #q3-gift button{position:sticky;display:block;top:6px;margin:6px 6px -50px auto;width:44px;height:44px;border:0;
      background:#15392f;color:#f7d995;font:26px/1 Arial;border-radius:50%;cursor:pointer}
    #q3-gift .q3-mark{display:flex;align-items:center;justify-content:center;gap:14px;color:#efcf88}
    #q3-gift .q3-mark:before,#q3-gift .q3-mark:after{content:"";height:1px;width:48px;background:linear-gradient(to right,transparent,#d9b96d)}
    #q3-gift .q3-mark:after{transform:rotate(180deg)}
    #q3-gift h2{font:normal clamp(23px,6vw,30px)/1.2 Georgia,serif;color:#f6dda0;margin:16px 0 14px;text-wrap:balance}
    #q3-gift p{line-height:1.6;margin:0;text-wrap:pretty}
    #q3-gift p+p{color:#e9d6a8;margin:12px 0 22px;font-size:14px}
    #q3-gift a{display:flex;align-items:center;justify-content:center;gap:10px;min-height:50px;border-radius:12px;
      background:linear-gradient(110deg,#f7dfa4,#dbb86f);color:#102f27;text-decoration:none;font-weight:700;padding:8px}
    #q3-gift small{display:block;margin-top:12px;color:#cfdfd6;font-size:12px}
    #q3-support:focus-visible,#q3-gift :focus-visible{outline:2px solid #ffe2a0;outline-offset:3px}
    @media(hover:hover){#q3-support:hover{background:#20503e}#q3-gift a:hover{filter:brightness(1.08)}}
    @media(max-width:1024px),(any-pointer:coarse){
      #q3-support{top:auto;bottom:calc(18px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);
        width:max-content;max-width:calc(100vw - 36px);min-height:46px;font-size:14px;padding:10px 18px;border-radius:24px}
      #quran-language-container.open ~ #q3-support{visibility:hidden}
    }
    @media(max-height:510px){
      #q3-gift section{padding:17px 22px 15px}
      #q3-gift .q3-mark{display:none}
      #q3-gift h2{font-size:21px;margin:0 28px 9px}
      #q3-gift p{font-size:14px;line-height:1.4}
      #q3-gift p+p{margin:8px 0 12px}
      #q3-gift a{min-height:44px}
      #q3-gift small{margin-top:7px}
      #q3-support{bottom:calc(8px + env(safe-area-inset-bottom,0px))}
    }
    @media(prefers-reduced-motion:reduce){#q3-support svg{animation:none}}
  `;
  document.head.append(style);
  const heart = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 21C9 18 2 13.6 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5.6-7 10-10 13Z"/></svg>';
  const trigger = document.createElement('button');
  trigger.type='button';
  trigger.id='q3-support';
  trigger.hidden=true;
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-controls','q3-gift');
  trigger.innerHTML=heart+'<span></span>';
  const dialog=document.createElement('dialog');
  dialog.id='q3-gift';
  dialog.setAttribute('aria-labelledby','q3-title');
  dialog.setAttribute('aria-describedby','q3-message');
  dialog.innerHTML=`<button type="button" autofocus>×</button><section>
    <div class="q3-mark">${heart}</div><h2 id="q3-title"></h2>
    <p id="q3-message"></p><p></p>
    <a href="https://buymeacoffee.com/Morteza.shabani" target="_blank" rel="noopener noreferrer" aria-describedby="q3-destination">
      <span></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>
    </a><small id="q3-destination"></small></section>`;
  document.body.append(trigger,dialog);
  const get=selector=>dialog.querySelector(selector);
  function translate(code){
    const t=copy[code] || copy.en;
    trigger.lang=dialog.lang=copy[code]?code:'en';
    trigger.querySelector('span').textContent=t[0];
    get('h2').textContent=t[1];
    get('p').textContent=t[2];
    get('p+p').textContent=t[3];
    get('a span').textContent=t[4];
    get('button').setAttribute('aria-label',t[5]);
    get('small').textContent='Buy Me a Coffee · '+t[6];
  }
  function display(index){
    trigger.hidden=index!==1;
    if(trigger.hidden && dialog.open) dialog.close();
  }
  translate(selectedLanguage);
  display(languageContainer.classList.contains('visible') ? 1 : -1);
  window.addEventListener('quranLanguageChanged',e=>translate(e.detail.language));
  window.addEventListener('quranViewChanged',e=>display(e.detail.index));
  trigger.addEventListener('click',()=>{
    closeLanguageDropdown();
    dialog.showModal();
    dialog.scrollTop=0;
  });
  get('button').onclick=()=>dialog.close();
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>{
    if(!trigger.hidden)trigger.focus({preventScroll:true});
  });
})();


// Mobile menu feedback
;(() => {
  const mobile = matchMedia('(max-width: 1024px), (any-pointer: coarse)');
  const items = '.quran-language-option, .quran-index-row, .quran-index-verse';
  let current = null;

  function mark(item) {
    if (item === current) return;
    current?.classList.remove('q3-over');
    current = item;
    current?.classList.add('q3-over');
  }

  function clear() { mark(null); }

  function show(e) {
    if (mobile.matches && e.isPrimary) mark(e.target.closest(items));
  }

  document.addEventListener('pointerover', show, true);
  document.addEventListener('pointerdown', show, true);
  document.addEventListener('pointerout', e => {
    if (current && !current.contains(e.relatedTarget)) clear();
  }, true);
  document.addEventListener('pointerup', clear, true);
  document.addEventListener('pointercancel', clear, true);
  document.addEventListener('scroll', clear, true);
  window.addEventListener('blur', clear);
  mobile.addEventListener('change', clear);
})();
