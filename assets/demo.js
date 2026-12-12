// Ana sayfa demosu: uygulamadan alınmış halleri ve açılma/kapanma karelerini (demo-states.js) kullanır; veri toplamaz.
// Hareketli kısımlar (akan sözler, ilerleme, ses çubukları, sürüklenen sekmeler) ekran hızında tuvale, uygulamadaki ölçü ve
// kurallarla çizilir: src/island.cpp drawPanel/drawMediaProgress/drawBars, island_side.inc drawLyricWheel, island_extra.inc drawLyricsTab.
(() => {
const demo = document.querySelector('.demo');
if (!demo || !window.DEMO_STATES) return;
const $ = s => demo.querySelector(s), $$ = s => [...demo.querySelectorAll(s)];
const shots = $('.shots'), layer = $('.spots'), island = $('.spot.island'), say = $('.say'), canvas = $('.fx');
const panel = $('[data-panel]'), panelDetails = $('.demo-panel-actions'), panelActions = $('.panel-actions-buttons');
const lang = demo.dataset.lang, L = (tr, en) => lang === 'tr' ? tr : en;
let ctx = canvas.getContext('2d'), ink = '255,255,255', dot = '#B4B6FD';   // açık tema canlandırmasında değişir
if (!ctx) return;
const all = window.DEMO_STATES[demo.dataset.lang], moves = window.DEMO_MOTION[demo.dataset.lang], folder = demo.dataset.folder;
const tabNames = demo.dataset.tabs.split('|');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const compact = matchMedia('(max-width: 900px), (pointer: coarse)');
const W = 1720, H = 840;

// src/island.cpp düğme kimlikleri
const TAB = 1, MEDIA = 3, SEEK = 8, LYRIC = 11, VOLUME = 19, TRAY = 73, TRAY_ITEM = 74;
const HOME_DOT = 24, UPCOMING = 25, AGENDA_SEG = 27, CAL_PREV = 28, CAL_DAY = 30, FIELD = 32, GLOBE_SEARCH = 59, GLOBE_HOME = 58, ZOOM = 62, WIDE = 63, MUTE = 21;
// sürüklenen ya da yazı alınan yüzeyler (yazı alanı, kadran, küre): tıklama alanı konmaz
const DRAG_ONLY = new Set([32, 55, 57, 72]);
// uygulamada tıklayınca o ana atlayan yüzeyler: ilerleme çubuğu, Sözler satırı, ana sayfadaki söz tekeri
const SEEKS = new Set([8, 11, 71]);
// medya, sayaç, sayfa noktası, ajanda görünümü ve takvim, küre
const NAVIGATE = new Set([3, 4, 5, 6, 7, 24, 27, 28, 29, 30, 59, 63]);
// ikinci basışta eski haline dönenler
const TOGGLES = new Set([3, 9, 10, 21, 33, 38, 49, 50, 63, 67, 68]);
// src/island.cpp kTabIcons: aynı yollar (sondaki 1 = çift-tek dolgu)
const ICONS = [
  ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 1],
  ['M10 4v10.5a3.5 3.5 0 1 0 2 3.2V8h7V4z', 1],
  ['M9 3h6v2h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3zM8 10h8v2H8zM8 14h8v2H8z', 1],
  ['M4 4h16v4H4zM5 10h14v10H5zM9 12v2h6v-2z', 1],
  ['M4 13h3v7H4zM10.5 4h3v16h-3zM17 9h3v11h-3z', 1],
  ['M11 2v8.2L6.7 6 5.3 7.4 9.9 12l-4.6 4.6L6.7 18l4.3-4.2V22h1l6-5.7-4.3-4.3L18 7.7 12 2zm2 3.8 2.2 1.9L13 9.9zm0 8.3 2.2 2.2L13 18.2z', 1],
  ['M7 2h2v2h6V2h2v2h3v17H4V4h3zM6 9v10h12V9z', 1],
  ['M12 3a6 6 0 0 0-6 6v4l-2 3v1h16v-1l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0z', 1],
  ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 1],
  ['M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4L11 12.2zM5 18h14v2.5H5z', 0],
].map(([d, odd]) => ({ path: new Path2D(d), rule: odd ? 'evenodd' : 'nonzero' }));
const TRAY_ICON = { path: new Path2D('M3 4h18v4H3zM5 10h14v10H5zM11 12h2v3h2l-3 3-3-3h2z'), rule: 'evenodd' };
const DEFAULT_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

let style = 'island', music = 'playing', cur = 'tab0', touched = false;
let order = [...DEFAULT_ORDER], trayOpen = false, trayView = -1, drag = null, swallow = false;
let move = null, painted = '', last = 0;
let visible = false, animationFrame = 0;
// sahte parçalar (uygulamadaki sıra: çalan, sonraki, önceki). Sözler bizim yazdığımız örnek satırlar; satır i, 52+4i. saniyede
const TRACKS = [
  ['Morning light on the water', 'Every window turns to gold', 'Carry me a little farther', 'Where the quiet hours roll', 'Hold the tune and let it linger', 'Soft against the evening air', 'Nothing here is left to hurry', 'We are lighter than we were'],
  ['Down along the market road', 'Lanterns swinging in the rain', 'Bring a ribbon for the morning', 'Fold it softly in your hand', 'Tell the river I was walking', 'Where the willow meets the stone', 'Every harbor keeps a promise', 'And the tide will walk me home'],
  ['Green the garden after midnight', 'Quiet footsteps on the stair', 'Leave a candle by the window', 'I will know that you are there', 'All the summer in a letter', 'Pressed between the pages slow', 'Hum the tune before you leave me', 'Hum it softly, then let go'],
];
let track = 0;
const lines = () => TRACKS[track];
// kapalı adanın söz öbekleri: uygulamadaki gibi her satır iki parça
const CHUNKS = TRACKS.map(song => song.flatMap((line, i) => {
  const words = line.split(' ');
  let first = words[0], k = 1;
  while (k < words.length - 1 && (first + ' ' + words[k]).length <= Math.ceil(line.length / 2) + 3) first += ' ' + words[k++];
  return [[52 + 4 * i, first], [53.8 + 4 * i, words.slice(k).join(' ')]];
}));
const DURATION = 354;
let clock = 0, scroll = 2, barPhase = 0, pill = null;
const levels = new Array(10).fill(0);
// kapalı adada imleç: uygulamanın "tıklayınca aç" ayarındaki gibi üzerine gelince pil kapsülü adadan ayrılır (peek = kare sırası)
let peek = 0, hover = false;
let from = 60;   // son atlanan yer; sözler bitince ilk satırdan başlar
const position = () => from + clock;
function seekTo(seconds) {
  from = clamp(seconds, 0, DURATION - 1);
  clock = 0;
  pill = null;
  painted = '';
}
const lineIndex = at => Math.max(0, Math.min(lines().length - 1, Math.floor((at - 52) / 4)));

const states = () => all[style], motion = () => moves[style];
const closed = () => 'closed-' + (music === 'playing' ? 'music' : music === 'paused' ? 'paused' : 'idle');
const home = () => music === 'none' ? 'tab0-idle' : music === 'paused' && states()['tab0-paused'] ? 'tab0-paused' : 'tab0';
// görüntüler aynı adla yeniden çekilir: sürüm eki, tarayıcının eskisini göstermesini önler
const VER = '?v=' + (window.DEMO_VERSION || '');
const file = name => folder + style + '/' + name + '.jpg' + VER;

const cache = new Map();
function load(url) {
  let img = cache.get(url);
  if (!img) { img = new Image(); img.src = url; cache.set(url, img); }
  return img;
}
const ready = img => img.complete && img.naturalWidth > 0;
const part = name => folder + style + '/motion/' + name + '.jpg' + VER;
const frame = (name, index) => load(part(name + '-' + String(index).padStart(3, '0')));
const frames = name => motion()[name] ? Array.from({ length: motion()[name].count }, (_, i) => frame(name, i)) : null;
const mood = () => music === 'playing' ? 'music' : music === 'paused' ? 'paused' : 'idle';

function draw() {
  const url = file(cur || closed());
  const top = $$('.shots>img').pop();
  if (top.getAttribute('src') !== url) {
    const img = new Image(W, H);
    img.alt = cur ? L('Norindell açık. Sekme: ', 'Norindell open. Tab: ') + tabNames[states()[cur].tab]
      : L('Norindell’in ekran kenarındaki kapalı görünümü.', 'Norindell collapsed at the edge of the screen.');
    img.src = url; img.className = 'shot-now';
    img.decode().then(() => {
      if (file(cur || closed()) !== url) return;
      $$('.shots>img').pop().after(img);
      setTimeout(() => $$('.shots>img').slice(0, -1).forEach(old => old.remove()), 300);
    }).catch(() => { if (file(cur || closed()) === url) say.textContent = demo.dataset.none; });
  }
  island.hidden = !!cur;
  panel.textContent = cur ? L('Adayı kapat', 'Close the island') : L('Adayı aç', 'Open the island');
  const tab = cur ? 'tab' + states()[cur].tab : '';
  $$('[data-go]').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === tab));
  $$('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === style));
  $$('[data-music]').forEach(b => b.setAttribute('aria-pressed', b.dataset.music === (music === 'none' ? 'none' : 'playing')));
  hotspots();
  painted = '';
}

// ───────── Üst çubuk ve sekme kutusu (ölçüler görüntü pikseli = uygulama ölçüsü × 2) ─────────
function bar(name = cur) {
  const buttons = states()[name].buttons;
  const first = buttons.find(b => b[0] === TAB), gear = buttons.find(b => b[0] === 2);
  if (!first || !gear) return null;
  const x0 = first[2] * W, y0 = first[3] * H, left = x0 - 44, width = gear[4] * W + 44 - left;
  return { x0, y0, left, width, tray: { x: x0 + order.length * 68 + 16, y: y0 }, slot: n => x0 + n * 68 };
}
const hiddenTabs = () => DEFAULT_ORDER.filter(n => !order.includes(n));
const changed = () => order.join() !== DEFAULT_ORDER.join();
const dropSlot = (b, x, count) => Math.max(0, Math.min(count, Math.round((x - (b.x0 + 30)) / 68)));
// panelin üstü (görüntü pikseli) ve yüksekliği: sürüklenen ikonun sınırları
const panelTop = b => b.y0 - 28, PANEL_H = 584;
// Sürüklemenin vardığı yer (island.cpp drawPanel / tabDragEnd): karar imlece değil tutulan ikonun ortasına göredir
function aim(b, d) {
  const dropX = d.x - d.grabX + 30, dropY = d.y - d.grabY + 30;
  const atBar = !d.fromTray || dropY < panelTop(b) + 104;            // kutudan çekilen sekme menüye varınca yer açılır
  const trayX = b.slot(order.length + (atBar && d.fromTray ? 1 : 0)) + 16;   // kutu düğmesi de bir adım kayar
  const shown = order.filter(n => n !== d.tab);
  const over = atBar && d.tab !== 0 && dropX >= trayX - 20 && dropX <= trayX + 80;
  return { dropX, atBar, trayX, shown, over, target: atBar && !over ? dropSlot(b, dropX, shown.length) : -1 };
}
function popup(b) {
  const hidden = hiddenTabs(), view = trayView >= 0 && motion().tray && motion().tray[trayView];
  const w = view ? (view[2] - view[0]) * W : hidden.length ? hidden.length * 72 + 24 : 420;
  const h = view ? (view[3] - view[1]) * H : 92;
  const x = Math.max(b.left + 16, Math.min(b.slot(order.length) + 84 - w, b.left + b.width - w - 16));
  return { x, y: b.y0 + 76, w, h, view };
}
// boş kutunun uygulamadaki görüntüsü: ana sayfada kutuya basılmış hal
const emptyTray = () => 'tab0-' + states().tab0.buttons.findIndex(b => b[0] === TRAY);

const round = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const fill = (x, y, w, h, r, color) => { round(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); };
const white = a => 'rgba(' + ink + ',' + a + ')';
function icon(shape, x, y, alpha, size = 40) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24); ctx.fillStyle = white(alpha); ctx.fill(shape.path, shape.rule); ctx.restore();
}
function crop(img, sx, sy, w, h, dx, dy, r) {
  ctx.save(); round(dx, dy, w, h, r); ctx.clip(); ctx.drawImage(img, sx, sy, w, h, dx, dy, w, h); ctx.restore();
}

// ───────── Parçalar ─────────
// Pano / raf / bildirim listesi, yapılacaklar, dünya saati, takvim ve sayaç birbirinden bağımsızdır: her birinin halleri ayrı
// çekildi (tools/crawl_parts.ps1) ve duran görüntünün üstüne yerine çizilir; düğmeleri de o parçanın halinden gelir.
const fresh = () => ({ clip: 0, shelf: 0, notif: 0, todos: 0, clocks: 0, hometodos: 0, timer: 0, month: 0, day: 0, view: 0, field: false });
let sel = fresh();
const parts = () => window.DEMO_PARTS && window.DEMO_PARTS[demo.dataset.lang][style];
const partImage = name => load(folder + style + '/parts/' + name + '.jpg' + VER);
const within = (b, r) => { const x = (b[2] + b[4]) / 2 * W, y = (b[3] + b[5]) / 2 * H; return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; };
const page2 = () => { const s = states().tab0, i = s.buttons.findIndex(b => b[0] === HOME_DOT && b[1] === 1); return s.go[i]; };

// bir parçanın düğmesine basınca gideceği hal; en derindeki hallerde aynı düğmeli başka halden alınır
function nextVariant(part, at, index) {
  const v = part.variants[at];
  if (v.go[index] !== undefined) return v.go[index];
  const same = o => o.buttons.map(b => b[0] + ':' + b[1]).join();
  const twin = part.variants.find(o => o.go[index] !== undefined && same(o) === same(v));
  return twin ? twin.go[index] : null;
}

// ajandanın yapılacaklar / dünya saati görünümünün duran görüntüsü
function viewShot(view) {
  const s = states().tab6, i = s.buttons.findIndex(b => b[0] === AGENDA_SEG && b[1] === view);
  return s.go[i];
}
const PANE = [200, 120, 1000, 576];
// şehir arama alanı seçiliyken çekilen haller çalan parçayı gösterir: müzik çalmıyorsa o kart ana sayfadan alınır
const MEDIA_PANE = [200, 120, 1018, 576];
const searching = name => {
  const cut = name.lastIndexOf('-'), from = states()[name.slice(0, cut)], came = from && from.buttons[+name.slice(cut + 1)];
  return music !== 'playing' && !!came && came[0] === GLOBE_SEARCH && states()[name].tab === 0;
};

// o anki halde üste çizilecek parçalar: { rect, img, buttons: [[düğme, basınca]] }
function activeParts(name = cur) {
  const all = parts();
  if (!all || !name) return [];
  if (searching(name)) {
    const front = home(), r = MEDIA_PANE;
    return [{ rect: r, whole: front, buttons: states()[front].buttons.map((b, i) => [b, () => go(target(front, i), b), i]).filter(q => within(q[0], r)) }];
  }
  const region = key => {
    const p = all[key];
    if (!p) return null;
    const at = p.variants[sel[key]] ? sel[key] : 0, v = p.variants[at];
    Object.values(v.go).forEach(to => partImage(p.variants[to].img));   // sonraki haller önceden yüklenir
    const lit = p.variants.find(o => o.leafOf !== undefined);
    return { rect: p.rect, img: v.img, focus: sel.field && lit ? { img: lit.img, rect: p.rect } : null,
      buttons: v.buttons.map((b, i) => [b, () => {
        sel.field = b[0] === FIELD;
        const to = sel.field ? null : nextVariant(p, at, i);
        if (to !== null) sel[key] = to;
      }]) };
  };
  let list = [];
  if (name === 'tab2') list = [region('clip')];
  else if (name === 'tab3') list = [region('shelf')];
  else if (name === 'tab7') list = [region('notif')];
  else if (name === page2()) list = [region('timer'), region('hometodos')];
  else if (name === 'tab6' && all.cal) {
    const cal = all.cal, month = cal.months[sel.month], entry = month[sel.day] || month[0];
    Object.values(month).forEach(e => { partImage(e.img); partImage(e.img + '-l'); });
    const calendar = { rect: cal.rect, img: entry.img, buttons: entry.buttons.filter(b => within(b, cal.rect)).map(b => [b, () => {
      if (b[0] === CAL_DAY) sel.day = b[1];
      else {
        const to = sel.month + (b[0] === CAL_PREV ? -1 : 1);
        if (cal.months[to]) { sel.month = to; sel.day = 0; } else say.textContent = L('Demoda takvim önceki, bu ve sonraki ayla sınırlı.', 'In this demo the calendar covers the previous, current and next month.');
      }
    }]) };
    const note = all.note && all.note.variants.find(o => o.leafOf !== undefined);
    const notes = { rect: cal.left, img: entry.img + '-l', focus: sel.field && note ? { img: note.img, rect: all.note.rect } : null, buttons: entry.buttons.filter(b => within(b, cal.left)).map(b => [b, () => { sel.field = true; }]) };
    const left = sel.view === 1 ? region('todos') : sel.view === 2 ? region('clocks') : notes;
    // sekme çubuğundaki vurgu ve bölümün altı: o görünümün duran görüntüsünden (parça daha kısa, not kutusu altından taşardı)
    if (left && sel.view) left.under = viewShot(sel.view);
    list = [calendar, left];
  }
  return list.filter(Boolean);
}

// parçaları çizer; yüklenmemiş görüntü varsa false
function paintParts() {
  let done = true;
  activeParts().forEach(p => {
    const [x0, y0, x1, y1] = p.rect;
    if (p.whole) {
      const front = load(file(p.whole));
      if (!ready(front)) { done = false; return; }
      ctx.drawImage(front, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      return;
    }
    const img = partImage(p.img);
    if (!ready(img)) { done = false; return; }
    if (p.under) {
      const back = load(file(p.under));
      if (!ready(back)) { done = false; return; }
      ctx.drawImage(back, PANE[0], PANE[1], PANE[2] - PANE[0], PANE[3] - PANE[1], PANE[0], PANE[1], PANE[2] - PANE[0], PANE[3] - PANE[1]);
    }
    ctx.drawImage(img, p.rect[0], p.rect[1], p.rect[2] - p.rect[0], p.rect[3] - p.rect[1]);
    // yazı alanı seçiliyse imleçli halinden yalnız alanın kendisi alınır
    const field = p.focus && p.buttons.find(q => q[0][0] === FIELD);
    if (!field) return;
    const lit = partImage(p.focus.img), q = field[0], x = q[2] * W, y = q[3] * H, w = (q[4] - q[2]) * W, h = (q[5] - q[3]) * H;
    if (!ready(lit)) { done = false; return; }
    ctx.drawImage(lit, x - p.focus.rect[0], y - p.focus.rect[1], w, h, x, y, w, h);
  });
  return done;
}

// üst çubuğun sekme simgeleri ve kutu düğmesi (açılma/kapanma karelerinde de aynı çizim kullanılır)
function paintTabs(b, activeTab, d) {
  const a = d && aim(b, d);
  const shown = a ? a.shown : order, target = a ? a.target : -1;
  shown.forEach((n, k) => {
    const x = b.slot(k + (target >= 0 && k >= target ? 1 : 0)), active = activeTab === n;
    if (active) fill(x, b.y0, 60, 60, 20, white(0.16));
    icon(ICONS[n], x + 10, b.y0 + 10, active ? 1 : 0.55);
  });
  const x = a ? a.trayX : b.tray.x, hot = a && a.over;
  if (hot) fill(x, b.y0, 60, 60, 20, 'rgba(180,182,253,.35)');
  else if (trayOpen) fill(x, b.y0, 60, 60, 20, white(0.16));
  icon(TRAY_ICON, x + 10, b.y0 + 10, hot || trayOpen ? 1 : 0.45);
  if (hiddenTabs().length) fill(x + 42, b.y0 + 4, 14, 14, 8, dot);
}

// tutulan ikon: tutulduğu noktasından imleci izler, 160 ms'de yerinden kalkar
function paintDragged(b, now) {
  const t = clamp((now - drag.liftAt) / 160, 0, 1), lift = 1 - (1 - t) ** 3, g = 4 * lift;
  const left = clamp(drag.x - drag.grabX, b.left + 8, b.left + b.width - 68);
  const top = drag.fromTray ? clamp(drag.y - drag.grabY, panelTop(b) + 8, panelTop(b) + PANEL_H - 68) : b.y0;
  const w = 60 + 2 * g;
  fill(left - g, top - g + 6, w, w, 24, 'rgba(0,0,0,' + 0.22 * lift + ')');
  fill(left - g, top - g, w, w, 22, 'rgba(0,0,0,' + 0.97 * lift + ')');
  fill(left - g, top - g, w, w, 22, white(0.12 + 0.14 * lift));
  const size = 40 + 4 * lift;
  icon(ICONS[drag.tab], left + 30 - size / 2, top + 30 - size / 2, 0.85 + 0.15 * lift, size);
}

// Kareler ile duran görüntüler ayrı zamanlarda çekildi: saat (ve açılırken hava kartı) sıçramasın diye ana sayfanınki gösterilir
function keepFromHome(b, name, weather) {
  const img = load(file(name)), gear = states()[name].buttons.find(q => q[0] === 2);
  if (!gear || !ready(img)) return;
  const copy = (x, y, w, h) => ctx.drawImage(img, x, y, w, h, x, y, w, h);
  copy(gear[2] * W - 150, b.y0, 144, 60);
  if (weather) copy(1028, b.y0 + 72, b.left + b.width - 20 - 1028, panelTop(b) + PANEL_H - 14 - b.y0 - 72);
}

function paintBar(now) {
  const b = bar();
  if (!b) return true;
  const bare = load(part('bare'));
  if (!ready(bare)) return false;
  const w = 10 * 68 + 16 + 60 + 16, d = drag && drag.active ? drag : null;
  ctx.drawImage(bare, b.x0 - 8, b.y0 - 6, w, 72, b.x0 - 8, b.y0 - 6, w, 72);
  paintTabs(b, states()[cur].tab, d);
  keepFromHome(b, states().tab0 ? 'tab0' : cur, false);
  const done = trayOpen && (!d || d.fromTray) ? paintPopup(b) : true;
  if (d) paintDragged(b, now);
  return done;
}

function paintPopup(b) {
  const p = popup(b), hidden = hiddenTabs();
  if (p.view) {
    const img = load(part('tray-' + trayView));
    if (!ready(img)) return false;
    crop(img, p.view[0] * W - 2, p.view[1] * H - 2, p.w + 4, p.h + 4, p.x - 2, p.y - 2, 34);
    fill(p.x + 4, p.y + 8, p.w - 8, 72, 20, '#000');
  } else if (!hidden.length) {
    const name = emptyTray();
    const rect = states()[name] && states()[name].buttons.find(q => q[0] === TRAY_ITEM);
    const img = load(file(name));
    if (!rect || !ready(img)) return false;
    crop(img, rect[2] * W - 2, rect[3] * H - 2, p.w + 4, p.h + 4, p.x - 2, p.y - 2, 34);
  } else {
    fill(p.x - 2, p.y - 2, p.w + 4, p.h + 4, 34, white(0.14));
    fill(p.x, p.y, p.w, p.h, 32, 'rgba(0,0,0,.97)');
  }
  hidden.forEach((n, k) => {
    const x = p.x + 16 + k * 72;
    if (drag && drag.active && drag.tab === n) { fill(x, p.y + 16, 60, 60, 20, white(0.07)); return; }   // çekilen sekmenin boş kalan yeri
    if (trayView === n) fill(x, p.y + 16, 60, 60, 20, white(0.2));
    icon(ICONS[n], x + 10, p.y + 26, 0.85);
  });
  return true;
}

// ───────── Açılma / kapanma ─────────
function stop() { move = null; layer.style.visibility = ''; painted = ''; }
function play(name, from, done) {
  if (still || compact.matches || !motion()[name]) { done(); return; }
  const imgs = frames(name);
  const m = { name, imgs, fps: motion()[name].fps, rect: motion()[name].rect, bar: motion()[name].bar, from: Math.min(from, imgs.length - 1), start: 0 };
  move = m;
  Promise.all(imgs.map(i => i.decode().catch(() => {}))).then(() => {
    if (move !== m) return;
    if (imgs.some(img => !ready(img))) { stop(); done(); return; }
    m.start = performance.now();
    paint(m.start);
    done();                                  // alttaki görüntü ve düğmeler karelerin altında hazırlanır
    layer.style.visibility = 'hidden';
  });
}

// ───────── Akan sözler, ilerleme, ses çubukları ─────────
const text = (str, x, y, size, weight, alpha) => {
  ctx.font = weight + ' ' + size + 'px Figtree, sans-serif';
  ctx.fillStyle = white(alpha);
  ctx.fillText(str, x, y + size * 0.35);
};
const width = (str, size, weight) => { ctx.font = weight + ' ' + size + 'px Figtree, sans-serif'; return ctx.measureText(str).width; };
const timeText = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const clip = (x, y, w, h) => { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// parça adı ve sanatçı: sonraki / önceki düğmesinin çekilmiş görüntülerinden
function trackShot() {
  const s = states().tab0, i = s.buttons.findIndex(b => b[0] === MEDIA && b[1] === track);
  return track ? s.go[i] : null;
}
function paintTitle(seek) {
  const name = trackShot();
  if (!name) return true;
  const img = load(file(name));
  if (!ready(img)) return false;
  const x = seek[2] * W + 20, y = (seek[3] + seek[5]) / 2 * H - 236, w = seek[4] * W - seek[2] * W - 30, h = 86;
  ctx.drawImage(img, x, y, w, h, x, y, w, h);
  return true;
}

// ana sayfa müzik kartı: yerler ilerleme çubuğunun düğme dikdörtgeninden (src/island.cpp drawMediaCard)
function paintCard(seek) {
  const bare = load(part('bare-card'));
  if (!ready(bare)) return false;
  const left = seek[2] * W - 92, right = seek[4] * W + 92, ty = (seek[3] + seek[5]) / 2 * H;
  const keep = (x, y, w, h) => ctx.drawImage(bare, x, y, w, h, x, y, w, h);
  keep(left - 8, ty - 140, right - left + 16, 164);
  keep(right - 84, ty - 232, 88, 52);
  if (!paintTitle(seek)) return false;

  const pos = position(), active = lineIndex(pos), top = ty - 136, cy = ty - 78, room = right - left - 8;
  ctx.save();
  clip(left, top, right - left, 116);
  for (let i = Math.floor(scroll) - 3; i <= Math.ceil(scroll) + 3; i++) {
    const song = lines();
    if (i < 0 || i >= song.length) continue;
    const d = i - scroll, ad = Math.abs(d);
    if (ad > 2.7) continue;
    const y = cy + d * 44 * (1 - 0.07 * Math.min(ad, 2));
    let size = 2 * (16 - 2.5 * Math.min(ad, 1));
    const wide = width(song[i], size, 800);
    if (wide > room) size = Math.max(20, size * room / wide);
    const vis = clamp(1 - Math.max(0, ad - 1.5) * 0.9, 0, 1);
    const frac = ad < 0.5 ? clamp((pos - (52 + 4 * i)) / (4 * 0.92), 0, 1) : -1;
    if (frac >= 0 && frac < 1 && i === active) {
      text(song[i], left + 4, y, size, 800, 0.42 * vis);
      ctx.save();
      clip(left, y - 28, 4 + Math.min(width(song[i], size, 800), room) * frac, 56);
      text(song[i], left + 4, y, size, 800, vis);
      ctx.restore();
    } else {
      text(song[i], left + 4, y, size, 800, (0.34 + 0.66 * clamp(1 - ad, 0, 1)) * vis);
    }
  }
  ctx.restore();

  const track = seek[2] * W, end = seek[4] * W;
  text(timeText(pos), left, ty, 22, 600, 0.6);
  const rest = '-' + timeText(DURATION - pos);
  text(rest, right - width(rest, 22, 600), ty, 22, 600, 0.6);
  fill(track, ty - 5, end - track, 10, 5, white(0.18));
  fill(track, ty - 5, Math.max(10, (end - track) * pos / DURATION), 10, 5, '#B4B6FD');

  for (let i = 0; i < 10; i++) {
    const t = i / 9, h = Math.max(3, 22 * (0.16 + 0.56 * levels[i])) * 2;
    fill(right - 80 + i * (37.6 / 9) * 2, ty - 228 + (44 - h) / 2, 4.8, h, 2.4, white(0.62 + 0.38 * Math.sin(t * Math.PI)));
  }
  return true;
}

// Sözler sekmesi (island_extra.inc drawLyricsTab)
function paintTab(row, first) {
  const bare = load(part('bare-tab'));
  if (!ready(bare)) return false;
  const x = row[2] * W - 8, cy = first[3] * H + 88, centre = style === 'notch' ? 359 : 365, h = 2 * (centre - 16 - cy);
  ctx.drawImage(bare, x, cy, 1000 - x, h, x, cy, 1000 - x, h);
  const pos = position(), active = lineIndex(pos);
  ctx.save();
  clip(x, cy, 1000 - x, h);
  lines().forEach((line, i) => {
    const y = centre + (i - scroll) * 60;
    const fade = clamp(Math.min(y - cy, cy + h - y) / 96, 0, 1);
    if (y < cy - 32 || y > cy + h + 32 || fade <= 0.01) return;
    if (i !== active) { text(line, x + 24, y, 32, 700, (i < active ? 0.26 : 0.42) * fade); return; }
    text(line, x + 24, y, 32, 700, 0.42 * fade);
    ctx.save();
    clip(x + 24, y - 28, width(line, 32, 700) * clamp((pos - (52 + 4 * i)) / 4, 0, 1) + 2, 56);
    text(line, x + 24, y, 32, 700, fade);
    ctx.restore();
  });
  ctx.restore();
  return true;
}

// Kapalı ada: söz öbeği değişince ada uygulamadaki yayla genişleyip daralır (island.cpp stepAnimation, compactWidth)
function chunkAt(at) {
  const chunks = CHUNKS[track];
  let pick = chunks[0];
  for (const c of chunks) if (c[0] <= at) pick = c;
  return pick[1];
}
const pillWidth = line => {
  const w = clamp(62 + width(line, 24, 700) / 2, 148, 300);
  return 2 * (style === 'notch' ? 135.2 + w - 148 : w * 1.05 * 1.1);
};
function stepPill(dt) {
  const line = chunkAt(position() + 0.05), target = pillWidth(line);
  if (!pill || pill.style !== style) pill = { style, line, age: 1, w: target, v: 0 };
  if (line !== pill.line) { pill.line = line; pill.age = 0; }
  pill.age += dt;
  const omega = 16, damping = 2 * 0.62 * omega;
  for (let i = 0; i < 4; i++) {
    const step = Math.min(dt, 0.05) / 4;
    pill.v += (omega * omega * (target - pill.w) - damping * pill.v) * step;
    pill.w += pill.v * step;
  }
  if (pill.w < target * 0.92) { pill.w = target * 0.92; pill.v = 0; }
  pill.target = target;
}
// kapalı adanın yeri (görüntü pikseli). high: pil kapsülü karelerinin yüksekliği
const PILL = { island: { left: 689, right: 1031, base: 342, cy: 44, high: 134, hit: 112, text: 41, hover: 23 }, notch: { left: 703, right: 1017, base: 270.4, cy: 22, high: 134, hit: 60, text: 38, hover: 20 } };
const stage = document.createElement('canvas'), under = stage.getContext('2d');
stage.width = W; stage.height = H;
const grown = () => music === 'playing' && pill ? (pill.w - PILL[style].base) / 2 : 0;
// Kapalı ada: dururken sözsüz zemin, imleç gelince uygulamanın pil kapsülü kareleri. Söz öbeğine göre esneme üç dilimle yapılır;
// kapsül sağ dilimle birlikte kayar. Sözler bunun üstüne yazılır.
function paintPill() {
  const bare = load(part('bare-pill')), p = PILL[style], info = motion()['peek-' + mood()];
  let src = bare;
  if (!ready(bare)) return false;
  if (info && (peek >= 1 || music !== 'playing')) {
    const img = frame('peek-' + mood(), Math.floor(peek)), r = info.rect;
    if (!ready(img)) return false;
    under.drawImage(bare, 0, 0);
    under.drawImage(img, r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H);
    src = stage;
  }
  const copy = (sx, sw, dx, dw) => ctx.drawImage(src, sx, 0, sw, p.high, dx, 0, dw, p.high);
  const grow = grown();
  copy(390, 1010, 390, 1010);
  if (Math.abs(grow) > 0.4) {
    const l = p.left + 72, r = p.right - 72;
    copy(390, l - 390, 390 - grow, l - 390);
    copy(l, r - l, l - grow - 0.5, r - l + 2 * grow + 1);
    copy(r, 1400 - r, r + grow, 1400 - r);
  }
  if (pill && pill.line && music === 'playing') {
    const wide = pill.target + p.hover * Math.min(1, peek / 8);
    const areaLeft = 860 - wide / 2 + p.text * 2, areaRight = 860 + wide / 2 - 12;
    const full = width(pill.line, 24, 700), size = clamp(24 * (areaRight - areaLeft) / Math.max(1, full), 19, 24);
    const w = full * size / 24;
    ctx.save();
    clip(areaLeft, p.cy - 28, areaRight - areaLeft, 56);
    text(pill.line, clamp(860 - w / 2, areaLeft, Math.max(areaLeft, areaRight - w)), p.cy, size, 700, clamp(pill.age / 0.18, 0, 1));
    ctx.restore();
  }
  return true;
}

function paintFrameTabs(frame) {
  if (!frame || frame[0] <= 0.01) return;
  const [alpha, top, left, right, bottom] = frame, b = bar(home());
  if (!b) return;
  const h = (bottom - top) * H;
  ctx.save();
  round(left * W, top * H, (right - left) * W, h, Math.min(h / 2, 56));
  ctx.clip();
  ctx.globalAlpha = alpha;
  paintTabs(b, 0, null);
  const seek = music !== 'none' && states().tab0.buttons.find(q => q[0] === SEEK);
  if (seek) paintTitle(seek);   // açılıp kapanırken de karelerdeki ilk parçanın adı görünmesin
  ctx.globalAlpha = alpha > 0.5 ? 1 : alpha;   // yarı saydam bindirme saat ve dereceyi çift gösterirdi
  keepFromHome(b, home(), true);
  ctx.restore();
}

// o anki halde hareketli katman; sözlerin görünmediği ya da üstünün örtüldüğü hallerde yok
function livePart() {
  if (!cur) return { kind: 'pill' };
  if (music === 'none') return null;
  const s = states()[cur];
  if (!s.media || (s.tab !== 0 && s.tab !== 1)) return null;
  const id = s.tab === 0 ? SEEK : LYRIC, base = states()['tab' + s.tab];
  const same = state => state.buttons.filter(b => b[0] === id).map(b => b.slice(2).join()).join('|');
  if (same(s) !== same(base)) return null;
  const mark = s.buttons.find(b => b[0] === id);
  if (!mark) return null;
  if (s.tab === 1) {
    const first = s.buttons.find(b => b[0] === TAB);
    return first ? { kind: 'tab', mark, first } : null;
  }
  const covered = s.buttons.some(b => ![TAB, TRAY, TRAY_ITEM, SEEK, 71].includes(b[0]) && b[2] < 0.54 && b[4] > 0.12 && b[3] < 0.47 && b[5] > 0.28);
  return covered ? null : { kind: 'card', mark };
}
const paintLive = live => live.kind === 'pill' ? paintPill() : live.kind === 'card' ? paintCard(live.mark) : paintTab(live.mark, live.first);

function paint(now) {
  if (move && move.start) {
    const elapsed = Math.max(0, now - move.start);
    const at = move.from + Math.floor(elapsed * move.fps / 1000);
    if (at < move.imgs.length) {
      const r = move.rect;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(move.imgs[at], r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H);
      if (move.bar) paintFrameTabs(move.bar[at]);
      // ada yerine oturunca sözler karelerin üstünde de aynı saatle akar
      if (elapsed > 450 && music !== 'none') {
        if (move.name.startsWith('open')) { const seek = states().tab0.buttons.find(b => b[0] === SEEK); if (seek) paintCard(seek); }
        else paintPill();
      }
      return;
    }
    stop();
  }
  if (move) return;   // kareler yükleniyor
  const live = livePart();
  const moving = live && music === 'playing';
  const key = [style, music, track, Math.round(scroll * 100), cur, Object.values(sel), live && live.kind, moving ? now : Math.floor(position() * 10), Math.floor(peek), order, trayOpen, trayView, drag && drag.active && [Math.round(drag.x), Math.round(drag.y), now - drag.liftAt < 200 ? now : 0]].join('/');
  if (key === painted) return;
  if (cur && activeParts().some(p => !ready(p.whole ? load(file(p.whole)) : partImage(p.img)) || (p.under && !ready(load(file(p.under)))))) return;   // yüklenene kadar eski hal ekranda kalır
  ctx.clearRect(0, 0, W, H);
  let done = cur ? paintParts() : true;
  if (live) done = paintLive(live) && done;
  if (cur) done = paintBar(now) && done;
  painted = done ? key : '';
}

function tick(now) {
  animationFrame = 0;
  if (!visible) { last = 0; return; }
  const dt = Math.min(now - (last || now), 100) / 1000;
  last = now;
  if (music === 'playing') {
    clock += dt;
    barPhase += dt * 6;
    if (position() >= 84) { seekTo(52); scroll = 0; }   // örnek sözler bitince ilk satırdan döngü
  }
  // söz çarkı hedef satıra uygulamadaki gibi yumuşayarak gider
  const target = lineIndex(position() + 0.05);
  scroll += (target - scroll) * (1 - Math.pow(0.85, dt * 60));
  if (Math.abs(target - scroll) < 0.005) scroll = target;
  levels.forEach((v, i) => {
    const want = music === 'playing' ? 0.15 + 0.85 * Math.abs(Math.sin(barPhase * 0.6 * (0.9 + 0.31 * i) + i * 1.7)) : 0;
    levels[i] = want ? v + (want - v) * (1 - Math.exp(-dt / (want > v ? 0.07 : 0.28))) : 0;
  });
  stepPill(dt);
  const info = motion()['peek-' + mood()];
  if (info && !cur && !move) {
    const top = info.count - 1;   // ayrılma 0,9 sn, geri birleşme 0,7 sn (island.cpp)
    if (still) peek = hover ? top : 0;
    else peek = hover ? Math.min(top, peek + dt * info.fps) : Math.max(0, peek - dt * info.fps * 9 / 7);
  } else peek = Math.min(peek, info ? info.count - 1 : 0);
  paint(now);
  animationFrame = requestAnimationFrame(tick);
}

// ───────── Gerçek iş yapan düğmeler: demoda sonucu canlandırılır ─────────
// Uygulamada bu düğmeler Windows'ta iş yapar. Ayarlar penceresi, açık tema ve kayıt göstergesi uygulamanın kendi görüntüsüdür;
// kilit, uyku, ekran alıntısı, Windows pencereleri ve menüler temsilidir (her seferinde "Canlandırma" diye yazılır).
const stageFx = document.createElement('div');
stageFx.className = 'act';
shots.append(stageFx);
let acting = false, timers = [];
const later = (ms, f) => timers.push(setTimeout(f, ms));
function endAct() {
  timers.forEach(clearTimeout);
  timers = [];
  acting = false;
  stageFx.className = 'act';
  stageFx.textContent = '';
}
function startAct(kind, note, ms) {
  endAct();
  acting = true;
  stageFx.className = 'act on ' + kind;
  say.textContent = L('Canlandırma: ', 'Simulated: ') + note;
  if (ms) later(ms, endAct);
}
function make(cls, parent = stageFx, content = '') {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = content;
  parent.append(el);
  return el;
}
const picture = (src, cls, parent = stageFx) => { const img = new Image(); img.src = src; img.alt = ''; img.className = cls; parent.append(img); return img; };
const rows = (parent, n, cls) => { for (let i = 0; i < n; i++) make(cls, parent); };
// başlık çubuklu pencere; içi boş iskelet
function windowBox(title, cls) {
  const box = make('win ' + cls), head = make('win-head', box);
  make('win-title', head, title);
  make('win-keys', head);
  return make('win-body', box);
}
// Windows tarzı açılır menü: düğmenin altında; satıra basınca onay işareti oraya geçer
function menu(rect, items, checked) {
  const box = make('menu');
  box.style.left = Math.min(rect[0], 0.7) * 100 + '%';
  box.style.top = rect[3] * 100 + 1 + '%';
  const list = items.map((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    if (i === checked) b.className = 'checked';
    box.append(b);
    b.addEventListener('click', e => {
      e.stopPropagation();
      list.forEach(x => x.classList.toggle('checked', x === b && checked >= 0));
      b.classList.add('picked');
      later(500, endAct);
    });
    return b;
  });
  return list;
}
const asset = name => folder.replace('shots/' + lang + '/', 'img/' + (lang === 'en' ? 'en/' : '')) + name + VER;

const ACTS = {
  settings() {
    startAct('shade', L('Norindell ayarlar penceresi açılır.', 'the Norindell settings window opens.'), 5000);
    picture(asset('ayarlar-gorunum.png'), 'pop settings');
  },
  output(rect) {
    startAct('clear', L('ses çıkışı menüsü açılır; bir aygıt seç.', 'the sound output menu opens; pick a device.'), 6000);
    menu(rect, ['Speakers (Realtek Audio)', 'Headphones (USB Headset)'], 0);
  },
  lock() {
    startAct('lock', L('bilgisayar kilitlenir.', 'the computer locks.'), 3200);
    const now = new Date(), screen = make('lockscreen');
    make('lock-icon', screen);
    make('lock-time', screen, now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }));
    make('lock-date', screen, now.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }));
  },
  sleep() {
    startAct('sleep', L('bilgisayar uyku moduna geçer.', 'the computer goes to sleep.'), 3200);
    make('moon');
  },
  snip() {
    startAct('snip', L('Windows ekran alıntısı aracı açılır; seçilen alan panoya kopyalanır.', 'the Windows snipping tool opens; the selected area is copied.'), 3400);
    const tools = make('snip-tools');
    rows(tools, 4, 'snip-tool');
    make('snip-area');
    make('flash');
    make('toast', stageFx, L('Ekran alıntısı panoya kopyalandı', 'Snip copied to clipboard'));
  },
  winsettings() {
    startAct('shade', L('Windows Ayarlar penceresi açılır.', 'Windows Settings opens.'), 3600);
    const body = windowBox(L('Ayarlar', 'Settings'), 'pop');
    rows(make('win-side', body), 7, 'line');
    rows(make('win-main', body), 6, 'tile');
  },
  theme() {
    startAct('theme', L('ada açık temaya geçer ve öyle kalır. Tekrar basınca koyu temaya döner.', 'the island switches to a light theme and stays there. Press again to switch back.'), 0);
    picture(part('light'), 'full');
    // görüntüde sekme simgeleri yok: demodaki dizilişle, açık temanın rengiyle çizilir
    const over = document.createElement('canvas'), keep = ctx, b = cur && bar();
    over.width = W; over.height = H; over.className = 'full';
    stageFx.append(over);
    if (!b) return;
    ctx = over.getContext('2d'); ink = '28,28,32'; dot = '#d9480f';
    paintTabs(b, states()[cur].tab, null);
    ctx = keep; ink = '255,255,255'; dot = '#B4B6FD';
  },
  record() {
    const count = motion().rec || 0;
    startAct('rec', L('ekran kaydı başlar; ada kayıt göstergesine döner.', 'screen recording starts; the island turns into the recording indicator.'), 6000);
    if (!count) return;
    trayOpen = false; trayView = -1; stop(); cur = null; peek = 0; draw();
    const img = picture(part('rec-0'), 'full');
    for (let i = 1; i < Math.min(count, 3); i++) later(2000 * i, () => { img.src = part('rec-' + i); });   // sayaç kareleri 2 sn arayla
    make('rec-frame');
    later(6000, () => { say.textContent = L('Canlandırma: kayıt durduruldu ve kaydedildi.', 'Simulated: recording stopped and saved.'); });
    Array.from({ length: count }, (_, i) => load(part('rec-' + i)));
  },
  folder(rect, title) {
    startAct('shade', L('klasör Dosya Gezgini\u2019nde açılır.', 'the folder opens in File Explorer.'), 3400);
    const body = windowBox(title, 'pop');
    rows(make('win-side', body), 5, 'line');
    rows(make('win-main files', body), 8, 'file');
  },
  clock(rect) {
    startAct('clear', L('şehir menüsü açılır; seçilen şehir dünya saatlerine eklenir.', 'the city menu opens; the chosen city is added to the world clocks.'), 6000);
    menu(rect, L(['Londra', 'New York', 'Tokyo', 'Berlin', 'Dubai'], ['London', 'New York', 'Tokyo', 'Berlin', 'Dubai']), -1);
  },
  app() {
    startAct('shade', L('bildirimi gönderen uygulama açılır.', 'the app that sent the notification opens.'), 3200);
    const body = windowBox(L('Uygulama', 'App'), 'pop');
    rows(make('win-main', body), 6, 'line');
  },
  copy(rect) {
    startAct('clear', L('öğe panoya kopyalanır.', 'the item is copied to the clipboard.'), 1800);
    const tip = make('copied', stageFx, L('Kopyalandı', 'Copied'));
    tip.style.left = (rect[0] + rect[2]) * 50 + '%';
    tip.style.top = rect[1] * 100 + '%';
  },
};
// src/island.cpp düğme kimliği (ve sırası) -> canlandırma
function actFor(id, arg) {
  if (id === 2) return () => ACTS.settings();
  if (id === 22) return ACTS.output;
  if (id === 23) return [ACTS.lock, ACTS.sleep, ACTS.snip, ACTS.winsettings, ACTS.theme][arg];
  if (id === 35) return ACTS.clock;
  if (id === 48) return ACTS.record;
  if (id === 51 || id === 52 || id === 53) return rect => ACTS.folder(rect, L('Kayıtlar', 'Recordings'));
  if (id === 64 || id === 66) return rect => ACTS.folder(rect, L('İndirilenler', 'Downloads'));
  if (id === 18) return ACTS.app;
  return null;
}
stageFx.addEventListener('click', e => { e.stopPropagation(); endAct(); });

// ───────── Düğmeler ─────────
// geniş küre: dar görünümdeki okun götürdüğü hal ve onun + / - ile alınmış iki hali
function globe() {
  const main = states().tab0, wide = main.go[main.buttons.findIndex(b => b[0] === WIDE)];
  if (!wide) return null;
  const at = arg => wide + '-' + states()[wide].buttons.findIndex(b => b[0] === ZOOM && b[1] === arg);
  return [at(-1), wide, at(1)];   // uzak, normal, yakın
}
// müzik çalmıyorsa küre ekranlarının o hale ait görüntüsü (yakınlaştırmalar '<hal>-in~' / '-out~' adıyla)
function levelOf(name, levels) {
  const base = name.split('~')[0];
  return !levels ? -1 : base === levels[1] + '-out' ? 0 : base === levels[1] + '-in' ? 2 : levels.indexOf(base);
}
function moodOf(name) {
  const levels = globe(), k = levelOf(name, levels);
  if (k < 0) return name;
  if (music === 'playing') return levels[k];
  const other = levels[1] + ['-out', '', '-in'][k] + (music === 'paused' ? '~paused' : '~idle');
  return states()[other] ? other : levels[k];
}
// küredeyken düğmeler: ok daraltır, + / - bir kademe, oynat düğmesi müziği değiştirir; null = bu kademenin ötesi yok
function globeTarget(name, index) {
  const levels = globe(), k = levelOf(name, levels);
  if (k < 0) return undefined;
  const [id, arg] = states()[name].buttons[index];
  if (id === WIDE) return 'tab0';
  if (id === ZOOM) return levels[k + arg] || null;
  if (id === GLOBE_HOME) return levels[1];
  if (id === MEDIA) return levels[k];
  if (id === GLOBE_SEARCH) return target('tab0', states().tab0.buttons.findIndex(b => b[0] === id));
  return undefined;
}

// Bir düğmenin götürdüğü hal; null = görüntüsü yok
function target(name, index) {
  const state = states()[name];
  if (!state || !state.buttons[index]) return null;
  const [id, arg] = state.buttons[index];
  // ses sürgüsünden ayarlanmış haldeyken sessize alma: ses sayfasının sonucu
  if (id === MUTE && name.startsWith('tab4-vol')) return target('tab4', index);
  const onGlobe = globeTarget(name, index);
  if (onGlobe !== undefined) return onGlobe;
  if (state.go && state.go[index]) return state.go[index];
  if ((name === 'tab0-paused' || name === 'tab0-idle') && (id === WIDE || id === GLOBE_SEARCH)) {
    const twin = states().tab0.buttons.findIndex(b => b[0] === id);
    return twin < 0 ? null : target('tab0', twin);
  }
  // aynı düğmeye ikinci basış: geldiği hale dön
  if (name === 'tab0-paused' && id === MEDIA && arg === 0) return 'tab0';
  const cut = name.lastIndexOf('-');
  if (cut < 0) return null;
  const parent = name.slice(0, cut), from = states()[parent];
  const came = from && from.buttons[+name.slice(cut + 1)];
  if (TOGGLES.has(id) && came && came[0] === id && came[1] === arg) return parent;
  const up = parent.lastIndexOf('-');
  if (TOGGLES.has(id) && came && up >= 0) {
    const root = states()[parent.slice(0, up)], first = root.buttons[+parent.slice(up + 1)];
    if (first && first[0] === id) return target(parent.slice(0, up), root.buttons.findIndex(b => b[0] === came[0] && b[1] === came[1]));
  }
  if (came && came[0] === GLOBE_SEARCH) {
    const same = from.buttons.findIndex(b => b[0] === id && b[1] === arg);
    return same >= 0 ? target(parent, same) : null;
  }
  // gezinme düğmeleri: bir önceki haldeki sonuç kullanılır (silme / işaretleme gibi işlemler geri gelmesin diye yalnız bunlar)
  if (from && NAVIGATE.has(id)) {
    const same = from.buttons.findIndex(b => b[0] === id && b[1] === arg);
    if (same >= 0) return target(parent, same);
  }
  return null;
}

function go(name, button) {
  if (!name || !states()[name]) { say.textContent = button && button[0] === ZOOM ? L('Demoda küre bir kademe yaklaşıp uzaklaşıyor.', 'In the demo the globe zooms one step each way.') : demo.dataset.none; return; }
  say.textContent = ' ';
  if (button && button[0] === MEDIA) {
    if (button[1] === 0) music = music === 'paused' ? 'playing' : 'paused';
    else if (button[1] === 1 || button[1] === 2) {   // parça değişti: adı ve sözleri değişir, duraklatılmışsa öyle kalır
      track = (track + (button[1] === 1 ? 1 : 2)) % TRACKS.length;
      seekTo(60);
      scroll = lineIndex(60);
      name = 'tab0';
    }
  }
  // genişletme okuyla dönülen hal ana sayfanın kendisidir
  if (button && button[0] === WIDE && !states()[name].buttons.some(q => q[0] === 62)) name = 'tab0';
  cur = shown(name);
  sel.field = false;
  draw();
}
const openTab = n => { trayOpen = false; trayView = -1; go(n === 0 ? home() : 'tab' + n); };
// ana sayfa ve Sözler'in müziğe göre ayrı görüntüsü var
const shown = name => name === 'tab0' ? home() : name === 'tab1' && music === 'none' && states()['tab1-idle'] ? 'tab1-idle' : moodOf(name);
const redraw = () => { hotspots(); painted = ''; };

function spot(key, label, left, top, width, height, tag = 'button') {
  const el = document.createElement(tag);
  if (tag === 'button') { el.type = 'button'; el.setAttribute('aria-label', label); el.dataset.key = key; }
  el.className = 'spot';
  el.style.cssText = 'left:' + left * 100 + '%;top:' + top * 100 + '%;width:' + width * 100 + '%;height:' + height * 100 + '%';
  layer.append(el);
  return el;
}

// sekme ve kutu içindeki simgeler: basınca açar, sürüklenince taşınır
function tabSpot(n, x, y, fromTray) {
  const el = spot((fromTray ? 'tray-' : 'tab-') + n, tabNames[n], x / W, y / H, 60 / W, 60 / H);
  el.classList.add('tab');
  el.title = tabNames[n];
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const p = point(e);
    drag = { tab: n, fromTray, startX: p.x, startY: p.y, x: p.x, y: p.y, grabX: p.x - x, grabY: p.y - y, liftAt: 0, active: false };
  });
  el.addEventListener('click', () => {
    if (swallow) return;
    if (!fromTray) openTab(n);
    else { trayView = trayView === n ? -1 : n; redraw(); }
  });
}

// Düğme adları Island::Button sırasını izler. Görselin üstünde ve dokunmatik
// düğmelerde aynı ad ve aynı işlem kullanılır.
const actionNames = {
  2: ['Ayarları aç', 'Open settings'],
  4: ['Sayaç türünü değiştir', 'Change timer mode'],
  5: ['Sayacı başlat veya duraklat', 'Start or pause timer'],
  6: ['Sayacı sıfırla', 'Reset timer'],
  8: ['Şarkıda konum değiştir', 'Seek in track'],
  9: ['Paneli açık tut', 'Keep panel open'],
  10: ['Sözleri sabitle', 'Pin lyrics'],
  11: ['Söz satırına atla', 'Jump to lyric'],
  12: ['Pano öğesini kopyala', 'Copy clipboard item'],
  13: ['Pano öğesini sabitle', 'Pin clipboard item'],
  14: ['Pano öğesini sil', 'Delete clipboard item'],
  15: ['Panoyu temizle', 'Clear clipboard'],
  16: ['Dosya seçenekleri', 'File options'],
  17: ['Raftan kaldır', 'Remove from shelf'],
  18: ['Kısayolu aç', 'Open shortcut'],
  19: ['Ses seviyesini ayarla', 'Adjust volume'],
  20: ['Parlaklığı ayarla', 'Adjust brightness'],
  21: ['Sesi aç veya kapat', 'Toggle mute'],
  22: ['Ses çıkışını seç', 'Choose audio output'],
  24: ['Ana sayfa kartına geç', 'Go to home card'],
  25: ['Yaklaşanları aç', 'Open upcoming events'],
  26: ['Yapılacak işi tamamla', 'Complete task'],
  27: ['Ajanda görünümünü seç', 'Choose agenda view'],
  28: ['Önceki ay', 'Previous month'],
  29: ['Sonraki ay', 'Next month'],
  30: ['Takvimde gün seç', 'Choose a day'],
  31: ['Hatırlatma ayarla', 'Set reminder'],
  32: ['Yazı alanını aç', 'Focus text field'],
  33: ['Yapılacak işi işaretle', 'Toggle task'],
  34: ['Yapılacak işi sil', 'Delete task'],
  35: ['Şehir saati ekle', 'Add world clock'],
  36: ['Şehir saatini kaldır', 'Remove world clock'],
  37: ['Bildirimi aç', 'Open notification'],
  38: ['Bildirimi genişlet', 'Expand notification'],
  39: ['Bildirimi kapat', 'Dismiss notification'],
  40: ['Bildirimleri temizle', 'Clear notifications'],
  41: ['Alarm saatini değiştir', 'Adjust alarm time'],
  42: ['Kaydı duraklat veya sürdür', 'Pause or resume recording'],
  43: ['Kaydı bitir', 'Stop recording'],
  44: ['Sayaç kapsülünü aç', 'Open timer capsule'],
  45: ['Bildirim kapsülünü aç', 'Open notification capsule'],
  46: ['İndirme kapsülünü aç', 'Open download capsule'],
  47: ['Pil kapsülünü aç', 'Open battery capsule'],
  48: ['Ekran kaydını başlat veya durdur', 'Start or stop screen recording'],
  49: ['Kayıtta sistem sesini değiştir', 'Toggle system audio recording'],
  50: ['Kayıtta mikrofonu değiştir', 'Toggle microphone recording'],
  51: ['Kayıt klasörünü aç', 'Open recording folder'],
  52: ['Kaydı aç', 'Open recording'],
  53: ['Kaydı klasörde göster', 'Show recording in folder'],
  54: ['Kaydı sil', 'Delete recording'],
  56: ['Sayaç süresini düzenle', 'Edit timer duration'],
  58: ['Küreyi başlangıç konumuna getir', 'Reset globe view'],
  59: ['Kürede şehir ara', 'Search for a city'],
  60: ['Şehir önerisini seç', 'Choose city suggestion'],
  61: ['Küreyi yeniden yükle', 'Reload globe'],
  62: ['Küreyi yakınlaştır veya uzaklaştır', 'Zoom globe'],
  63: ['Küre görünümünü değiştir', 'Toggle globe view'],
  64: ['İndirme klasörünü aç', 'Open downloads folder'],
  65: ['İndirme geçmişini temizle', 'Clear download history'],
  66: ['İndirmeyi aç', 'Open download'],
  67: ['Pano öğesini göster', 'Reveal clipboard item'],
  68: ['Panoyu gizle veya göster', 'Toggle clipboard privacy'],
  69: ['Pano öğesini göstermeyi onayla', 'Confirm revealing clipboard item'],
  70: ['Pano öğesini gizli tut', 'Keep clipboard item hidden'],
  71: ['Söz çarkında satıra atla', 'Jump to a line in the lyric wheel'],
};
const indexedActions = new Set([11, 12, 13, 14, 16, 17, 18, 24, 26, 27, 33, 34, 36, 37, 38, 39, 52, 53, 54, 60, 66, 67]);

function actionName(id, arg) {
  if (id === TAB) return tabNames[arg];
  if (id === MEDIA) return [
    music === 'playing' ? L('Duraklat', 'Pause') : L('Oynat', 'Play'),
    L('Sonraki parça', 'Next track'), L('Önceki parça', 'Previous track'),
  ][arg];
  if (id === 7) return arg === 0 ? 'Pomodoro' : L(arg + ' dakikalık sayaç', arg + '-minute timer');
  if (id === 23) return [
    L('Ekranı kilitle', 'Lock screen'), L('Uyku moduna al', 'Put computer to sleep'),
    L('Ekran alıntısı al', 'Take a screenshot'), L('Ayarları aç', 'Open settings'), L('Temayı değiştir', 'Change theme'),
  ][arg];
  if (!actionNames[id]) return '';
  const name = L(...actionNames[id]);
  return indexedActions.has(id) && arg >= 0 ? name + ' ' + (arg + 1) : name;
}

function showPanelActions() {
  const active = panelActions.contains(document.activeElement) ? document.activeElement.dataset.key : '';
  panelActions.replaceChildren();
  panelDetails.hidden = !compact.matches || !cur;
  if (panelDetails.hidden) return;
  for (const control of layer.querySelectorAll('button:not(.tab), button[data-key^="tray-"]')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.dataset.key = control.dataset.key;
    button.textContent = control.getAttribute('aria-label');
    button.addEventListener('click', () => control.click());
    panelActions.append(button);
    if (active === button.dataset.key) button.focus({ preventScroll: true });
  }
  if (active && !panelActions.contains(document.activeElement)) panelDetails.querySelector('summary').focus({ preventScroll: true });
}

function updateControls() {
  demo.toggleAttribute('data-touch', compact.matches);
  layer.inert = island.inert = compact.matches;
  showPanelActions();
}

function hotspots() {
  const focused = document.activeElement && layer.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  layer.textContent = '';
  if (!cur) { showPanelActions(); return; }
  const name = cur, b = bar();
  const pop = b && trayOpen ? popup(b) : null;
  const active = activeParts(name);
  const all = states()[name].buttons.map((button, index) => ({ button, index })).filter(q => !active.some(p => within(q.button, p.rect)));
  active.forEach(p => p.buttons.forEach(([button, press]) => all.push({ button, press })));
  all.forEach(({ button, index, press }) => {
    const [id, arg, left, top, right, bottom] = button;
    if (right - left <= 0 || bottom - top <= 0 || (DRAG_ONLY.has(id) && !(press && id === FIELD)) || id === TRAY_ITEM || (b && (id === TAB || id === TRAY))) return;
    // açık kutunun altında kalan düğmeler basılamaz
    if (pop && left * W < pop.x + pop.w && right * W > pop.x && top * H < pop.y + pop.h && bottom * H > pop.y) return;
    if (SEEKS.has(id) && music === 'none') return;
    const label = actionName(id, arg);
    if (!label) return;
    const below = id === LYRIC && !all.some(q => q.button[0] === LYRIC && q.button[1] > arg) ? 60 / H : 0;
    const el = spot(id + '-' + arg, label, left, top, right - left, bottom - top + below);
    // parça düğmesi ve parçalı ekranların ortak düğmeleri: görüntü değişmez, üstteki parça ya da sayfa değişir
    const shared = id === 12 || id === 37 || id === HOME_DOT || SEEKS.has(id) || id === VOLUME;
    const local = press && !actFor(id, arg) && !shared ? press
      : id === AGENDA_SEG && parts() ? () => { sel.view = arg; sel.field = false; }
      : id === HOME_DOT && parts() && page2() ? () => { cur = arg ? page2() : home(); draw(); }
      : id === UPCOMING && press === undefined && states()[name].tab === 0 ? () => openTab(6)
      : null;
    if (local) {
      el.addEventListener('click', e => { e.stopPropagation(); say.textContent = ' '; local(); redraw(); });
      return;
    }
    if (SEEKS.has(id)) {
      el.classList.add('seek');
      // satırlar kayarak çizildiği için basılan satır konumdan bulunur (paintTab ve paintCard yerleri); boşluk tıklanmaz
      const lineAt = e => {
        if (!e.detail && e.type === 'click') return lineIndex(position());   // klavye: çalan satır
        const p = point(e), y0 = id === LYRIC ? (style === 'notch' ? 359 : 365) : (top + bottom) / 2 * H, step = id === LYRIC ? 60 : 44;
        const i = Math.round(scroll + (p.y - y0) / step);
        if (i < 0 || i >= lines().length || Math.abs(p.y - (y0 + (i - scroll) * step)) > step * 0.45) return null;
        const x0 = left * W + (id === LYRIC ? 16 : 4);
        const size = id === LYRIC ? 32 : 2 * (16 - 2.5 * Math.min(Math.abs(i - scroll), 1));
        return p.x >= x0 - 8 && p.x <= x0 + Math.min(width(lines()[i], size, id === LYRIC ? 700 : 800), (right - left) * W) + 8 ? i : null;
      };
      el.addEventListener('click', e => {
        if (id === SEEK) {
          const box = el.getBoundingClientRect();
          seekTo((e.detail ? clamp((e.clientX - box.left) / box.width, 0, 1) : 0.5) * DURATION);
          return;
        }
        const i = lineAt(e);
        if (i !== null) seekTo(52 + 4 * i);
      });
      if (id !== SEEK) el.addEventListener('pointermove', e => { el.style.cursor = lineAt(e) === null ? 'default' : 'pointer'; });
    } else if (id === VOLUME) {
      el.addEventListener('click', e => {
        const box = el.getBoundingClientRect(), at = e.detail ? (e.clientX - box.left) / box.width : 0.5;
        go('tab4-vol' + Math.max(0, Math.min(100, Math.round(at * 4) * 25)));
      });
    } else if (actFor(id, arg)) {
      el.addEventListener('click', e => { e.stopPropagation(); actFor(id, arg)([left, top, right, bottom]); });
    } else {
      const to = index === undefined ? null : target(name, index);
      // bildirime ve pano öğesine basmanın görüntüsü yoksa: uygulama açma / kopyalama canlandırılır
      const instead = !to && (id === 37 ? ACTS.app : id === 12 ? ACTS.copy : null);
      el.addEventListener('click', e => {
        if (instead) { e.stopPropagation(); instead([left, top, right, bottom]); } else go(to, button);
      });
    }
  });
  if (b) {
    order.forEach((n, k) => tabSpot(n, b.slot(k), b.y0, false));
    const el = spot('tray', demo.dataset.tray, b.tray.x / W, b.tray.y / H, 60 / W, 60 / H);
    el.title = demo.dataset.tray;
    el.addEventListener('click', () => { trayOpen = !trayOpen; if (!trayOpen) trayView = -1; say.textContent = ' '; redraw(); });
  }
  if (pop) {
    spot('', '', pop.x / W, pop.y / H, pop.w / W, pop.h / H, 'span').style.cursor = 'default';
    hiddenTabs().forEach((n, k) => tabSpot(n, pop.x + 16 + k * 72, pop.y + 16, true));
  }
  if (focused) layer.querySelector('[data-key="' + focused + '"]')?.focus({ preventScroll: true });
  showPanelActions();
}

// ───────── Sürükleme (tabDragMove / tabDragEnd ile aynı kurallar) ─────────
function point(e) { const box = shots.getBoundingClientRect(); return { x: (e.clientX - box.left) / box.width * W, y: (e.clientY - box.top) / box.height * H }; }
window.addEventListener('pointermove', e => {
  if (!drag) return;
  const p = point(e);
  drag.x = p.x;
  drag.y = p.y;
  if (!drag.active && (Math.abs(p.x - drag.startX) > 12 || Math.abs(p.y - drag.startY) > 12)) {
    drag.active = true;
    drag.liftAt = performance.now();
    shots.classList.add('dragging');
  }
});
function endDrag(e, cancelled) {
  if (!drag) return;
  const d = drag, b = cur && bar();
  drag = null;
  shots.classList.remove('dragging');
  painted = '';
  if (!d.active) return;                     // kısa basış: tıklama olayı sekmeyi açar
  swallow = true;
  setTimeout(() => { swallow = false; }, 0);
  if (cancelled || !b) return;
  const p = point(e);
  d.x = p.x;
  d.y = p.y;
  const a = aim(b, d);
  if (d.fromTray) {
    // kutudan menüye bırakılırsa geri yerleşir; kutuya ya da menünün altına bırakılırsa yerinde kalır
    if (!a.atBar || a.over || order.includes(d.tab)) return;
    order.splice(dropSlot(b, a.dropX, order.length), 0, d.tab);
    if (trayView === d.tab) trayView = -1;
  } else {
    order = order.filter(n => n !== d.tab);
    if (a.over) {
      trayOpen = true;
      if (states()[cur].tab === d.tab) cur = home();
    } else {
      order.splice(dropSlot(b, a.dropX, order.length), 0, d.tab);
    }
  }
  draw();
}
window.addEventListener('pointerup', e => endDrag(e, false));
window.addEventListener('pointercancel', e => endDrag(e, true));

// ───────── Açma / kapama ─────────
// uygulamadaki "tıklayınca aç" ayarı: üzerine gelmek pil kapsülünü çıkarır, tıklamak paneli açar
function open() {
  if (cur) return;
  stop();
  play('open-' + mood(), 0, () => { peek = 0; hover = false; cur = home(); draw(); });
}
function close() {
  trayOpen = false; trayView = -1; drag = null;
  say.textContent = ' ';
  if (!cur) return;
  // kapanma kareleri ana sayfadan başlar: başka sekmedeyken içerik solduktan sonraki kareden sürdürülür
  const from = states()[cur].tab === 0 ? 0 : 3;
  stop();
  play('close-' + mood(), from, () => { cur = null; peek = 0; draw(); });
}
const closing = () => !!move && move.name.startsWith('close');
const resting = () => !cur && !move;
// kapalı ada ve (ayrılmışsa) pil kapsülü: 1 = ada, 2 = kapsül
function zone(p) {
  const at = PILL[style], grow = grown();
  if (p.y > at.hit || p.x < at.left - grow - 30) return 0;
  if (p.x <= at.right + grow + 20) return 1;
  return peek > 1 && p.x <= 1305 + grow ? 2 : 0;
}
function setHover(on) {
  if (on && !hover && !still) frames('peek-' + mood());
  hover = on;
  shots.style.cursor = on ? 'pointer' : '';
}

island.addEventListener('click', e => {
  if (e.detail) return;                          // fare ve dokunma aşağıda, konuma göre işlenir
  open();
  $('.demo-quick button').focus({ preventScroll: true });
});
island.addEventListener('focus', () => { if (island.matches(':focus-visible')) setHover(true); });
island.addEventListener('blur', () => setHover(false));

// Panelin (görüntünün %9-91 eni, üst %73'ü) dışı: fare uzaklaşınca ya da dokununca kapanır
const outside = e => { const p = point(e); return p.x < 0.09 * W || p.x > 0.91 * W || p.y > 0.73 * H; };
shots.addEventListener('pointermove', e => {
  if (compact.matches || e.pointerType !== 'mouse' || drag) return;
  if (acting) return;
  if (resting()) setHover(zone(point(e)) > 0);
  else if (cur && outside(e)) close();
  else if (closing() && cur) { stop(); draw(); }
});
shots.addEventListener('click', e => {
  // basılan düğme yeniden çizimde sayfadan kalkmış olabilir: closest yerine kendi sınıfına bakılır (klavyeyle basış paneli kapatmasın)
  if (compact.matches || acting || swallow || e.target.matches('.spot:not(.island)')) return;
  if (cur) { if (outside(e)) close(); return; }
  const hit = e.detail ? zone(point(e)) : 0;
  if (!hit || closing()) return;
  touched = true; setHover(false);
  if (hit === 2) { stop(); peek = 0; cur = 'tab5'; draw(); }   // kapsüle tıklamak Cihazlar sekmesini açar
  else open();
});
shots.addEventListener('pointerleave', e => {
  if (compact.matches || e.pointerType !== 'mouse') return;
  setHover(false);
  if (e.relatedTarget instanceof Node && demo.contains(e.relatedTarget)) return;
  if (touched && !drag && !acting && cur) close();
});
shots.addEventListener('pointerenter', () => { touched = true; });

demo.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (acting) endAct();
  else if (cur) {
    close();
    $('.demo-quick button').focus({ preventScroll: true });
  }
});
demo.addEventListener('click', e => {
  const b = e.target.closest('button[data-go], button[data-style], button[data-music], button[data-panel]');
  if (!b) return;
  touched = true;
  endAct();
  say.textContent = ' ';
  const d = b.dataset;
  if (d.go) {
    stop();
    const n = +d.go.slice(3);
    // kutudaki sekme üst menüde yoktur: kutuyu açıp küçük penceresini gösterir
    if (order.includes(n)) openTab(n);
    else { if (!cur) cur = home(); trayOpen = true; trayView = n; draw(); }
  } else if (d.style || d.music) {
    const activeTab = cur && 'tab' + states()[cur].tab;
    stop(); peek = 0; sel = fresh(); trayOpen = false; trayView = -1;
    if (d.style) style = d.style;
    if (d.music) music = d.music;
    cur = activeTab ? shown(activeTab) : null;
    draw();
  } else if ('panel' in d) {
    if (cur) close(); else open();
  }
});

compact.addEventListener('change', updateControls);
draw();
updateControls();
$$('.demo-quick, .demo-more').forEach(el => { el.inert = false; });
demo.setAttribute('data-ready', '');
document.fonts.load('800 32px Figtree').then(() => { painted = ''; }).catch(() => {});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !animationFrame) animationFrame = requestAnimationFrame(tick);
  }).observe($('.screen'));
} else {
  visible = true;
  animationFrame = requestAnimationFrame(tick);
}
})();
