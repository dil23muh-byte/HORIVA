/* ======================= Navigasyon ======================= */
const faces = document.querySelectorAll('.face');
const dockBtns = document.querySelectorAll('.dock-btn');

function showFace(name){
  faces.forEach(f => f.classList.toggle('active', f.dataset.face === name));
  dockBtns.forEach(b => b.classList.toggle('active', b.dataset.target === name));
}
dockBtns.forEach(btn => btn.addEventListener('click', () => showFace(btn.dataset.target)));

/* ======================= Ekran durumu (DISPLAY STATE) ======================= */
const DISPLAY_KEY = 'wearwatch.display';

function defaultDisplayState(){
  return {
    font: "'Manrope', sans-serif",
    size: 48,
    dayColor: '#1b1b1b',
    nightColor: '#f2f6f7',
    screenStyle: 'default',   // default | clay | neon | aurora | paper
    showDate: true,
    dateFormat: 'long',
    posLeft: 50, posTop: 42,
    bgDayImg: null, bgNightImg: null,
    lat: null, lon: null,
    locked: false,
    items: []   // {id, type:'image'|'battery'|'note', left, top, width?, src?, text?}
  };
}
function loadDisplayState(){
  try {
    const saved = JSON.parse(localStorage.getItem(DISPLAY_KEY));
    return saved ? { ...defaultDisplayState(), ...saved } : defaultDisplayState();
  } catch { return defaultDisplayState(); }
}
function saveDisplayState(){ localStorage.setItem(DISPLAY_KEY, JSON.stringify(displayState)); }

let displayState = loadDisplayState();

/* ======================= Gün doğumu / batımı hesaplama ======================= */
function calcSunTimes(date, lat, lon, isSunrise){
  const zenith = 90.833;
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const dayOfYear = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
    Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
  const lngHour = lon / 15;
  const t = isSunrise ? dayOfYear + ((6 - lngHour) / 24) : dayOfYear + ((18 - lngHour) / 24);
  const M = (0.9856 * t) - 3.289;
  let L = M + (1.916 * Math.sin(M * rad)) + (0.020 * Math.sin(2 * M * rad)) + 282.634;
  L = ((L % 360) + 360) % 360;
  let RA = deg * Math.atan(0.91764 * Math.tan(L * rad));
  RA = ((RA % 360) + 360) % 360;
  const Lq = Math.floor(L / 90) * 90, RAq = Math.floor(RA / 90) * 90;
  RA = (RA + (Lq - RAq)) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(zenith * rad) - (sinDec * Math.sin(lat * rad))) / (cosDec * Math.cos(lat * rad));
  if (cosH > 1 || cosH < -1) return null;
  let H = isSunrise ? 360 - deg * Math.acos(cosH) : deg * Math.acos(cosH);
  H /= 15;
  const T = H + RA - (0.06571 * t) - 6.622;
  let UT = T - lngHour;
  UT = ((UT % 24) + 24) % 24;
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(),
    Math.floor(UT), Math.round((UT % 1) * 60)));
}
function getSunTimesForToday(lat, lon){
  const now = new Date();
  return { sunrise: calcSunTimes(now, lat, lon, true), sunset: calcSunTimes(now, lat, lon, false) };
}
function isDayNow(){
  if (displayState.lat != null && displayState.lon != null){
    const { sunrise, sunset } = getSunTimesForToday(displayState.lat, displayState.lon);
    if (sunrise && sunset){ const now = new Date(); return now >= sunrise && now <= sunset; }
  }
  const h = new Date().getHours();
  return h >= 6 && h < 19;
}

/* ======================= Ekranı uygula ======================= */
const displayEl = document.getElementById('display');
const cwTime = document.getElementById('cwTime');
const cwDate = document.getElementById('cwDate');
const clockWidget = document.getElementById('clockWidget');
const sunInfo = document.getElementById('sunInfo');
const itemsLayer = document.getElementById('itemsLayer');

function applyDisplay(){
  const dayNow = isDayNow();
  displayEl.style.setProperty('--cw-font', displayState.font);
  displayEl.style.setProperty('--cw-size', displayState.size + 'px');
  displayEl.style.setProperty('--cw-color', dayNow ? displayState.dayColor : displayState.nightColor);
  displayEl.style.setProperty('--day-opacity', dayNow ? 1 : 0);
  displayEl.style.setProperty('--night-opacity', dayNow ? 0 : 1);
  displayEl.style.setProperty('--cw-left', displayState.posLeft + '%');
  displayEl.style.setProperty('--cw-top', displayState.posTop + '%');
  if (displayState.bgDayImg) displayEl.style.setProperty('--bg-day-img', `url(${displayState.bgDayImg})`);
  if (displayState.bgNightImg) displayEl.style.setProperty('--bg-night-img', `url(${displayState.bgNightImg})`);

  if (displayState.screenStyle && displayState.screenStyle !== 'default'){
    displayEl.dataset.screenstyle = displayState.screenStyle;
  } else {
    delete displayEl.dataset.screenstyle;
  }

  clockWidget.classList.toggle('locked', displayState.locked);

  const now = new Date();
  cwTime.textContent = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (displayState.showDate){
    cwDate.style.display = '';
    cwDate.textContent = displayState.dateFormat === 'long'
      ? new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }).format(now)
      : new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(now);
  } else { cwDate.style.display = 'none'; }

  updateBatteryChips();

  if (displayState.lat != null){
    const { sunrise, sunset } = getSunTimesForToday(displayState.lat, displayState.lon);
    if (sunrise && sunset){
      const f = d => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      sunInfo.textContent = `Bugün gün doğumu: ${f(sunrise)} · gün batımı: ${f(sunset)} — her gün yeniden hesaplanır, yıl boyunca otomatik değişir.`;
    } else {
      sunInfo.textContent = 'Bu konumda bugün gündüz/gece kutup döngüsü var, varsayılan saat aralığı kullanılıyor.';
    }
  }
}
setInterval(applyDisplay, 1000);

/* ------- Kontrol paneli göster/gizle + düzenleme modu ------- */
const controls = document.getElementById('controls');
const editFab = document.getElementById('editFab');
let editMode = false;
function setEditMode(on){
  editMode = on;
  controls.hidden = !on;
  itemsLayer.querySelectorAll('.item').forEach(el => el.classList.toggle('edit-mode', on));
}
editFab.addEventListener('click', () => setEditMode(!editMode));

/* ------- Kilit ------- */
const lockFab = document.getElementById('lockFab');
const lockToggle = document.getElementById('lockToggle');
function setLocked(on){
  displayState.locked = on;
  lockFab.classList.toggle('active', on);
  lockFab.innerHTML = `<svg class="icon"><use href="#icon-lock-${on ? 'closed' : 'open'}"/></svg>`;
  lockToggle.checked = on;
  clockWidget.classList.toggle('locked', on);
  itemsLayer.querySelectorAll('.item').forEach(el => el.classList.toggle('locked', on));
  saveDisplayState();
}
lockFab.addEventListener('click', () => setLocked(!displayState.locked));
lockToggle.addEventListener('change', () => setLocked(lockToggle.checked));

/* ------- Font / boyut / renk / tarih ------- */
const fontSelect = document.getElementById('fontSelect');
const sizeRange = document.getElementById('sizeRange');
const sizeVal = document.getElementById('sizeVal');
const colorDay = document.getElementById('colorDay');
const colorNight = document.getElementById('colorNight');
const dateToggle = document.getElementById('dateToggle');
const dateFormat = document.getElementById('dateFormat');

function syncControlsFromState(){
  fontSelect.value = displayState.font;
  sizeRange.value = displayState.size; sizeVal.textContent = displayState.size;
  colorDay.value = displayState.dayColor; colorNight.value = displayState.nightColor;
  dateToggle.checked = displayState.showDate; dateFormat.value = displayState.dateFormat;
}
syncControlsFromState();

fontSelect.addEventListener('change', () => { displayState.font = fontSelect.value; saveDisplayState(); applyDisplay(); });
sizeRange.addEventListener('input', () => { displayState.size = Number(sizeRange.value); sizeVal.textContent = displayState.size; saveDisplayState(); applyDisplay(); });
colorDay.addEventListener('input', () => { displayState.dayColor = colorDay.value; saveDisplayState(); applyDisplay(); });
colorNight.addEventListener('input', () => { displayState.nightColor = colorNight.value; saveDisplayState(); applyDisplay(); });
dateToggle.addEventListener('change', () => { displayState.showDate = dateToggle.checked; saveDisplayState(); applyDisplay(); });
dateFormat.addEventListener('change', () => { displayState.dateFormat = dateFormat.value; saveDisplayState(); applyDisplay(); });

/* ------- Arka plan fotoğrafları ------- */
function readAsDataURL(file){
  return new Promise((resolve, reject) => {
    const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
  });
}
document.getElementById('bgDayInput').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  displayState.bgDayImg = await readAsDataURL(file); saveDisplayState(); applyDisplay();
});
document.getElementById('bgNightInput').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  displayState.bgNightImg = await readAsDataURL(file); saveDisplayState(); applyDisplay();
});

/* ------- Konum izni ------- */
document.getElementById('locBtn').addEventListener('click', () => {
  if (!('geolocation' in navigator)){ sunInfo.textContent = 'Bu tarayıcı konum servisini desteklemiyor.'; return; }
  sunInfo.textContent = 'Konum isteniyor...';
  navigator.geolocation.getCurrentPosition(
    pos => { displayState.lat = pos.coords.latitude; displayState.lon = pos.coords.longitude; saveDisplayState(); applyDisplay(); },
    () => { sunInfo.textContent = 'Konum izni verilmedi — varsayılan gündüz/gece saatleri kullanılıyor.'; },
    { enableHighAccuracy: false, timeout: 8000 }
  );
});

/* ------- Saati sürükleme ------- */
function clampPct(v){ return Math.min(88, Math.max(12, v)); }
let draggingClock = false;
clockWidget.addEventListener('pointerdown', e => { if (displayState.locked) return; draggingClock = true; clockWidget.setPointerCapture(e.pointerId); });
clockWidget.addEventListener('pointermove', e => {
  if (!draggingClock) return;
  const rect = displayEl.getBoundingClientRect();
  displayState.posLeft = clampPct(((e.clientX - rect.left) / rect.width) * 100);
  displayState.posTop = clampPct(((e.clientY - rect.top) / rect.height) * 100);
  displayEl.style.setProperty('--cw-left', displayState.posLeft + '%');
  displayEl.style.setProperty('--cw-top', displayState.posTop + '%');
});
['pointerup', 'pointercancel'].forEach(ev => clockWidget.addEventListener(ev, () => { if (draggingClock){ draggingClock = false; saveDisplayState(); } }));

/* ======================= Widget katmanı (resim / pil / not) ======================= */
const itemEls = {};

function makeItemDraggable(el, item){
  let dragging = false;
  el.addEventListener('pointerdown', e => {
    if (displayState.locked || e.target.closest('.item-del')) return;
    dragging = true; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!dragging) return;
    const rect = displayEl.getBoundingClientRect();
    item.left = clampPct(((e.clientX - rect.left) / rect.width) * 100);
    item.top = clampPct(((e.clientY - rect.top) / rect.height) * 100);
    el.style.left = item.left + '%'; el.style.top = item.top + '%';
  });
  ['pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => { if (dragging){ dragging = false; saveDisplayState(); } }));
}

function buildItemEl(item){
  const el = document.createElement('div');
  el.className = 'item' + (editMode ? ' edit-mode' : '') + (displayState.locked ? ' locked' : '');
  el.style.left = item.left + '%'; el.style.top = item.top + '%';
  el.style.transform = 'translate(-50%, -50%)';

  let inner = '';
  if (item.type === 'image'){
    el.classList.add('item-image');
    inner = `<img src="${item.src}" style="width:${item.width || 110}px">`;
  } else if (item.type === 'battery'){
    inner = `<span class="item-chip"><svg class="icon"><use href="#icon-battery"/></svg><span class="b-text">—</span></span>`;
  } else if (item.type === 'note'){
    inner = `<span class="item-chip"><svg class="icon"><use href="#icon-note"/></svg><span>${escapeHtml(item.text || '')}</span></span>`;
  }
  el.innerHTML = inner + `<button class="item-del" aria-label="Sil"><svg class="icon" style="width:10px;height:10px"><use href="#icon-trash"/></svg></button>`;

  el.querySelector('.item-del').addEventListener('click', () => {
    displayState.items = displayState.items.filter(i => i.id !== item.id);
    el.remove(); delete itemEls[item.id]; saveDisplayState();
  });

  makeItemDraggable(el, item);
  itemsLayer.appendChild(el);
  itemEls[item.id] = el;
}
function escapeHtml(s){ const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

function renderAllItems(){
  itemsLayer.innerHTML = '';
  for (const key in itemEls) delete itemEls[key];
  displayState.items.forEach(buildItemEl);
}
renderAllItems();

async function updateBatteryChips(){
  const hasBattery = displayState.items.some(i => i.type === 'battery');
  if (!hasBattery) return;
  let text = 'Pil bilgisi yok';
  if ('getBattery' in navigator){
    try { const b = await navigator.getBattery(); text = `%${Math.round(b.level * 100)}${b.charging ? ' ⚡' : ''}`; }
    catch { /* text stays default */ }
  }
  displayState.items.filter(i => i.type === 'battery').forEach(i => {
    const el = itemEls[i.id]; if (el){ const t = el.querySelector('.b-text'); if (t) t.textContent = text; }
  });
}

function addItem(type, extra = {}){
  const item = { id: 'it-' + Date.now() + Math.random().toString(16).slice(2), type, left: 50, top: 60, ...extra };
  displayState.items.push(item);
  saveDisplayState();
  buildItemEl(item);
}

document.getElementById('addBatteryBtn').addEventListener('click', () => {
  if (displayState.items.some(i => i.type === 'battery')) return; // tek pil widget'ı yeterli
  addItem('battery', { top: 70 });
});
document.getElementById('addNoteBtn').addEventListener('click', () => {
  const text = window.prompt('Not metni:', '');
  if (text) addItem('note', { text: text.slice(0, 40), top: 75 });
});
document.getElementById('addImageBtn').addEventListener('click', () => document.getElementById('imageFileInput').click());
document.getElementById('imageFileInput').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  const src = await readAsDataURL(file);
  addItem('image', { src, width: 110, top: 65 });
  e.target.value = '';
});

/* ======================= Kronometre ======================= */
const swLabel = document.getElementById('swLabel');
const swStartBtn = document.getElementById('swStartBtn');
const swLapBtn = document.getElementById('swLapBtn');
const swResetBtn = document.getElementById('swResetBtn');
const swLaps = document.getElementById('swLaps');
let swRunning = false, swStartedAt = 0, swElapsed = 0, swTimer = null;

function fmtStopwatch(ms){
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100, totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60, min = Math.floor(totalSec / 60);
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  return `${pad(min)}:${pad(sec)}.${pad(cs)}`;
}
function renderStopwatch(){ swLabel.textContent = fmtStopwatch(swRunning ? (swElapsed + (Date.now() - swStartedAt)) : swElapsed); }
swStartBtn.addEventListener('click', () => {
  if (!swRunning){ swRunning = true; swStartedAt = Date.now(); swTimer = setInterval(renderStopwatch, 30); swStartBtn.textContent = 'Durdur'; }
  else { swRunning = false; swElapsed += Date.now() - swStartedAt; clearInterval(swTimer); swStartBtn.textContent = 'Başlat'; renderStopwatch(); }
});
swLapBtn.addEventListener('click', () => {
  if (!swRunning) return;
  const li = document.createElement('li'); li.textContent = fmtStopwatch(swElapsed + (Date.now() - swStartedAt)); swLaps.prepend(li);
});
swResetBtn.addEventListener('click', () => {
  swRunning = false; swElapsed = 0; clearInterval(swTimer); swStartBtn.textContent = 'Başlat'; swLaps.innerHTML = ''; renderStopwatch();
});

/* ======================= Hatırlatıcılar ======================= */
const REMINDERS_KEY = 'wearwatch.reminders';
const reminderForm = document.getElementById('reminderForm');
const reminderText = document.getElementById('reminderText');
const reminderTime = document.getElementById('reminderTime');
const reminderList = document.getElementById('reminderList');
const reminderItemTpl = document.getElementById('reminderItemTemplate');

function loadReminders(){ try { return JSON.parse(localStorage.getItem(REMINDERS_KEY)) || []; } catch { return []; } }
function saveReminders(list){ localStorage.setItem(REMINDERS_KEY, JSON.stringify(list)); }
function renderReminders(){
  const list = loadReminders().sort((a, b) => a.time.localeCompare(b.time));
  reminderList.innerHTML = '';
  list.forEach(r => {
    const node = reminderItemTpl.content.cloneNode(true);
    node.querySelector('.r-time').textContent = r.time;
    node.querySelector('.r-text').textContent = r.text;
    node.querySelector('.r-del').addEventListener('click', () => { saveReminders(loadReminders().filter(x => x.id !== r.id)); renderReminders(); });
    reminderList.appendChild(node);
  });
}
reminderForm.addEventListener('submit', e => {
  e.preventDefault();
  const list = loadReminders();
  list.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), text: reminderText.value.trim(), time: reminderTime.value, firedToday: false });
  saveReminders(list); reminderForm.reset(); renderReminders();
});
let notifyAsked = false;
function notify(text){
  if (!('Notification' in window)) { alert(text); return; }
  if (Notification.permission === 'granted') new Notification('WearWatch', { body: text });
  else if (Notification.permission !== 'denied' && !notifyAsked){
    notifyAsked = true;
    Notification.requestPermission().then(p => p === 'granted' ? new Notification('WearWatch', { body: text }) : alert(text));
  } else alert(text);
}
function checkReminders(){
  const hhmm = new Date().toTimeString().slice(0, 5);
  const list = loadReminders();
  let changed = false;
  list.forEach(r => {
    if (r.time === hhmm && !r.firedToday){ notify(r.text); r.firedToday = true; changed = true; }
    if (r.time !== hhmm && r.firedToday && hhmm === '00:00'){ r.firedToday = false; changed = true; }
  });
  if (changed) saveReminders(list);
}
setInterval(checkReminders, 1000);
renderReminders();

/* ======================= Stiller (uygulama + ekran birlikte) ======================= */
const THEMES_KEY = 'wearwatch.customThemes';
const BUILT_IN_THEMES = [
  { id: 'glass', name: 'Glass', builtIn: true, screen: { font: "'Manrope', sans-serif", dayColor: '#1b1b1b', nightColor: '#f2f6f7', style: 'default' } },
  { id: 'bw', name: 'Black & White', builtIn: true, screen: { font: "'JetBrains Mono', monospace", dayColor: '#000000', nightColor: '#ffffff', style: 'default' } },
  { id: 'clay', name: 'Clay', builtIn: true, screen: { font: "'Space Grotesk', sans-serif", dayColor: '#5b4636', nightColor: '#5b4636', style: 'clay' } },
  { id: 'neon', name: 'Neon Retro', builtIn: true, screen: { font: "'JetBrains Mono', monospace", dayColor: '#39ff88', nightColor: '#39ff88', style: 'neon' } },
  { id: 'aurora', name: 'Aurora', builtIn: true, screen: { font: "'Space Grotesk', sans-serif", dayColor: '#ffffff', nightColor: '#ffffff', style: 'aurora' } },
  { id: 'paper', name: 'Paper Minimal', builtIn: true, screen: { font: "'Playfair Display', serif", dayColor: '#1a1a1a', nightColor: '#1a1a1a', style: 'paper' } }
];
const SWATCH_BG = { glass: '#0B1E2D', bw: '#000000', clay: '#F6E7D8', neon: '#060608', aurora: '#2E1A5C', paper: '#F7F4EE' };
const SWATCH_ACCENT = { glass: '#7FDBDA', bw: '#FFFFFF', clay: '#E08E6D', neon: '#39FF88', aurora: '#7FFAD1', paper: '#20304D' };

const themeGrid = document.getElementById('themeGrid');
const themeCardTpl = document.getElementById('themeCardTemplate');
function loadCustomThemes(){ try { return JSON.parse(localStorage.getItem(THEMES_KEY)) || []; } catch { return []; } }
function saveCustomThemes(list){ localStorage.setItem(THEMES_KEY, JSON.stringify(list)); }

function applyAppTheme(theme){
  const body = document.body;
  if (theme.builtIn) body.dataset.theme = theme.id;
  else {
    body.dataset.theme = 'custom';
    body.style.setProperty('--c-bg', theme.bg);
    body.style.setProperty('--c-accent', theme.accent);
    body.style.setProperty('--c-text', theme.text);
  }
  if (theme.screen){
    displayState.font = theme.screen.font;
    displayState.dayColor = theme.screen.dayColor;
    displayState.nightColor = theme.screen.nightColor;
    displayState.screenStyle = theme.screen.style;
    syncControlsFromState();
    saveDisplayState();
  }
  localStorage.setItem('wearwatch.activeAppTheme', JSON.stringify(theme));
  applyDisplay();
}
function renderThemeGrid(){
  themeGrid.innerHTML = '';
  [...BUILT_IN_THEMES, ...loadCustomThemes()].forEach(theme => {
    const node = themeCardTpl.content.cloneNode(true);
    const swatchColor = theme.builtIn ? SWATCH_BG[theme.id] : theme.bg;
    node.querySelector('.swatch').style.background = swatchColor;
    node.querySelector('.swatch').style.borderColor = theme.builtIn ? SWATCH_ACCENT[theme.id] : (theme.accent || '#7FDBDA');
    node.querySelector('.theme-name').textContent = theme.name;
    node.querySelector('.theme-card').addEventListener('click', () => applyAppTheme(theme));
    themeGrid.appendChild(node);
  });
}
renderThemeGrid();

document.getElementById('saveThemeBtn').addEventListener('click', () => {
  const name = document.getElementById('cName').value.trim() || 'Tema';
  const bg = document.getElementById('cBg').value;
  const accent = document.getElementById('cAccent').value;
  const text = document.getElementById('cText').value;
  const theme = { id: 'c-' + Date.now(), name, bg, accent, text, builtIn: false };
  const list = loadCustomThemes(); list.push(theme); saveCustomThemes(list);
  renderThemeGrid(); applyAppTheme(theme);
});

/* ======================= Başlangıç ======================= */
(function init(){
  try {
    const savedTheme = JSON.parse(localStorage.getItem('wearwatch.activeAppTheme'));
    if (savedTheme) document.body.dataset.theme = savedTheme.builtIn ? savedTheme.id : 'custom';
    if (savedTheme && !savedTheme.builtIn){
      document.body.style.setProperty('--c-bg', savedTheme.bg);
      document.body.style.setProperty('--c-accent', savedTheme.accent);
      document.body.style.setProperty('--c-text', savedTheme.text);
    }
  } catch { /* varsayılan glass kalır */ }
  setLocked(displayState.locked);
  applyDisplay();
})();
