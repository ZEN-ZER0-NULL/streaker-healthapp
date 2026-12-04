/* STREAKER – leichte tägliche Routine mit Streak.
   Alles lokal: Daten nur in localStorage, keine externen Requests, kein Tracking. */
'use strict';

const STORE_KEY = 'streaker.v1';
const APP_VERSION = '1.1.0';

/* ---------- Standard-Routine (Texte exakt nach Vorgabe) ---------- */

const STRENGTH_HINT = 'Weiteratmen, nicht pressen. Rücken gerade.';
const STRETCH_HINT = 'Nur leichtes Ziehen, nie Schmerz, nicht wippen.';

const DEFAULT_ROUTINES = {
  full: [
    {
      id: 'warmup',
      title: 'Aufwärmen',
      type: 'timer',
      hint: '',
      items: [{ name: 'Indoor-Bike', text: 'Locker.', value: 300, sides: false }],
    },
    {
      id: 'strength',
      title: 'Kraft',
      type: 'check',
      hint: STRENGTH_HINT,
      items: [
        { name: 'Kniebeugen', text: 'Nur so tief wie angenehm, Hände am Bike.', value: 8, sides: false },
        { name: 'Liegestütze', text: 'Am Bike-Lenker oder an der Wand.', value: 8, sides: false },
        { name: 'Bein nach hinten strecken', text: 'Im Stehen. Po anspannen, kein Hohlkreuz.', value: 8, sides: true },
        { name: 'Wadenheben', text: '', value: 12, sides: false },
      ],
    },
    {
      id: 'stretch',
      title: 'Stretching',
      type: 'timer',
      hint: STRETCH_HINT,
      items: [
        { name: 'Brust/Schultern', text: 'Arm seitlich ans Bike oder an die Wand, Körper leicht wegdrehen ohne Rücken zu verdrehen.', value: 15, sides: true },
        { name: 'Nacken', text: 'Ohr Richtung Schulter.', value: 15, sides: true },
        { name: 'Hüftbeuger', text: 'Kleiner Ausfallschritt, Oberkörper aufrecht, Becken leicht nach vorn kippen.', value: 15, sides: true },
        { name: 'Oberschenkel vorn', text: 'Ferse zum Po, am Bike festhalten.', value: 15, sides: true },
        { name: 'Waden', text: 'Ausfallschritt, hintere Ferse am Boden.', value: 15, sides: true },
        { name: 'Abschluss', text: 'Aufrecht stehen, Schultern locker, langes Ausatmen (länger aus als ein).', value: 30, sides: false },
      ],
    },
  ],
  mini: [
    {
      id: 'warmup',
      title: 'Aufwärmen',
      type: 'timer',
      hint: '',
      items: [{ name: 'Indoor-Bike', text: 'Locker.', value: 120, sides: false }],
    },
    {
      id: 'strength',
      title: 'Kraft',
      type: 'check',
      hint: STRENGTH_HINT,
      items: [
        { name: 'Kniebeugen', text: 'Nur so tief wie angenehm, Hände am Bike.', value: 5, sides: false },
        { name: 'Liegestütze', text: 'Am Bike-Lenker oder an der Wand.', value: 5, sides: false },
      ],
    },
    {
      id: 'stretch',
      title: 'Stretching',
      type: 'timer',
      hint: STRETCH_HINT,
      items: [
        { name: 'Nacken', text: 'Ohr Richtung Schulter.', value: 15, sides: true },
        { name: 'Abschluss', text: 'Aufrecht stehen, Schultern locker, langes Ausatmen (länger aus als ein).', value: 30, sides: false },
      ],
    },
  ],
};

const DEFAULT_SETTINGS = {
  dayBoundary: '04:00',
  sound: true,
  vibrate: true,
  voice: true,
  prepSeconds: 5,
  routines: DEFAULT_ROUTINES,
};

const clone = (o) => JSON.parse(JSON.stringify(o));

/* ---------- Speicher ---------- */

function freshState() {
  return { version: 1, settings: clone(DEFAULT_SETTINGS), days: {} };
}

function normalize(raw) {
  const s = freshState();
  if (!raw || typeof raw !== 'object') return s;
  const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  if (typeof rs.dayBoundary === 'string' && /^\d{2}:\d{2}$/.test(rs.dayBoundary)) s.settings.dayBoundary = rs.dayBoundary;
  for (const k of ['sound', 'vibrate', 'voice']) if (typeof rs[k] === 'boolean') s.settings[k] = rs[k];
  if (Number.isFinite(rs.prepSeconds)) s.settings.prepSeconds = clampInt(rs.prepSeconds, 0, 30);
  if (rs.routines && typeof rs.routines === 'object') {
    for (const mode of ['full', 'mini']) {
      const blocks = rs.routines[mode];
      if (!Array.isArray(blocks)) continue;
      s.settings.routines[mode] = s.settings.routines[mode].map((def) => {
        const b = blocks.find((x) => x && x.id === def.id);
        if (!b) return def;
        return {
          ...def,
          hint: typeof b.hint === 'string' ? b.hint : def.hint,
          items: Array.isArray(b.items)
            ? b.items
                .filter((it) => it && typeof it === 'object')
                .map((it) => ({
                  name: String(it.name ?? '').slice(0, 80),
                  text: String(it.text ?? '').slice(0, 400),
                  value: clampInt(it.value, 1, 3600),
                  sides: !!it.sides,
                }))
            : def.items,
        };
      });
    }
  }
  if (raw.days && typeof raw.days === 'object') {
    for (const [k, d] of Object.entries(raw.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !d || typeof d !== 'object') continue;
      s.days[k] = {
        mode: d.mode === 'mini' ? 'mini' : 'full',
        done: d.done === 'full' || d.done === 'mini' ? d.done : null,
        progress: d.progress && typeof d.progress === 'object' ? d.progress : {},
      };
    }
  }
  return s;
}

function clampInt(v, min, max) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function load() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORE_KEY)));
  } catch {
    return freshState();
  }
}

let state = load();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    toast('Speichern nicht möglich. Ist der Speicher voll?');
  }
}

/* ---------- Datum & Tagesgrenze ---------- */

const pad = (n) => String(n).padStart(2, '0');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function boundaryMinutes() {
  const [h, m] = state.settings.dayBoundary.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Der "Tag" beginnt erst zur Tagesgrenze (Standard 04:00). */
function todayKey(now = new Date()) {
  const d = new Date(now.getTime() - boundaryMinutes() * 60000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function keyToUTC(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function utcToKey(d) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function addDays(k, n) {
  const d = keyToUTC(k);
  d.setUTCDate(d.getUTCDate() + n);
  return utcToKey(d);
}

/** Montag der Woche (Mo–So) als Schlüssel. */
function weekOf(k) {
  const wd = (keyToUTC(k).getUTCDay() + 6) % 7;
  return addDays(k, -wd);
}

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function longDate(k) {
  const d = keyToUTC(k);
  const wd = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getUTCDay()];
  return `${wd}, ${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`;
}

/* ---------- Streak & Joker ----------
   Regel: 1 Joker pro Woche (Mo–So). Er überbrückt automatisch genau einen verpassten Tag
   zwischen zwei erledigten Tagen. Ist der Tag nach der Lücke "heute" und noch offen, gilt
   der Joker vorläufig, damit die Streak nicht schon am Morgen bricht. Joker-Tage halten die
   Streak, zählen aber nicht als Trainingstag. */

function computeStreaks() {
  const today = todayKey();
  const isDone = (k) => !!(state.days[k] && state.days[k].done);
  const doneKeys = Object.keys(state.days).filter(isDone).sort();
  const status = {};
  const usedWeeks = new Set();
  let run = 0;
  let best = 0;
  let pendingFreeze = null;
  if (doneKeys.length) {
    let lastDone = false;
    for (let k = doneKeys[0]; k <= today; k = addDays(k, 1)) {
      if (isDone(k)) {
        run++;
        status[k] = state.days[k].done;
      } else if (k !== today) {
        const next = addDays(k, 1);
        const nextOk = next === today || isDone(next);
        const wk = weekOf(k);
        if (run > 0 && lastDone && nextOk && !usedWeeks.has(wk)) {
          status[k] = 'frozen';
          usedWeeks.add(wk);
          if (next === today && !isDone(today)) pendingFreeze = k;
        } else {
          run = 0;
        }
      }
      lastDone = isDone(k);
      best = Math.max(best, run);
    }
  }
  return {
    status,
    current: run,
    best,
    jokerUsedThisWeek: usedWeeks.has(weekOf(today)),
    pendingFreeze,
    total: doneKeys.length,
  };
}

/* ---------- Tagesfortschritt ---------- */

function dayRecord(k = todayKey(), create = true) {
  if (!state.days[k] && create) state.days[k] = { mode: 'full', done: null, progress: {} };
  return state.days[k];
}

function modeProgress(rec, mode) {
  if (!rec.progress[mode]) rec.progress[mode] = { blocks: {}, checks: {} };
  return rec.progress[mode];
}

function blockDone(rec, mode, block) {
  const p = modeProgress(rec, mode);
  if (block.type === 'check') {
    return block.items.length > 0 && block.items.every((_, i) => p.checks[`${block.id}:${i}`]);
  }
  return !!p.blocks[block.id];
}

function updateDone(rec) {
  const r = state.settings.routines;
  const allDone = (mode) => r[mode].every((b) => blockDone(rec, mode, b));
  rec.done = allDone('full') ? 'full' : allDone('mini') ? 'mini' : null;
}

/* ---------- Ton, Vibration, Sprache, Wake Lock ---------- */

let audioCtx = null;

function ensureAudio() {
  if (!state.settings.sound) return null;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

function beep(freq = 880, dur = 0.15, delay = 0, vol = 0.25) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function vibrate(pattern) {
  if (state.settings.vibrate && navigator.vibrate) navigator.vibrate(pattern);
}

/** Nur Stimmen, die auf dem Gerät liegen (localService). Online-Stimmen würden Text an Dritte senden. */
function localGermanVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices().filter((v) => v.localService && /^de\b/i.test(v.lang));
  return voices[0] || null;
}
// Stimmen früh laden lassen (Chrome liefert sie asynchron).
if ('speechSynthesis' in window) speechSynthesis.getVoices();

function say(text) {
  if (!state.settings.voice) return false;
  const voice = localGermanVoice();
  if (!voice) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.95;
    speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

let wakeLock = null;
async function lockScreen() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    }
  } catch {
    wakeLock = null;
  }
}
function unlockScreen() {
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
}

/* ---------- Timer ---------- */

let timer = null; // { mode, block, phases, idx, endAt, remaining, paused, interval }

function buildPhases(block) {
  const prep = state.settings.prepSeconds;
  const phases = [];
  block.items.forEach((item, i) => {
    const sides = item.sides ? [1, 2] : [0];
    for (const side of sides) {
      const label = side === 1 ? 'Erste Seite' : side === 2 ? 'Zweite Seite' : '';
      const announce = side === 2 ? 'side' : 'item';
      if (prep > 0) phases.push({ kind: 'prep', seconds: prep, item, i, side, label, announce });
      phases.push({ kind: 'work', seconds: item.value, item, i, side, label, announce: prep > 0 ? null : announce });
    }
  });
  return phases;
}

function startTimer(mode, blockId) {
  const block = state.settings.routines[mode].find((b) => b.id === blockId);
  if (!block || !block.items.length) return;
  ensureAudio();
  const phases = buildPhases(block);
  timer = { mode, block, phases, idx: 0, endAt: Date.now() + phases[0].seconds * 1000, remaining: 0, paused: false, interval: null };
  lockScreen();
  enterPhase();
  timer.interval = setInterval(tick, 200);
  render();
}

function enterPhase() {
  const ph = timer.phases[timer.idx];
  if (ph.announce === 'side') {
    vibrate(150);
    if (!say('Seite wechseln')) {
      beep(660, 0.12);
      beep(660, 0.12, 0.2);
    }
  } else if (ph.announce === 'item') {
    if (!say(ph.item.name)) beep(880, 0.15);
  } else if (ph.kind === 'work') {
    beep(880, 0.15);
  }
}

function tick() {
  if (!timer || timer.paused) return;
  const now = Date.now();
  let changed = false;
  while (now >= timer.endAt) {
    if (timer.idx >= timer.phases.length - 1) {
      finishTimer();
      return;
    }
    timer.idx++;
    timer.endAt += timer.phases[timer.idx].seconds * 1000;
    changed = true;
  }
  if (changed) {
    enterPhase();
    render();
  } else paintTimer();
}

function togglePause() {
  if (!timer) return;
  if (timer.paused) {
    timer.endAt = Date.now() + timer.remaining;
    timer.paused = false;
    lockScreen();
  } else {
    timer.remaining = Math.max(0, timer.endAt - Date.now());
    timer.paused = true;
    unlockScreen();
  }
  render();
}

function skipPhase() {
  if (!timer) return;
  if (timer.idx >= timer.phases.length - 1) return finishTimer();
  timer.idx++;
  timer.endAt = Date.now() + timer.phases[timer.idx].seconds * 1000;
  if (timer.paused) timer.remaining = timer.phases[timer.idx].seconds * 1000;
  enterPhase();
  render();
}

function stopTimer() {
  if (!timer) return;
  clearInterval(timer.interval);
  timer = null;
  unlockScreen();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function finishTimer() {
  const { mode, block } = timer;
  stopTimer();
  beep(784, 0.25);
  beep(988, 0.25, 0.3);
  beep(1175, 0.5, 0.6);
  vibrate([200, 100, 200, 100, 400]);
  const rec = dayRecord();
  const before = rec.done;
  modeProgress(rec, mode).blocks[block.id] = true;
  updateDone(rec);
  save();
  render();
  if (!before && rec.done) setTimeout(() => toast('Tag erledigt.'), 1200);
  else toast(`${block.title} erledigt.`);
}

function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return String(sec);
  return `${Math.floor(sec / 60)}:${pad(sec % 60)}`;
}

function paintTimer() {
  const clock = document.getElementById('clock');
  if (!clock || !timer) return;
  const ph = timer.phases[timer.idx];
  const left = (timer.paused ? timer.remaining : timer.endAt - Date.now()) / 1000;
  clock.textContent = fmtClock(left);
  const bar = document.getElementById('bar');
  if (bar) bar.style.width = `${Math.min(100, Math.max(0, (1 - left / ph.seconds) * 100))}%`;
}

/* ---------- Rendering ---------- */

const app = document.getElementById('app');
const nav = document.getElementById('nav');
let view = 'today';
let calMonth = null; // 'YYYY-MM'
let armed = null; // Zwei-Tipp-Bestätigung

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}

function render() {
  nav.hidden = !!timer;
  for (const b of nav.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  if (timer) app.innerHTML = renderTimer();
  else if (view === 'calendar') app.innerHTML = renderCalendar();
  else if (view === 'settings') app.innerHTML = renderSettings();
  else app.innerHTML = renderToday();
  if (timer) paintTimer();
}

function itemAmount(block, item) {
  if (block.type === 'timer') return item.sides ? `je Seite ${item.value} s` : fmtDuration(item.value);
  return item.sides ? `je Seite ${item.value} Wdh.` : `${item.value} Wdh.`;
}

function fmtDuration(sec) {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} Min ${s} s` : `${m} Min`;
}

function blockTotal(block) {
  return block.items.reduce((a, it) => a + it.value * (it.sides ? 2 : 1), 0);
}

function renderToday() {
  const k = todayKey();
  const rec = dayRecord(k, false) || { mode: 'full', done: null, progress: {} };
  const mode = rec.mode;
  const st = computeStreaks();
  const blocks = state.settings.routines[mode];
  let jokerLine = st.jokerUsedThisWeek ? 'Joker diese Woche: eingesetzt' : 'Joker diese Woche: verfügbar';
  if (st.pendingFreeze) jokerLine = 'Der Wochen-Joker überbrückt gestern.';

  const doneCard = rec.done
    ? `<div class="card hint"><b>Erledigt.</b> ${rec.done === 'mini' ? 'Mini-Tag, zählt für die Streak.' : 'Der Tag zählt für die Streak.'}</div>`
    : '';

  const blockHtml = blocks
    .map((b) => {
      const isDoneB = blockDone(rec, mode, b);
      const head = `<div class="block-head"><h2>${esc(b.title)}</h2><span class="badge ${isDoneB ? 'ok' : ''}">${
        isDoneB ? '✓ erledigt' : b.type === 'timer' ? fmtDuration(blockTotal(b)) : plural(b.items.length, 'Übung', 'Übungen')
      }</span></div>`;
      const hint = b.hint ? `<p class="hint">${esc(b.hint)}</p>` : '';
      if (b.type === 'check') {
        const p = (rec.progress[mode] && rec.progress[mode].checks) || {};
        const list = b.items
          .map((it, i) => {
            const on = !!p[`${b.id}:${i}`];
            return `<button class="check" role="checkbox" aria-checked="${on}" data-act="check" data-block="${b.id}" data-i="${i}">
              <span class="box" aria-hidden="true">${on ? '✓' : ''}</span>
              <span><span class="name">${esc(it.name)} · ${esc(itemAmount(b, it))}</span>${it.text ? `<small>${esc(it.text)}</small>` : ''}</span>
            </button>`;
          })
          .join('');
        return `<section class="card options">${head}${hint}${list}</section>`;
      }
      const list = b.items
        .map((it) => `<li><b>${esc(it.name)}</b> · ${esc(itemAmount(b, it))}${it.text ? `<br><span class="muted small">${esc(it.text)}</span>` : ''}</li>`)
        .join('');
      return `<section class="card options">${head}${hint}<ul class="small">${list}</ul>
        ${
          isDoneB
            ? `<button class="quiet" data-act="undo-block" data-block="${b.id}">Als offen markieren</button>`
            : `<button class="primary big" data-act="start" data-block="${b.id}">Timer starten</button>
               <button class="quiet" data-act="mark-block" data-block="${b.id}">Ohne Timer abhaken</button>`
        }</section>`;
    })
    .join('');

  return `<div class="screen layout-split">
    <aside class="side-col">
      <header>
        <h1>Heute</h1>
        <p class="muted">${esc(longDate(k))}</p>
      </header>
      <div class="stats">
        <div class="card stat"><b>${st.current}</b><span class="muted small">aktuelle Streak</span></div>
        <div class="card stat"><b>${st.best}</b><span class="muted small">längste Streak</span></div>
      </div>
      <p class="muted small">${jokerLine}</p>
      <div class="row" role="group" aria-label="Routine wählen">
        <button class="chip" data-act="mode" data-mode="full" aria-pressed="${mode === 'full'}">Normal</button>
        <button class="chip" data-act="mode" data-mode="mini" aria-pressed="${mode === 'mini'}">Mini-Tag</button>
      </div>
      ${mode === 'mini' ? '<p class="muted small">Kurze Variante für schlechte Tage. Zählt genauso für die Streak.</p>' : ''}
      ${doneCard}
      <div class="desktop-only">${monthCard(k.slice(0, 7), st, false).html}</div>
      ${updateReady ? '<button class="secondary" data-act="update">Neue Version bereit · jetzt laden</button>' : ''}
    </aside>
    <div class="main-col">${blockHtml}</div>
  </div>`;
}

function renderTimer() {
  const ph = timer.phases[timer.idx];
  const works = timer.phases.filter((p) => p.kind === 'work');
  const workIdx = timer.phases.slice(0, timer.idx + 1).filter((p) => p.kind === 'work').length || 1;
  const next = timer.phases.slice(timer.idx + 1).find((p) => p.kind === 'work');
  const prepText = ph.side === 2 ? 'Seite wechseln' : 'Gleich: in Position gehen';
  return `<div class="screen timer-screen">
    <div class="timer-top">
      <p class="muted small">${esc(timer.block.title)} · ${Math.min(workIdx, works.length)} von ${works.length}</p>
      ${timer.block.hint ? `<p class="hint">${esc(timer.block.hint)}</p>` : ''}
    </div>
    <div class="timer-now">
      <div class="name">${esc(ph.item.name)}</div>
      <div class="side">${ph.kind === 'prep' ? esc(prepText) : esc(ph.label)}</div>
      ${ph.item.text ? `<p class="muted">${esc(ph.item.text)}</p>` : ''}
    </div>
    <div class="timer-clock">
      <div class="clock ${ph.kind === 'prep' ? 'prep' : ''}" id="clock" role="timer" aria-live="off">0</div>
      <div class="progress"><i id="bar"></i></div>
      <p class="muted small">${next ? `Danach: ${esc(next.item.name)}${next.label ? ' · ' + esc(next.label) : ''}` : 'Danach: fertig'}</p>
    </div>
    <div class="options timer-controls">
      <button class="primary big" data-act="pause">${timer.paused ? 'Weiter' : 'Pause'}</button>
      <div class="row">
        <button class="secondary" data-act="skip">Überspringen</button>
        <button class="quiet" data-act="stop">Beenden</button>
      </div>
      <p class="muted small desktop-only kbd-hint"><kbd>Leertaste</kbd> Pause · <kbd>→</kbd> Überspringen · <kbd>Esc</kbd> Beenden</p>
    </div>
  </div>`;
}

function monthCard(month, st, withNav) {
  const today = todayKey();
  const [y, m] = month.split('-').map(Number);
  const lead = (keyToUTC(`${month}-01`).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let cells = WEEKDAYS.map((w) => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div></div>';
  let full = 0;
  let mini = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const k = `${month}-${pad(d)}`;
    const s = st.status[k] || '';
    if (s === 'full') full++;
    if (s === 'mini') mini++;
    const label = s === 'full' ? 'erledigt' : s === 'mini' ? 'Mini-Tag' : s === 'frozen' ? 'Joker' : 'kein Eintrag';
    cells += `<div class="d ${s} ${k === today ? 'today' : ''} ${k > today ? 'future' : ''}" title="${label}" aria-label="${d}. ${label}">${d}</div>`;
  }
  const prev = utcToKey(new Date(Date.UTC(y, m - 2, 1))).slice(0, 7);
  const next = utcToKey(new Date(Date.UTC(y, m, 1))).slice(0, 7);
  const title = `<h2>${MONTHS[m - 1]} ${y}</h2>`;
  const head = withNav
    ? `<div class="block-head">
        <button class="icon-btn" data-act="cal" data-month="${prev}" aria-label="Vormonat">‹</button>
        ${title}
        <button class="icon-btn" data-act="cal" data-month="${next}" aria-label="Nächster Monat" ${next > today.slice(0, 7) ? 'disabled' : ''}>›</button>
      </div>`
    : `<div class="block-head">${title}</div>`;
  const html = `<section class="card options">
      ${head}
      <div class="cal">${cells}</div>
      <div class="legend">
        <span><i class="full"></i>Tag erledigt</span>
        <span><i class="mini"></i>Mini-Tag</span>
        <span><i class="frozen"></i>Joker</span>
      </div>
    </section>`;
  return { html, full, mini };
}

function renderCalendar() {
  const today = todayKey();
  if (!calMonth) calMonth = today.slice(0, 7);
  const st = computeStreaks();
  const [y, m] = calMonth.split('-').map(Number);
  const monthKey = (off) => utcToKey(new Date(Date.UTC(y, m - 1 + off, 1))).slice(0, 7);
  const cur = monthCard(calMonth, st, true);
  // Auf großen Bildschirmen zusätzlich die zwei Vormonate daneben.
  const extra = [monthKey(-2), monthKey(-1)].map((mk) => `<div class="desktop-only">${monthCard(mk, st, false).html}</div>`).join('');
  return `<div class="screen">
    <header><h1>Kalender</h1></header>
    <div class="stats stats-wide">
      <div class="card stat"><b>${st.current}</b><span class="muted small">aktuelle Streak</span></div>
      <div class="card stat"><b>${st.best}</b><span class="muted small">längste Streak</span></div>
      <div class="card stat desktop-only"><b>${st.total}</b><span class="muted small">Tage insgesamt</span></div>
      <div class="card stat desktop-only"><b>${cur.full + cur.mini}</b><span class="muted small">Tage im ${MONTHS[m - 1]}</span></div>
    </div>
    <div class="months">${extra}<div>${cur.html}</div></div>
    <p class="muted small">Im ${MONTHS[m - 1]}: ${plural(cur.full, 'normaler Tag', 'normale Tage')}, ${plural(cur.mini, 'Mini-Tag', 'Mini-Tage')}. Insgesamt ${plural(st.total, 'Tag', 'Tage')}.</p>
  </div>`;
}

function renderRoutineEditor(mode) {
  return state.settings.routines[mode]
    .map((b) => {
      const unit = b.type === 'timer' ? 'Sekunden' : 'Wiederholungen';
      const items = b.items
        .map(
          (it, i) => `<div class="item-edit">
            <div class="field"><label class="small muted" for="n-${mode}-${b.id}-${i}">Name</label>
              <input type="text" id="n-${mode}-${b.id}-${i}" value="${esc(it.name)}" data-edit="name" data-mode="${mode}" data-block="${b.id}" data-i="${i}" /></div>
            <div class="field"><label class="small muted" for="t-${mode}-${b.id}-${i}">Anleitung</label>
              <textarea rows="2" id="t-${mode}-${b.id}-${i}" data-edit="text" data-mode="${mode}" data-block="${b.id}" data-i="${i}">${esc(it.text)}</textarea></div>
            <div class="row">
              <div class="field"><label class="small muted" for="v-${mode}-${b.id}-${i}">${unit}${it.sides ? ' je Seite' : ''}</label>
                <input type="number" inputmode="numeric" min="1" max="3600" id="v-${mode}-${b.id}-${i}" value="${it.value}" data-edit="value" data-mode="${mode}" data-block="${b.id}" data-i="${i}" /></div>
              <label class="toggle small">beide Seiten <input type="checkbox" ${it.sides ? 'checked' : ''} data-edit="sides" data-mode="${mode}" data-block="${b.id}" data-i="${i}" /></label>
            </div>
            <div class="row">
              <button class="icon-btn" data-act="move" data-dir="-1" data-mode="${mode}" data-block="${b.id}" data-i="${i}" aria-label="nach oben" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button class="icon-btn" data-act="move" data-dir="1" data-mode="${mode}" data-block="${b.id}" data-i="${i}" aria-label="nach unten" ${i === b.items.length - 1 ? 'disabled' : ''}>↓</button>
              <button class="quiet" data-act="del-item" data-mode="${mode}" data-block="${b.id}" data-i="${i}">${armed === `del-${mode}-${b.id}-${i}` ? 'Wirklich entfernen?' : 'Entfernen'}</button>
            </div>
          </div>`
        )
        .join('');
      return `<details class="card">
        <summary>${esc(b.title)} <span class="badge">&nbsp;· ${plural(b.items.length, 'Übung', 'Übungen')}</span></summary>
        <div class="field"><label class="small muted" for="h-${mode}-${b.id}">Hinweis</label>
          <textarea rows="2" id="h-${mode}-${b.id}" data-edit="hint" data-mode="${mode}" data-block="${b.id}">${esc(b.hint)}</textarea></div>
        ${items}
        <button class="option dashed" data-act="add-item" data-mode="${mode}" data-block="${b.id}">+ Übung hinzufügen</button>
      </details>`;
    })
    .join('');
}

function renderSettings() {
  const s = state.settings;
  const voiceOk = !!localGermanVoice();
  return `<div class="screen">
    <header><h1>Einstellungen</h1><p class="muted small">Änderungen werden sofort gespeichert.</p></header>
    <div class="settings-grid">
    <section class="card options">
      <div class="field">
        <label for="boundary">Tagesgrenze</label>
        <input type="time" id="boundary" value="${esc(s.dayBoundary)}" data-edit="boundary" />
        <p class="muted small">Was vor dieser Uhrzeit passiert, zählt noch zum Vortag.</p>
      </div>
      <div class="field">
        <label for="prep">Vorlauf vor jeder Timer-Übung (Sekunden)</label>
        <input type="number" id="prep" min="0" max="30" inputmode="numeric" value="${s.prepSeconds}" data-edit="prep" />
        <p class="muted small">Zeit zum Umstellen und Seitenwechseln. 0 schaltet den Vorlauf ab.</p>
      </div>
      <label class="toggle">Ton <input type="checkbox" data-edit="sound" ${s.sound ? 'checked' : ''} /></label>
      <label class="toggle">Vibration <input type="checkbox" data-edit="vibrate" ${s.vibrate ? 'checked' : ''} /></label>
      <label class="toggle">Sprachansage <input type="checkbox" data-edit="voice" ${s.voice ? 'checked' : ''} /></label>
      <p class="muted small">${
        voiceOk
          ? 'Eine lokale deutsche Stimme ist vorhanden.'
          : 'Keine lokale deutsche Stimme gefunden. Statt der Ansage kommt ein Doppelton. Online-Stimmen werden bewusst nicht genutzt.'
      }</p>
      <button class="secondary" data-act="test-sound">Ton und Vibration testen</button>
    </section>

    <div class="options">
    <h2>Daten</h2>
    <section class="card options">
      <p class="muted small">Alles bleibt auf diesem Gerät. Für ein Backup oder einen Gerätewechsel exportieren.</p>
      <button class="secondary" data-act="export">Als JSON exportieren</button>
      <button class="secondary" data-act="import">JSON importieren</button>
      <button class="primary danger" data-act="wipe">${armed === 'wipe' ? 'Wirklich alles löschen?' : 'Alle Daten löschen'}</button>
    </section>
    </div>
    </div>
    <div class="routines">
      <div class="options"><h2>Normale Routine</h2>${renderRoutineEditor('full')}</div>
      <div class="options"><h2>Mini-Routine</h2>${renderRoutineEditor('mini')}</div>
    </div>
    <button class="quiet" data-act="reset-routine">${armed === 'reset-routine' ? 'Wirklich auf Standard zurücksetzen?' : 'Routinen auf Standard zurücksetzen'}</button>

    <p class="muted small">STREAKER ${APP_VERSION} · Open Source (MIT) · kein Tracking, keine Cookies, kein Server.</p>
  </div>`;
}

/* ---------- Ereignisse ---------- */

nav.addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]');
  if (!b) return;
  view = b.dataset.view;
  armed = null;
  render();
  window.scrollTo(0, 0);
});

function findItem(ds) {
  const block = state.settings.routines[ds.mode].find((b) => b.id === ds.block);
  return { block, i: Number(ds.i) };
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const ds = el.dataset;
  const act = ds.act;
  if (act !== 'del-item' && act !== 'reset-routine' && act !== 'wipe') armed = null;
  const k = todayKey();

  switch (act) {
    case 'mode': {
      const rec = dayRecord(k);
      rec.mode = ds.mode;
      save();
      break;
    }
    case 'check': {
      const rec = dayRecord(k);
      const p = modeProgress(rec, rec.mode);
      const key = `${ds.block}:${ds.i}`;
      p.checks[key] = !p.checks[key];
      if (p.checks[key]) vibrate(30);
      const before = rec.done;
      updateDone(rec);
      save();
      if (!before && rec.done) celebrate();
      break;
    }
    case 'start':
      startTimer(dayRecord(k).mode, ds.block);
      return;
    case 'mark-block':
    case 'undo-block': {
      const rec = dayRecord(k);
      const before = rec.done;
      modeProgress(rec, rec.mode).blocks[ds.block] = act === 'mark-block';
      updateDone(rec);
      save();
      if (!before && rec.done) celebrate();
      break;
    }
    case 'pause':
      togglePause();
      return;
    case 'skip':
      skipPhase();
      return;
    case 'stop':
      stopTimer();
      break;
    case 'cal':
      calMonth = ds.month;
      break;
    case 'test-sound':
      beep(880, 0.15);
      beep(1175, 0.3, 0.25);
      vibrate([150, 80, 150]);
      if (!say('Seite wechseln')) {
        beep(660, 0.12, 0.7);
        beep(660, 0.12, 0.9);
      }
      return;
    case 'add-item': {
      const { block } = findItem(ds);
      block.items.push({ name: 'Neue Übung', text: '', value: block.type === 'timer' ? 30 : 8, sides: false });
      save();
      break;
    }
    case 'move': {
      const { block, i } = findItem(ds);
      const j = i + Number(ds.dir);
      if (j < 0 || j >= block.items.length) return;
      [block.items[i], block.items[j]] = [block.items[j], block.items[i]];
      save();
      break;
    }
    case 'del-item': {
      const tag = `del-${ds.mode}-${ds.block}-${ds.i}`;
      if (armed !== tag) {
        armed = tag;
        break;
      }
      armed = null;
      const { block, i } = findItem(ds);
      block.items.splice(i, 1);
      save();
      break;
    }
    case 'reset-routine':
      if (armed !== 'reset-routine') {
        armed = 'reset-routine';
        break;
      }
      armed = null;
      state.settings.routines = clone(DEFAULT_ROUTINES);
      save();
      toast('Routinen zurückgesetzt.');
      break;
    case 'export':
      exportData();
      return;
    case 'import':
      document.getElementById('import-file').click();
      return;
    case 'wipe':
      if (armed !== 'wipe') {
        armed = 'wipe';
        break;
      }
      armed = null;
      state = freshState();
      save();
      toast('Alle Daten gelöscht.');
      break;
    case 'update':
      applyUpdate();
      return;
  }
  keepOpenDetails(render);
});

/** Offene Akkordeons und Scrollposition beim Neuzeichnen behalten. */
function keepOpenDetails(fn) {
  const open = [...app.querySelectorAll('details')].map((d) => d.open);
  const y = window.scrollY;
  fn();
  app.querySelectorAll('details').forEach((d, i) => (d.open = !!open[i]));
  window.scrollTo(0, y);
}

app.addEventListener('change', (e) => {
  const el = e.target;
  const ds = el.dataset;
  if (!ds.edit) return;
  const s = state.settings;
  let rerender = false;
  switch (ds.edit) {
    case 'boundary':
      if (/^\d{2}:\d{2}$/.test(el.value)) s.dayBoundary = el.value;
      break;
    case 'prep':
      s.prepSeconds = clampInt(el.value, 0, 30);
      el.value = s.prepSeconds;
      break;
    case 'sound':
    case 'vibrate':
    case 'voice':
      s[ds.edit] = el.checked;
      rerender = ds.edit === 'voice';
      break;
    case 'hint': {
      const block = s.routines[ds.mode].find((b) => b.id === ds.block);
      block.hint = el.value.slice(0, 400);
      break;
    }
    case 'name':
    case 'text':
    case 'value':
    case 'sides': {
      const { block, i } = findItem(ds);
      const it = block.items[i];
      if (ds.edit === 'name') it.name = el.value.slice(0, 80);
      if (ds.edit === 'text') it.text = el.value.slice(0, 400);
      if (ds.edit === 'value') {
        it.value = clampInt(el.value, 1, 3600);
        el.value = it.value;
      }
      if (ds.edit === 'sides') {
        it.sides = el.checked;
        rerender = true;
      }
      break;
    }
  }
  save();
  if (rerender) keepOpenDetails(render);
});

function celebrate() {
  // Ruhige Bestätigung, kein Feuerwerk.
  beep(784, 0.2);
  beep(1047, 0.35, 0.22);
  vibrate([80, 60, 160]);
  toast('Tag erledigt.');
}

/* Tastatur am Desktop: Leertaste Pause, Pfeil rechts überspringen, Esc beenden. */
document.addEventListener('keydown', (e) => {
  if (!timer || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === ' ' || e.key === 'Spacebar') {
    e.preventDefault();
    togglePause();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    skipPhase();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    stopTimer();
    render();
  }
});

/* ---------- Export / Import ---------- */

function exportData() {
  const data = { app: 'streaker', exportedAt: new Date().toISOString(), ...state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `streaker-${todayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.getElementById('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || typeof raw !== 'object' || !raw.days) throw new Error('kein STREAKER-Export');
    state = normalize(raw);
    save();
    render();
    toast(`Import fertig: ${Object.keys(state.days).length} Tage.`);
  } catch {
    toast('Die Datei konnte nicht gelesen werden.');
  }
});

/* ---------- Tageswechsel, Sichtbarkeit ---------- */

let lastKey = todayKey();
setInterval(() => {
  const k = todayKey();
  if (k !== lastKey) {
    lastKey = k;
    if (!timer) render();
  }
}, 30000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (timer && !timer.paused) {
    lockScreen();
    tick();
  } else if (!timer) {
    lastKey = todayKey();
    render();
  }
});

/* ---------- Service Worker (offline, Update auf Nachfrage) ---------- */

let updateReady = false;
let waitingWorker = null;

let updateRequested = false;

function applyUpdate() {
  if (!waitingWorker) return location.reload();
  updateRequested = true;
  waitingWorker.postMessage('skipWaiting');
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const markWaiting = (w) => {
      waitingWorker = w;
      updateReady = true;
      if (!timer && view === 'today') render();
    };
    if (reg.waiting && navigator.serviceWorker.controller) markWaiting(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) markWaiting(w);
      });
    });
  }).catch(() => {});
  // Nur neu laden, wenn das Update ausdrücklich angefordert wurde. Beim allerersten
  // Installieren übernimmt der Service Worker die Seite auch, das darf keinen Timer abbrechen.
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !updateRequested) return;
    reloading = true;
    location.reload();
  });
}

render();
