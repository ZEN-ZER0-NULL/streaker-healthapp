/* STREAKER – leichte tägliche Routine mit Streak.
   Alles lokal: Daten nur in localStorage, keine externen Requests, kein Tracking. */
'use strict';

const STORE_KEY = 'streaker.v1';
const APP_VERSION = '1.3.1';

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
  sessionsPerDay: 2,
  strengthPacing: 'tempo', // 'tempo': fester Takt pro Wiederholung, 'manual': eigenes Tempo + Fertig
  repSeconds: 4,
  partialCounts: false, // true: weniger Durchgänge als nötig zählen als Mini-Tag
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
  for (const k of ['sound', 'vibrate', 'voice', 'partialCounts']) if (typeof rs[k] === 'boolean') s.settings[k] = rs[k];
  if (rs.strengthPacing === 'tempo' || rs.strengthPacing === 'manual') s.settings.strengthPacing = rs.strengthPacing;
  if (Number.isFinite(rs.repSeconds)) s.settings.repSeconds = clampInt(rs.repSeconds, 2, 10);
  if (Number.isFinite(rs.sessionsPerDay)) s.settings.sessionsPerDay = clampInt(rs.sessionsPerDay, 1, 3);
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
      const normSession = (x) => ({
        mode: x && x.mode === 'mini' ? 'mini' : 'full',
        done: x && (x.done === 'full' || x.done === 'mini') ? x.done : null,
        progress: x && x.progress && typeof x.progress === 'object' ? x.progress : {},
      });
      // Ältere Exporte (v1.0/1.1) hatten genau einen Durchgang pro Tag.
      const sessions = Array.isArray(d.sessions) ? d.sessions.slice(0, 3).map(normSession) : [normSession(d)];
      const day = {
        sessions,
        active: clampInt(d.active ?? 0, 0, Math.max(0, sessions.length - 1)),
        required: Array.isArray(d.sessions) ? clampInt(d.required ?? 2, 1, 3) : 1,
        done: null,
        partial: false,
      };
      updateDay(day, s.settings);
      s.days[k] = day;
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

function newSession() {
  return { mode: 'full', done: null, progress: {} };
}

function dayRecord(k = todayKey(), create = true) {
  if (!state.days[k] && create) {
    state.days[k] = { sessions: [], active: 0, required: state.settings.sessionsPerDay, done: null, partial: false };
  }
  const day = state.days[k];
  if (day && create && k === todayKey()) {
    // Heute folgt immer der aktuellen Einstellung.
    day.required = state.settings.sessionsPerDay;
    while (day.sessions.length < day.required) day.sessions.push(newSession());
    day.active = Math.min(day.active, day.required - 1);
  }
  return day;
}

function activeSession(day) {
  return day.sessions[day.active];
}

/** Streak-Status des Tages aus seinen Durchgängen. */
function updateDay(day, settings = state.settings) {
  const done = day.sessions.filter((x) => x.done);
  const anyMini = done.some((x) => x.done === 'mini');
  if (done.length >= day.required) {
    day.done = anyMini ? 'mini' : 'full';
    day.partial = false;
  } else if (done.length > 0) {
    day.partial = true;
    day.done = settings.partialCounts ? 'mini' : null;
  } else {
    day.done = null;
    day.partial = false;
  }
}

function sessionsDone(day) {
  return day ? day.sessions.filter((x) => x.done).length : 0;
}

/** Nach einem fertigen Durchgang zum nächsten offenen wechseln. */
function advanceSession(day) {
  const next = day.sessions.findIndex((x) => !x.done);
  if (next >= 0) day.active = next;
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

/* ---------- Timer ----------
   Ein Timer läuft entweder einen Block (z. B. nur Stretching) oder den ganzen Durchgang
   am Stück (Aufwärmen → Kraft → Stretching). Kraftübungen laufen dann im Takt pro
   Wiederholung oder warten auf "Fertig" (Einstellung strengthPacing). */

let timer = null; // { mode, session, blocks, phases, idx, endAt, remaining, paused, interval, lastRep }

function buildPhases(blocks) {
  const prep = state.settings.prepSeconds;
  const pacing = state.settings.strengthPacing;
  const repSec = state.settings.repSeconds;
  const phases = [];
  for (const block of blocks) {
    block.items.forEach((item, i) => {
      const sides = item.sides ? [1, 2] : [0];
      for (const side of sides) {
        const label = side === 1 ? 'Erste Seite' : side === 2 ? 'Zweite Seite' : '';
        const announce = side === 2 ? 'side' : 'item';
        const base = { block, item, i, side, label };
        if (prep > 0) phases.push({ ...base, kind: 'prep', seconds: prep, announce });
        const a = prep > 0 ? null : announce;
        if (block.type === 'timer') phases.push({ ...base, kind: 'work', seconds: item.value, announce: a });
        else if (pacing === 'manual') phases.push({ ...base, kind: 'manual', seconds: Infinity, reps: item.value, announce: a });
        else phases.push({ ...base, kind: 'reps', seconds: item.value * repSec, reps: item.value, repSec, announce: a });
      }
    });
  }
  return phases;
}

function startTimer(mode, blockId) {
  const all = state.settings.routines[mode];
  const blocks = (blockId ? all.filter((b) => b.id === blockId) : all).filter((b) => b.items.length);
  if (!blocks.length) return;
  ensureAudio();
  const phases = buildPhases(blocks);
  timer = {
    mode,
    session: dayRecord().active,
    program: !blockId,
    blocks,
    phases,
    idx: 0,
    endAt: Date.now() + phases[0].seconds * 1000,
    remaining: 0,
    paused: false,
    interval: null,
    lastRep: 0,
  };
  lockScreen();
  enterPhase();
  timer.interval = setInterval(tick, 200);
  render();
}

function enterPhase() {
  const ph = timer.phases[timer.idx];
  timer.lastRep = 0;
  if (ph.announce === 'side') {
    vibrate(150);
    if (!say('Seite wechseln')) {
      beep(660, 0.12);
      beep(660, 0.12, 0.2);
    }
  } else if (ph.announce === 'item') {
    if (!say(ph.item.name)) beep(880, 0.15);
  } else if (ph.kind !== 'prep') {
    beep(880, 0.15);
  }
}

/** Block im aktiven Durchgang als erledigt eintragen (still, ohne Neuzeichnen). */
function markBlock(block) {
  const day = dayRecord();
  const rec = day.sessions[timer.session] || activeSession(day);
  const p = modeProgress(rec, timer.mode);
  if (block.type === 'check') block.items.forEach((_, i) => (p.checks[`${block.id}:${i}`] = true));
  else p.blocks[block.id] = true;
}

function goToPhase(idx, fromNow) {
  const prev = timer.phases[timer.idx];
  timer.idx = idx;
  const ph = timer.phases[idx];
  if (ph.block !== prev.block) {
    // Ein Block ist komplett durch: sofort eintragen, falls später abgebrochen wird.
    markBlock(prev.block);
    const day = dayRecord();
    updateDone(day.sessions[timer.session] || activeSession(day));
    updateDay(day);
    save();
  }
  timer.endAt = (fromNow ? Date.now() : timer.endAt) + ph.seconds * 1000;
  if (timer.paused) timer.remaining = ph.seconds * 1000;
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
    goToPhase(timer.idx + 1, false);
    changed = true;
  }
  if (changed) {
    enterPhase();
    render();
    return;
  }
  const ph = timer.phases[timer.idx];
  if (ph.kind === 'reps') {
    const rep = currentRep(ph, timer.endAt - now);
    if (rep !== timer.lastRep) {
      if (timer.lastRep) beep(587, 0.07, 0, 0.15); // leiser Takt pro Wiederholung
      timer.lastRep = rep;
    }
  }
  paintTimer();
}

function currentRep(ph, leftMs) {
  const elapsed = ph.seconds * 1000 - leftMs;
  return Math.min(ph.reps, Math.floor(elapsed / (ph.repSec * 1000)) + 1);
}

function togglePause() {
  if (!timer) return;
  if (timer.phases[timer.idx].kind === 'manual') return skipPhase();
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
  goToPhase(timer.idx + 1, true);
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
  const { session, phases, program } = timer;
  const last = phases[phases.length - 1].block;
  markBlock(last);
  stopTimer();
  beep(784, 0.25);
  beep(988, 0.25, 0.3);
  beep(1175, 0.5, 0.6);
  vibrate([200, 100, 200, 100, 400]);
  const day = dayRecord();
  const rec = day.sessions[session] || activeSession(day);
  const before = rec.done;
  updateDone(rec);
  afterProgress(day, before, rec);
  if (!(!before && rec.done)) toast(program ? 'Durchgang erledigt.' : `${last.title} erledigt.`);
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
  const bar = document.getElementById('bar');
  if (ph.kind === 'manual') {
    clock.textContent = String(ph.reps);
    if (bar) bar.style.width = '0%';
    return;
  }
  const leftMs = timer.paused ? timer.remaining : timer.endAt - Date.now();
  clock.textContent = ph.kind === 'reps' ? String(currentRep(ph, leftMs)) : fmtClock(leftMs / 1000);
  if (bar) bar.style.width = `${Math.min(100, Math.max(0, (1 - leftMs / 1000 / ph.seconds) * 100))}%`;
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

/** Ungefähre Gesamtdauer eines Durchgangs inkl. Vorlauf (bei eigenem Tempo ohne Kraft). */
function programSeconds(mode) {
  const st = state.settings;
  let sec = 0;
  for (const b of st.routines[mode]) {
    for (const it of b.items) {
      const n = it.sides ? 2 : 1;
      const per = b.type === 'timer' ? it.value : st.strengthPacing === 'tempo' ? it.value * st.repSeconds : 0;
      sec += n * (per + st.prepSeconds);
    }
  }
  return Math.round(sec / 60) * 60 || sec;
}

function blockTotal(block) {
  return block.items.reduce((a, it) => a + it.value * (it.sides ? 2 : 1), 0);
}

function renderToday() {
  const k = todayKey();
  const day = dayRecord(k);
  const rec = activeSession(day);
  const mode = rec.mode;
  const n = sessionsDone(day);
  const multi = day.required > 1;
  const st = computeStreaks();
  const blocks = state.settings.routines[mode];
  let jokerLine = st.jokerUsedThisWeek ? 'Joker diese Woche: eingesetzt' : 'Joker diese Woche: verfügbar';
  if (st.pendingFreeze) jokerLine = 'Der Wochen-Joker überbrückt gestern.';

  let doneCard = '';
  if (n >= day.required) {
    doneCard = `<div class="card hint"><b>Erledigt.</b> ${day.done === 'mini' ? 'Mini-Tag, zählt für die Streak.' : 'Der Tag zählt für die Streak.'}</div>`;
  } else if (n > 0) {
    doneCard = `<div class="card hint"><b>Durchgang ${n} von ${day.required} erledigt.</b> ${
      state.settings.partialCounts ? 'Zählt schon als Mini-Tag.' : ''
    }</div>`;
  }
  const sessionChips = multi
    ? `<div class="row" role="group" aria-label="Durchgang wählen">${day.sessions
        .slice(0, day.required)
        .map(
          (x, i) =>
            `<button class="chip" data-act="session" data-i="${i}" aria-pressed="${i === day.active}">${x.done ? '✓ ' : ''}Durchgang ${i + 1}</button>`
        )
        .join('')}</div>`
    : '';
  const sessionNote = multi && rec.done ? `<p class="muted small">Durchgang ${day.active + 1} ist erledigt.</p>` : '';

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
        const allOn = b.items.every((_, i) => p[`${b.id}:${i}`]);
        const tempoBtn = allOn
          ? ''
          : `<button class="primary big" data-act="start" data-block="${b.id}">${
              state.settings.strengthPacing === 'tempo' ? `Im Takt starten · ${state.settings.repSeconds} s/Wdh.` : 'Geführt starten'
            }</button>`;
        return `<section class="card options">${head}${hint}${tempoBtn}${list}</section>`;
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
      ${sessionChips}
      <div class="row" role="group" aria-label="Routine wählen">
        <button class="chip" data-act="mode" data-mode="full" aria-pressed="${mode === 'full'}">Normal</button>
        <button class="chip" data-act="mode" data-mode="mini" aria-pressed="${mode === 'mini'}">Mini</button>
      </div>
      ${mode === 'mini' ? '<p class="muted small">Kurze Variante für schlechte Tage. Zählt für die Streak als Mini-Tag.</p>' : ''}
      ${sessionNote}
      ${doneCard}
      <div class="desktop-only">${monthCard(k.slice(0, 7), st, false).html}</div>
      ${updateReady ? '<button class="secondary" data-act="update">Neue Version bereit · jetzt laden</button>' : ''}
    </aside>
    <div class="main-col">
      ${
        rec.done
          ? ''
          : `<section class="card options program">
        <div class="block-head"><h2>Ganzer Durchgang</h2><span class="badge">${fmtDuration(programSeconds(mode))}</span></div>
        <p class="muted small">Aufwärmen, Kraft und Stretching am Stück mit Timer. Pause jederzeit.</p>
        <button class="primary big" data-act="program">${multi ? `Durchgang ${day.active + 1} starten` : 'Durchgang starten'}</button>
      </section>`
      }
      ${blockHtml}
    </div>
  </div>`;
}

function renderTimer() {
  const ph = timer.phases[timer.idx];
  const isWork = (p) => p.kind !== 'prep';
  const works = timer.phases.filter(isWork);
  const workIdx = timer.phases.slice(0, timer.idx + 1).filter(isWork).length + (ph.kind === 'prep' ? 1 : 0);
  const next = timer.phases.slice(timer.idx + 1).find(isWork);
  const prepText = ph.side === 2 ? 'Seite wechseln' : 'Gleich: in Position gehen';
  const blockNo = timer.blocks.indexOf(ph.block) + 1;
  const where = timer.program ? `${esc(ph.block.title)} (Block ${blockNo} von ${timer.blocks.length})` : esc(ph.block.title);
  const sub =
    ph.kind === 'reps'
      ? `Wiederholung von ${ph.reps}`
      : ph.kind === 'manual'
        ? 'Wiederholungen in deinem Tempo'
        : '';
  const nextText = next
    ? `Danach: ${next.block !== ph.block ? esc(next.block.title) + ' · ' : ''}${esc(next.item.name)}${next.label ? ' · ' + esc(next.label) : ''}`
    : 'Danach: fertig';
  const manual = ph.kind === 'manual';
  return `<div class="screen timer-screen">
    <div class="timer-top">
      <p class="muted small">${where} · Schritt ${Math.min(workIdx, works.length)} von ${works.length}</p>
      ${ph.block.hint ? `<p class="hint">${esc(ph.block.hint)}</p>` : ''}
    </div>
    <div class="timer-now">
      <div class="name">${esc(ph.item.name)}</div>
      <div class="side">${ph.kind === 'prep' ? esc(prepText) : esc(ph.label)}</div>
      ${ph.item.text ? `<p class="muted">${esc(ph.item.text)}</p>` : ''}
    </div>
    <div class="timer-clock">
      <div class="clock ${ph.kind === 'prep' ? 'prep' : ''}" id="clock" role="timer" aria-live="off">0</div>
      ${sub ? `<p class="clock-sub">${sub}</p>` : ''}
      <div class="progress"><i id="bar"></i></div>
      <p class="muted small">${nextText}</p>
    </div>
    <div class="options timer-controls">
      ${
        manual
          ? '<button class="primary big" data-act="skip">Fertig · weiter</button>'
          : `<button class="primary big" data-act="pause">${timer.paused ? 'Weiter' : 'Pause'}</button>`
      }
      <div class="row">
        ${manual ? '' : '<button class="secondary" data-act="skip">Überspringen</button>'}
        <button class="quiet" data-act="stop">Beenden</button>
      </div>
      <p class="muted small desktop-only kbd-hint"><kbd>Leertaste</kbd> ${manual ? 'Fertig' : 'Pause'} · <kbd>→</kbd> Überspringen · <kbd>Esc</kbd> Beenden</p>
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
    const dd = state.days[k];
    const s = st.status[k] || (dd && dd.partial ? 'partial' : '');
    if (s === 'full') full++;
    if (s === 'mini') mini++;
    const part = dd && dd.partial ? ` (${sessionsDone(dd)} von ${dd.required})` : '';
    const label = (s === 'full' ? 'erledigt' : s === 'mini' ? 'Mini-Tag' : s === 'frozen' ? 'Joker' : s === 'partial' ? 'teilweise' : 'kein Eintrag') + part;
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
        ${state.settings.partialCounts ? '' : '<span><i class="partial"></i>teilweise</span>'}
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
      <div class="field">
        <span>Kraftübungen im Gesamtprogramm</span>
        <div class="row" role="group" aria-label="Takt der Kraftübungen">
          <button class="chip" data-act="pacing" data-pacing="tempo" aria-pressed="${s.strengthPacing === 'tempo'}">Fester Takt</button>
          <button class="chip" data-act="pacing" data-pacing="manual" aria-pressed="${s.strengthPacing === 'manual'}">Eigenes Tempo</button>
        </div>
      </div>
      ${
        s.strengthPacing === 'tempo'
          ? `<div class="field">
        <label for="rep">Sekunden pro Wiederholung</label>
        <input type="number" id="rep" min="2" max="10" inputmode="numeric" value="${s.repSeconds}" data-edit="rep" />
        <p class="muted small">Ruhiger Takt mit leisem Ton pro Wiederholung. Weiteratmen, nicht pressen.</p>
      </div>`
          : '<p class="muted small">Die App zeigt die Übung und wartet, bis du „Fertig“ tippst.</p>'
      }
      <div class="field">
        <label for="sessions">Durchgänge pro Tag</label>
        <input type="number" id="sessions" min="1" max="3" inputmode="numeric" value="${s.sessionsPerDay}" data-edit="sessions" />
      </div>
      <label class="toggle">Weniger Durchgänge zählen als Mini-Tag <input type="checkbox" data-edit="partialCounts" ${s.partialCounts ? 'checked' : ''} /></label>
      <p class="muted small">Wenn an einem Tag nicht alle Durchgänge klappen, hält das die Streak trotzdem.</p>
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
    case 'pacing':
      state.settings.strengthPacing = ds.pacing === 'manual' ? 'manual' : 'tempo';
      save();
      break;
    case 'program':
      startTimer(activeSession(dayRecord(k)).mode, null);
      return;
    case 'session': {
      const day = dayRecord(k);
      day.active = clampInt(ds.i, 0, day.sessions.length - 1);
      save();
      break;
    }
    case 'mode': {
      const day = dayRecord(k);
      activeSession(day).mode = ds.mode;
      save();
      break;
    }
    case 'check': {
      const day = dayRecord(k);
      const rec = activeSession(day);
      const p = modeProgress(rec, rec.mode);
      const key = `${ds.block}:${ds.i}`;
      p.checks[key] = !p.checks[key];
      if (p.checks[key]) vibrate(30);
      const before = rec.done;
      updateDone(rec);
      afterProgress(day, before, rec);
      return;
    }
    case 'start':
      startTimer(activeSession(dayRecord(k)).mode, ds.block);
      return;
    case 'mark-block':
    case 'undo-block': {
      const day = dayRecord(k);
      const rec = activeSession(day);
      const before = rec.done;
      modeProgress(rec, rec.mode).blocks[ds.block] = act === 'mark-block';
      updateDone(rec);
      afterProgress(day, before, rec);
      return;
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
    case 'rep':
      s.repSeconds = clampInt(el.value, 2, 10);
      el.value = s.repSeconds;
      break;
    case 'sessions': {
      s.sessionsPerDay = clampInt(el.value, 1, 3);
      el.value = s.sessionsPerDay;
      const day = dayRecord();
      updateDay(day);
      break;
    }
    case 'partialCounts':
      s.partialCounts = el.checked;
      for (const day of Object.values(state.days)) updateDay(day);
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

/** Speichert, aktualisiert den Tag und meldet einen fertigen Durchgang ruhig. */
function afterProgress(day, before, rec) {
  updateDay(day);
  if (!before && rec.done) {
    advanceSession(day);
    save();
    keepOpenDetails(render);
    const n = sessionsDone(day);
    celebrate(n >= day.required ? 'Tag erledigt.' : `Durchgang ${n} von ${day.required} erledigt.`);
  } else {
    save();
    keepOpenDetails(render);
  }
}

function celebrate(msg = 'Tag erledigt.') {
  // Ruhige Bestätigung, kein Feuerwerk.
  beep(784, 0.2);
  beep(1047, 0.35, 0.22);
  vibrate([80, 60, 160]);
  toast(msg);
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
