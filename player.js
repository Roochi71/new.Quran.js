;
// ==========================================
// QURAN PLAYER - SCROLL 3 CONTROLS
// play / pause, volume, speed, highlighter, subtitle
// ==========================================

const TRANSLATION_IDS = {
  en: 131,
  tr: 77,
  ru: 45,
  es: 83,
  id: 33,
  bn: 161,
  fr: 136,
  de: 27
};

const RECITER_FOLDER = 'Alafasy_128kbps';

const SPEEDS = [1, 1.5];

const VOLUMES = [0.25, 0.5, 0.75, 1];

const MAX_CHAPTER = 114;

const PER_PAGE = 50;

// the top view of the book (scroll 3)
const PLAYER_VIEW_INDEX = 3;

// ==========================================
// STATE
// ==========================================

const state = {
  lang: 'en',
  chapter: 1,
  verse: 1,
  active: false,
  playing: false,
  speed: 1,
  volumeLevel: 4,
  color: 'green',
  visible: false,
  token: 0,
  loadedKey: null,
  current: null,
  subtitleOn: false,
  subtitleText: '',
  subtitleToken: 0,
  subtitleStatus: ''
};

const audio = new Audio();

audio.preload = 'auto';

// a single reusable element for pre-loading the next verse
const preloader = new Audio();

preloader.preload = 'auto';

// ==========================================
// STYLES
// ==========================================

const playerStyle = document.createElement('style');

playerStyle.textContent = `
  #qp-side,
  #qp-highlighter,
  #qp-subtitle {
    position: fixed;
    z-index: 9999;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 0.4s ease,
      transform 0.4s ease,
      visibility 0.4s ease;
    font-family: Arial, sans-serif;
    direction: ltr;
  }

  #qp-side {
    right: 35px;
    top: 50%;
    width: 90px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    transform: translateY(calc(-50% + 12px));
  }

  #qp-highlighter {
    top: 35px;
    left: 50%;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 20px;
    color: #ffffff;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    transform: translate(-50%, -12px);
  }

  #qp-subtitle {
    bottom: 40px;
    left: 50%;
    max-width: min(760px, 70vw);
    max-height: 28vh;
    overflow: hidden;
    padding: 14px 22px;
    color: #f5f2e9;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-size: 18px;
    line-height: 1.55;
    text-align: center;
    transform: translate(-50%, 12px);
  }

  #qp-subtitle:not(.has-text) {
    display: none;
  }

  #qp-side.visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(-50%);
  }

  #qp-highlighter.visible,
  #qp-subtitle.visible {
    opacity: 1;
    visibility: visible;
    transform: translate(-50%, 0);
  }

  #qp-highlighter.visible {
    pointer-events: auto;
  }

  #qp-play {
    width: 90px;
    height: 90px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    color: #d4b777;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 50%;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    cursor: pointer;
    transition: background 0.2s ease;
  }

  #qp-play:hover {
    background: rgba(26, 60, 47, 0.98);
  }

  #qp-play svg {
    width: 38px;
    height: 38px;
  }

  #qp-play .qp-icon-pause {
    display: none;
  }

  #qp-play.playing .qp-icon-play {
    display: none;
  }

  #qp-play.playing .qp-icon-pause {
    display: block;
  }

  #qp-volume {
    width: 90px;
    height: 58px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: #d4b777;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
  }

  #qp-volume svg {
    width: 26px;
    height: 22px;
    flex-shrink: 0;
  }

  .qp-wave {
    opacity: 1;
    transition: opacity 0.2s ease;
  }

  .qp-wave.off {
    opacity: 0;
  }

  #qp-volume-bars {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 28px;
  }

  .qp-bar {
    width: 7px;
    padding: 0;
    border: none;
    border-radius: 2px;
    background: rgba(255,255,255,0.25);
    cursor: pointer;
    transition: background 0.2s ease;
  }

  .qp-bar:nth-child(1) { height: 9px; }
  .qp-bar:nth-child(2) { height: 15px; }
  .qp-bar:nth-child(3) { height: 21px; }
  .qp-bar:nth-child(4) { height: 28px; }

  .qp-bar.active {
    background: #d4b777;
  }

  #qp-speeds {
    width: 90px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .qp-speed {
    height: 40px;
    color: #f5f2e9;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease;
  }

  .qp-speed:hover {
    background: rgba(26, 60, 47, 0.98);
  }

  .qp-speed.active {
    color: #18301f;
    background: #d4b777;
  }

  #qp-subtitle-btn {
    width: 90px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 0;
    color: #f5f2e9;
    background: rgba(18, 43, 34, 0.94);
    border: 1px solid rgba(194, 165, 105, 0.7);
    border-radius: 10px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 30px rgba(0,0,0,0.18);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease;
  }

  #qp-subtitle-btn:hover {
    background: rgba(26, 60, 47, 0.98);
  }

  #qp-subtitle-btn svg {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  #qp-subtitle-btn.active {
    color: #18301f;
    background: #d4b777;
  }

  .qp-highlighter-label {
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0.4px;
  }

  .qp-dot {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 2px solid transparent;
    border-radius: 50%;
    cursor: pointer;
    transition: border-color 0.2s ease, transform 0.2s ease;
  }

  .qp-dot:hover {
    transform: scale(1.1);
  }

  .qp-dot.qp-black {
    background: #000000;
    box-shadow: 0 0 0 1px rgba(255,255,255,0.35);
  }

  .qp-dot.qp-green {
    background: #228b54;
  }

  .qp-dot.active {
    border-color: #d4b777;
    box-shadow: 0 0 0 2px #d4b777;
  }

  @media (max-width: 600px) {
    #qp-side {
      right: 12px;
      width: 70px;
      gap: 10px;
    }

    #qp-play {
      width: 70px;
      height: 70px;
    }

    #qp-play svg {
      width: 30px;
      height: 30px;
    }

    #qp-volume,
    #qp-speeds,
    #qp-subtitle-btn {
      width: 70px;
    }

    #qp-subtitle-btn {
      font-size: 11px;
      gap: 4px;
    }

    #qp-subtitle-btn svg {
      width: 16px;
      height: 16px;
    }

    #qp-highlighter {
      top: 80px;
      padding: 8px 14px;
      gap: 10px;
    }

    #qp-subtitle {
      bottom: 20px;
      max-width: calc(100vw - 100px);
      font-size: 15px;
      padding: 10px 14px;
    }
  }
`;

playerStyle.textContent += `
  #qp-subtitle-btn { flex-direction:column; gap:2px; min-height:48px; height:auto; padding:4px 2px; }
  #qp-subtitle-btn svg { width:17px; height:17px; }
  #qp-subtitle-btn span { max-width:100%; line-height:1.2; overflow-wrap:anywhere; }
  .quran-page-zoom[id] { max-width:clamp(105px,14vw,164px); white-space:normal; line-height:1.3; }
  @media (max-width:600px) {
    .quran-page-zoom[id] { max-width: min(95px, calc(50vw - 49px)); padding:7px 4px; overflow-wrap:anywhere; }
    #qp-subtitle-btn span {font-size:10.5px;}
    #qp-highlighter {max-width:96vw;}
  }
`;
document.head.appendChild(playerStyle);

// ==========================================
// CREATE UI
// ==========================================

const sideBox = document.createElement('div');

sideBox.id = 'qp-side';

sideBox.innerHTML = `
  <button id="qp-play" type="button" aria-label="Play">
    <svg class="qp-icon-play" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5v14l11-7z"/>
    </svg>

    <svg class="qp-icon-pause" viewBox="0 0 24 24" fill="currentColor">
      <path d="M6 5h4v14H6zM14 5h4v14h-4z"/>
    </svg>
  </button>

  <div id="qp-volume">
    <svg
      viewBox="0 0 28 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M11 5L6 9H2v6h4l5 4V5z"/>

      <path class="qp-wave" data-wave="1" d="M14.5 9.5a3.5 3.5 0 0 1 0 5"/>
      <path class="qp-wave" data-wave="2" d="M17 7.5a6.5 6.5 0 0 1 0 9"/>
      <path class="qp-wave" data-wave="3" d="M19.5 5.5a9.5 9.5 0 0 1 0 13"/>
      <path class="qp-wave" data-wave="4" d="M22 3.5a12.5 12.5 0 0 1 0 17"/>
    </svg>

    <div id="qp-volume-bars">
      <button class="qp-bar" type="button" data-level="1" aria-label="Volume 1"></button>
      <button class="qp-bar" type="button" data-level="2" aria-label="Volume 2"></button>
      <button class="qp-bar" type="button" data-level="3" aria-label="Volume 3"></button>
      <button class="qp-bar" type="button" data-level="4" aria-label="Volume 4"></button>
    </div>
  </div>

  <div id="qp-speeds">
    <button class="qp-speed" type="button" data-speed="1">1x</button>
    <button class="qp-speed" type="button" data-speed="1.5">1.5x</button>
  </div>

  <button id="qp-subtitle-btn" type="button" aria-pressed="false" aria-label="Subtitle">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="5" width="19" height="14" rx="2.5"/>
      <path d="M6.5 11h4M13.5 11h4M6.5 15h7M16 15h1.5"/>
    </svg>
    <span>Subtitle</span>
  </button>
`;

const highlighterBox = document.createElement('div');

highlighterBox.id = 'qp-highlighter';

highlighterBox.innerHTML = `
  <span class="qp-highlighter-label">Highlighter</span>

  <button class="qp-dot qp-black" type="button" data-color="black" aria-label="Black"></button>

  <button class="qp-dot qp-green" type="button" data-color="green" aria-label="Green"></button>
`;

const subtitleBox = document.createElement('div');

subtitleBox.id = 'qp-subtitle';

document.body.append(
  sideBox,
  highlighterBox,
  subtitleBox
);

const playButton =
  document.getElementById('qp-play');

const volumeBars =
  sideBox.querySelectorAll('.qp-bar');

const volumeWaves =
  sideBox.querySelectorAll('.qp-wave');

const speedButtons =
  sideBox.querySelectorAll('.qp-speed');

const colorButtons =
  highlighterBox.querySelectorAll('.qp-dot');

const subtitleButton =
  document.getElementById('qp-subtitle-btn');

// ==========================================
// UI HELPERS
// ==========================================

// Book controls share the language already selected in the language menu.
const bookLabels = {
  en: ['Zoom Left','Zoom Right','Subtitle','Highlighter','Play','Pause','Volume','Playback speed','Black','Green','Previous view','Next view','Translation unavailable'],
  tr: ['Solu büyüt','Sağı büyüt','Altyazı','Vurgulayıcı','Oynat','Duraklat','Ses düzeyi','Oynatma hızı','Siyah','Yeşil','Önceki görünüm','Sonraki görünüm','Çeviri kullanılamıyor'],
  ru: ['Увеличить слева','Увеличить справа','Субтитры','Маркер','Воспроизвести','Пауза','Громкость','Скорость воспроизведения','Чёрный','Зелёный','Предыдущий вид','Следующий вид','Перевод недоступен'],
  es: ['Ampliar izquierda','Ampliar derecha','Subtítulos','Resaltador','Reproducir','Pausar','Volumen','Velocidad de reproducción','Negro','Verde','Vista anterior','Vista siguiente','Traducción no disponible'],
  id: ['Perbesar kiri','Perbesar kanan','Takarir','Penanda','Putar','Jeda','Volume','Kecepatan putar','Hitam','Hijau','Tampilan sebelumnya','Tampilan berikutnya','Terjemahan tidak tersedia'],
  bn: ['বাম পৃষ্ঠা বড় করুন','ডান পৃষ্ঠা বড় করুন','সাবটাইটেল','হাইলাইটার','চালু করুন','বিরতি দিন','শব্দের মাত্রা','প্লেব্যাকের গতি','কালো','সবুজ','আগের দৃশ্য','পরের দৃশ্য','অনুবাদ পাওয়া যাচ্ছে না'],
  fr: ['Zoom à gauche','Zoom à droite','Sous-titres','Surligneur','Lire','Pause','Volume','Vitesse de lecture','Noir','Vert','Vue précédente','Vue suivante','Traduction indisponible'],
  de: ['Links vergrößern','Rechts vergrößern','Untertitel','Textmarker','Abspielen','Pausieren','Lautstärke','Wiedergabegeschwindigkeit','Schwarz','Grün','Vorherige Ansicht','Nächste Ansicht','Übersetzung nicht verfügbar']
};
function controlText() {
  const [left,right,subtitle,marker,play,pause,volume,speed,black,green,previous,next,error] =
    bookLabels[state.lang] || bookLabels.en;
  return {left,right,subtitle,marker,play,pause,volume,speed,black,green,previous,next,error};
}
function labelControl(element, text) {
  if (!element) return;
  element.setAttribute('aria-label',text);
  element.title = text;
}
function localizeBookControls() {
  const t = controlText();
  document.documentElement.lang = state.lang;
  for (const [side,text] of [['left',t.left],['right',t.right]]) {
    const button = document.getElementById('quran-zoom-' + side);
    if (button) {
      button.textContent = text;
      labelControl(button,text);
    }
  }
  labelControl(document.getElementById('quran-view-up'),t.previous);
  labelControl(document.getElementById('quran-view-down'),t.next);
  subtitleButton.querySelector('span').textContent = t.subtitle;
  labelControl(subtitleButton,t.subtitle);
  highlighterBox.querySelector('.qp-highlighter-label').textContent = t.marker;
  colorButtons.forEach(button => labelControl(button,t[button.dataset.color]));
  volumeBars.forEach(bar => labelControl(bar,t.volume + ' ' +
    Number(VOLUMES[Number(bar.dataset.level)-1]).toLocaleString(state.lang,{style:'percent'})));
  speedButtons.forEach(button => {
    const value = Number(button.dataset.speed).toLocaleString(state.lang) + '×';
    button.textContent = value;
    labelControl(button,t.speed + ' ' + value);
  });
  updatePlayButton();
}

function updatePlayButton() {
  playButton.classList.toggle(
    'playing',
    state.playing
  );

  const t = controlText();
  labelControl(playButton, state.playing ? t.pause : t.play);
}

function updateVolumeUI() {
  volumeBars.forEach(bar => {
    bar.classList.toggle(
      'active',
      Number(bar.dataset.level) <= state.volumeLevel
    );
  });

  // one line in front of the speaker icon
  // disappears for each bar that is removed

  volumeWaves.forEach(wave => {
    wave.classList.toggle(
      'off',
      Number(wave.dataset.wave) > state.volumeLevel
    );
  });
}

function updateSpeedUI() {
  speedButtons.forEach(button => {
    button.classList.toggle(
      'active',
      Number(button.dataset.speed) === state.speed
    );
  });
}

function updateColorUI() {
  colorButtons.forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.color === state.color
    );
  });
}

// The translation is always remembered, but it is only
// shown while the Subtitle button is switched on.
function setSubtitle(text) {
  state.subtitleText = text || '';

  renderSubtitle();
}

function renderSubtitle() {
  const status =
    state.subtitleStatus === 'loading'
      ? '…'
      : state.subtitleStatus === 'error'
        ? controlText().error
        : '';

  const shown = state.subtitleOn
    ? (state.subtitleText || status)
    : '';

  subtitleBox.textContent = shown;

  subtitleBox.classList.toggle(
    'has-text',
    Boolean(shown)
  );
}

function updateSubtitleUI() {
  subtitleButton.classList.toggle(
    'active',
    state.subtitleOn
  );

  subtitleButton.setAttribute(
    'aria-pressed',
    String(state.subtitleOn)
  );
}

// Loads the translation of the current verse in the
// language the user picked in the language menu.
async function refreshSubtitle() {
  const token = ++state.subtitleToken;

  state.subtitleStatus = 'loading';

  renderSubtitle();

  const text = await getTranslation(
    state.chapter,
    state.verse,
    state.lang
  );

  if (token !== state.subtitleToken) return;

  state.subtitleStatus = text ? '' : 'error';

  setSubtitle(text);
}

// ==========================================
// QURAN DATA (translation + page of verse)
// ==========================================

const chunkCache = new Map();

// Verse counts in the Hafs numbering used by the viewer. Available offline.
const counts = [
  7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,
  14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,
  29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,
  11,8,3,9,5,4,7,3,6,3,5,4,5,6
];
const totals = new Map(counts.map((n,i) => [i+1,n]));
function cacheEntry(cache, key, value, limit) {
  cache.set(key, value);
  if (cache.size > limit) cache.delete(cache.keys().next().value);
}

function cleanText(html) {
  return String(html || '')
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function versesURL(chapter, lang, index) {
  const id =
    TRANSLATION_IDS[lang] || TRANSLATION_IDS.en;

  return (
    `https://api.quran.com/api/v4/verses/by_chapter/${chapter}` +
    `?words=false&translations=${id}&fields=page_number` +
    `&per_page=${PER_PAGE}&page=${index}&mushaf=2`
  );
}

function fetchChunk(chapter, lang, index) {
  const key = `${chapter}|${lang}|${index}`;

  if (!chunkCache.has(key)) {
    const promise = fetch(
      versesURL(chapter, lang, index)
    )
      .then(response => {
        if (!response.ok) {
          throw new Error(
            'HTTP ' + response.status
          );
        }

        return response.json();
      })
      .then(data => {
        const map = new Map();

        for (const verse of data.verses || []) {
          const number =
            verse.verse_number ||
            Number(verse.verse_key.split(':')[1]);

          map.set(number, {
            key: verse.verse_key,
            page: verse.page_number,
            text: cleanText(
              verse.translations?.[0]?.text
            )
          });
        }

        return map;
      })
      .catch(error => {
        console.error(
          'Quran player data error:',
          error
        );

        if (chunkCache.get(key) === promise) chunkCache.delete(key);

        return null;
      });

    cacheEntry(chunkCache, key, promise, 16);
  }

  return chunkCache.get(key);
}

async function getVerse(chapter, verse, lang) {
  const map = await fetchChunk(
    chapter,
    lang,
    Math.ceil(verse / PER_PAGE)
  );

  return map?.get(verse) || null;
}

// ------------------------------------------
// Translation with a second source as backup
// ------------------------------------------

const FALLBACK_EDITIONS = {
  en: 'en.sahih',
  tr: 'tr.diyanet',
  ru: 'ru.kuliev',
  es: 'es.cortes',
  id: 'id.indonesian',
  bn: 'bn.bengali',
  fr: 'fr.hamidullah',
  de: 'de.bubenheim'
};

const fallbackTextCache = new Map();

async function fetchFallbackText(chapter, verse, lang) {
  const edition =
    FALLBACK_EDITIONS[lang] || FALLBACK_EDITIONS.en;

  const key = `${chapter}:${verse}|${edition}`;

  if (fallbackTextCache.has(key)) {
    return fallbackTextCache.get(key);
  }

  try {
    const response = await fetch(
      `https://api.alquran.cloud/v1/ayah/${chapter}:${verse}/${edition}`
    );

    if (!response.ok) {
      throw new Error('HTTP ' + response.status);
    }

    const json = await response.json();

    const text = cleanText(json?.data?.text);

    if (text) {
      cacheEntry(fallbackTextCache, key, text, 150);
    }

    return text;

  } catch (error) {
    console.error('Translation fallback error:', error);

    return '';
  }
}

// Translation of one verse in the chosen language.
// First quran.com, then alquran.cloud if that fails.
async function getTranslation(chapter, verse, lang) {
  const info = await getVerse(chapter, verse, lang);

  if (info?.text) return info.text;

  return fetchFallbackText(chapter, verse, lang);
}

// ==========================================
// AUDIO
// ==========================================

function audioURLs(chapter, verse) {
  const name =
    String(chapter).padStart(3, '0') +
    String(verse).padStart(3, '0');

  return [
    `https://everyayah.com/data/${RECITER_FOLDER}/${name}.mp3`,
    `https://verses.quran.com/Alafasy/mp3/${name}.mp3`
  ];
}

function applyAudioSettings() {
  audio.defaultPlaybackRate = state.speed;

  audio.playbackRate = state.speed;

  audio.volume = VOLUMES[state.volumeLevel - 1];
}

// A pause or a new selection invalidates both the error event and play promise.
let audioGeneration = 0;
function playSource(chapter, verse, resume = false) {
  const generation = ++audioGeneration;
  const key = chapter + ':' + verse;
  const urls = audioURLs(chapter, verse);
  function attempt(index, keepPosition) {
    if (!state.playing || generation !== audioGeneration) return;
    let failed = false;
    function fail(error) {
      if (failed || !state.playing || generation !== audioGeneration ||
          state.loadedKey !== key) return;
      failed = true;
      if (index + 1 < urls.length && error?.name !== 'NotAllowedError') {
        attempt(index + 1, false);
      } else {
        state.loadedKey = null;
        pausePlayback();
      }
    }
    audio.onerror = fail;
    if (!keepPosition) audio.src = urls[index];
    applyAudioSettings();
    audio.play().catch(fail);
  }
  attempt(resume && audio.src === urls[1] ? 1 : 0, resume);
}

function prefetchNext(chapter, verse) {
  const total = totals.get(chapter);

  const nextChapter =
    total && verse >= total
      ? chapter + 1
      : chapter;

  const nextVerse =
    nextChapter !== chapter
      ? 1
      : verse + 1;

  if (nextChapter > MAX_CHAPTER) return;

  getVerse(nextChapter, nextVerse, state.lang);

  // reuse the same element instead of creating a new one every verse
  preloader.src =
    audioURLs(nextChapter, nextVerse)[0];

  preloader.load();
}

// ==========================================
// APPLY VERSE TO BOOK AND SUBTITLE
// ==========================================

function applyVerse(info, followPage) {
  ++state.subtitleToken;
  state.subtitleStatus = '';

  setSubtitle(info.text);

  // quran.com gave no translation for this verse: use the backup
  if (!info.text) {
    refreshSubtitle();
  }

  state.current = {
    key: info.key,
    page: info.page
  };

  const book = window.quranBook;

  if (!book) return;

  book.setHighlight?.(
    info.key,
    state.color,
    info.page
  );

  if (followPage) {
    book.showPage?.(info.page);
  }
}

async function syncVerse(chapter, verse, followPage) {
  const token = ++state.token;
  ++state.subtitleToken;
  const lang = state.lang;
  const key = chapter + ':' + verse;
  if (state.current?.key !== key) {
    if (state.current) window.quranBook?.setHighlight?.(null, state.color, null);
    state.current = null;
  }
  state.subtitleStatus = 'loading';
  setSubtitle('');
  const info = await getVerse(chapter, verse, lang);
  if (token !== state.token || lang !== state.lang ||
      chapter !== state.chapter || verse !== state.verse) return;
  if (info) {
    applyVerse(info, followPage);
    if (state.playing) prefetchNext(chapter, verse);
  } else {
    refreshSubtitle();
  }
}

function playVerse(chapter, verse) {
  state.chapter = chapter;
  state.verse = verse;
  state.active = true;
  state.loadedKey = chapter + ':' + verse;
  playSource(chapter, verse);
  return syncVerse(chapter, verse, true);
}

// ==========================================
// PLAY / PAUSE
// ==========================================

function pausePlayback() {
  state.playing = false;

  ++audioGeneration;
  audio.onerror = null;
  audio.pause();

  updatePlayButton();
}

function startPlayback() {
  state.playing = true;

  updatePlayButton();

  const key =
    `${state.chapter}:${state.verse}`;

  if (
    state.loadedKey === key &&
    audio.src &&
    !audio.ended
  ) {
    playSource(state.chapter, state.verse, true);

  } else {
    playVerse(state.chapter, state.verse);
  }
}

function advance() {
  const total = totals.get(state.chapter);

  let chapter = state.chapter;

  let verse = state.verse + 1;

  if (total && state.verse >= total) {
    chapter++;

    verse = 1;
  }

  if (chapter > MAX_CHAPTER) {
    pausePlayback();

    return;
  }

  playVerse(chapter, verse);
}

audio.addEventListener('ended', () => {
  if (state.playing && audio.ended && state.loadedKey === state.chapter + ":" + state.verse) {
    advance();
  }
});

playButton.addEventListener('click', () => {
  if (state.playing) {
    pausePlayback();
  } else {
    startPlayback();
  }
});

// ==========================================
// VOLUME
// ==========================================

volumeBars.forEach(bar => {
  bar.addEventListener('click', () => {
    state.volumeLevel = Number(bar.dataset.level);

    audio.volume =
      VOLUMES[state.volumeLevel - 1];

    updateVolumeUI();
  });
});

// ==========================================
// SPEED
// ==========================================

speedButtons.forEach(button => {
  button.addEventListener('click', () => {
    state.speed = Number(button.dataset.speed);

    audio.defaultPlaybackRate = state.speed;

    audio.playbackRate = state.speed;

    updateSpeedUI();
  });
});

// ==========================================
// HIGHLIGHTER
// ==========================================

colorButtons.forEach(button => {
  button.addEventListener('click', () => {
    state.color = button.dataset.color;

    updateColorUI();

    if (state.current) {
      window.quranBook?.setHighlight?.(
        state.current.key,
        state.color,
        state.current.page
      );
    }
  });
});

// ==========================================
// SELECTION FROM THE TABLE OF CONTENTS
// (made on scroll 2, played on scroll 3)
// ==========================================

function selectStart(chapter, verse) {
  state.chapter = chapter;

  state.verse = verse;

  state.active = true;

  state.loadedKey = null;

  if (state.playing) {
    playVerse(chapter, verse);
  } else {
    syncVerse(chapter, verse, false);
  }
}

document.addEventListener(
  'click',

  e => {
    const target = e.target;

    if (!(target instanceof Element)) return;

    const verseButton =
      target.closest('.quran-index-verse');

    if (verseButton) {
      const row =
        verseButton.closest('.quran-index-verses')
          ?.previousElementSibling;

      const chapter =
        Number(row?.dataset?.chapter);

      const match =
        verseButton
          .querySelector('span')
          ?.textContent.match(/\d+/);

      const verse = Number(verseButton.dataset.verse || match?.[0]);

      if (chapter && verse) {
        selectStart(chapter, verse);
      }

      return;
    }

    const option =
      target.closest('.quran-index-option');

    if (option) {
      const chapter = Number(
        option.closest('.quran-index-row')
          ?.dataset?.chapter
      );

      if (chapter) {
        selectStart(chapter, 1);
      }
    }
  },

  true
);

// ==========================================
// SUBTITLE LANGUAGE
// ==========================================

window.addEventListener(
  'quranLanguageChanged',

  async e => {
    const language = e.detail?.language;

    if (!language) return;

    if (!Object.hasOwn(TRANSLATION_IDS, language)) return;
    ++state.token;
    ++state.subtitleToken;
    state.lang = language;
    localizeBookControls();

    // old text is in the old language: drop it right away
    state.subtitleText = '';

    renderSubtitle();

    if (state.active || state.subtitleOn) {
      syncVerse(state.chapter, state.verse, state.playing);
    }
  }
);

// ==========================================
// SUBTITLE BUTTON
// ==========================================

subtitleButton.addEventListener('click', () => {
  state.subtitleOn = !state.subtitleOn;

  updateSubtitleUI();

  if (!state.subtitleOn) {
    renderSubtitle();

    return;
  }

  // show it immediately if we already have it,
  // otherwise load it in the selected language
  renderSubtitle();

  if (!state.subtitleText) {
    refreshSubtitle();
  }
});

// ==========================================
// SHOW ONLY ON SCROLL 3
// ==========================================

function setVisible(visible) {
  if (visible === state.visible) return;

  state.visible = visible;

  sideBox.classList.toggle('visible', visible);

  highlighterBox.classList.toggle('visible', visible);

  subtitleBox.classList.toggle('visible', visible);

  if (!visible && state.playing) {
    pausePlayback();
  }
}

window.addEventListener(
  'quranViewChanged',

  e => {
    if (e.detail?.index >= 0) localizeBookControls();
    setVisible(
      e.detail?.index === PLAYER_VIEW_INDEX
    );
  }
);

// ==========================================
// INITIALIZE
// ==========================================

localizeBookControls();

updateVolumeUI();

updateSpeedUI();

updateColorUI();

updateSubtitleUI();

applyAudioSettings();