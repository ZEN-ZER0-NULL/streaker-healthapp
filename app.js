/* STREAKER – leichte tägliche Routine mit Streak.
   Alles lokal: Daten nur in localStorage, keine externen Requests, kein Tracking. */
'use strict';

const STORE_KEY = 'streaker.v1';
const APP_VERSION = '1.7.0';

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
        { name: 'Kniebeugen', text: 'Nur so tief wie angenehm, Hände am Bike.', value: 8, sides: false, flow: 'Runter und halten 3 einatmen · Hoch 2 ausatmen' },
        { name: 'Liegestütze', text: 'Am Bike-Lenker oder an der Wand.', value: 8, sides: false, flow: 'Runter 2 einatmen · Hoch 2 ausatmen' },
        { name: 'Bein nach hinten strecken', text: 'Im Stehen. Po anspannen, kein Hohlkreuz.', value: 8, sides: true, flow: 'Strecken und halten 3 ausatmen · Zurück 2 einatmen' },
        { name: 'Wadenheben', text: '', value: 12, sides: false, flow: 'Hoch und halten 3 ausatmen · Runter 2 einatmen' },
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
        { name: 'Abschluss', text: 'Aufrecht stehen, Schultern locker, langes Ausatmen (länger aus als ein).', value: 30, sides: false, flow: 'Einatmen 4 · Ausatmen 6' },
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
        { name: 'Kniebeugen', text: 'Nur so tief wie angenehm, Hände am Bike.', value: 5, sides: false, flow: 'Runter und halten 3 einatmen · Hoch 2 ausatmen' },
        { name: 'Liegestütze', text: 'Am Bike-Lenker oder an der Wand.', value: 5, sides: false, flow: 'Runter 2 einatmen · Hoch 2 ausatmen' },
      ],
    },
    {
      id: 'stretch',
      title: 'Stretching',
      type: 'timer',
      hint: STRETCH_HINT,
      items: [
        { name: 'Nacken', text: 'Ohr Richtung Schulter.', value: 15, sides: true },
        { name: 'Abschluss', text: 'Aufrecht stehen, Schultern locker, langes Ausatmen (länger aus als ein).', value: 30, sides: false, flow: 'Einatmen 4 · Ausatmen 6' },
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
  blockBreakSeconds: 30, // Pause zum Wechsel zwischen Rad, Kraft und Stretching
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

/** Frühere Standard-Abläufe: werden beim Laden auf die neuen umgestellt (ein Aufruf pro Bewegung, mit Atmung). */
const FLOW_MIGRATIONS = {
  'Runter 2 · Halten 1 · Hoch 2': 'Runter und halten 3 einatmen · Hoch 2 ausatmen',
  'Runter 2 · Hoch 2': 'Runter 2 einatmen · Hoch 2 ausatmen',
  'Strecken 2 · Halten 1 · Zurück 2': 'Strecken und halten 3 ausatmen · Zurück 2 einatmen',
  'Hoch 2 · Halten 1 · Runter 2': 'Hoch und halten 3 ausatmen · Runter 2 einatmen',
  'Hoch 2 · Runter 2': 'Hoch 2 ausatmen · Runter 2 einatmen',
};

function normalize(raw) {
  const s = freshState();
  if (!raw || typeof raw !== 'object') return s;
  const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  if (typeof rs.dayBoundary === 'string' && /^\d{2}:\d{2}$/.test(rs.dayBoundary)) s.settings.dayBoundary = rs.dayBoundary;
  for (const k of ['sound', 'vibrate', 'voice', 'partialCounts']) if (typeof rs[k] === 'boolean') s.settings[k] = rs[k];
  if (rs.strengthPacing === 'tempo' || rs.strengthPacing === 'manual') s.settings.strengthPacing = rs.strengthPacing;
  if (Number.isFinite(rs.repSeconds)) s.settings.repSeconds = clampInt(rs.repSeconds, 2, 10);
  if (Number.isFinite(rs.sessionsPerDay)) s.settings.sessionsPerDay = clampInt(rs.sessionsPerDay, 1, 3);
  if (Number.isFinite(rs.blockBreakSeconds)) s.settings.blockBreakSeconds = clampInt(rs.blockBreakSeconds, 0, 180);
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
                  // Ältere Daten ohne Ablauf bekommen den Standard-Ablauf der gleichnamigen Übung.
                  flow:
                    typeof it.flow === 'string'
                      ? FLOW_MIGRATIONS[it.flow.trim()] || it.flow.slice(0, 120)
                      : (def.items.find((d) => d.name === it.name) || {}).flow || '',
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
  const brk = state.settings.blockBreakSeconds;
  blocks.forEach((block, bi) => {
    block.items.forEach((item, i) => {
      const sides = item.sides ? [1, 2] : [0];
      for (const side of sides) {
        const label = side === 1 ? 'Links' : side === 2 ? 'Rechts' : '';
        const announce = side === 2 ? 'side' : 'item';
        const base = { block, item, i, side, label };
        // Vor jedem neuen Block (außer dem ersten) die längere Wechsel-Pause.
        const isBreak = bi > 0 && i === 0 && side !== 2 && brk > 0;
        const lead = isBreak ? brk : prep;
        if (lead > 0) phases.push({ ...base, kind: 'prep', seconds: lead, announce, isBreak });
        const a = lead > 0 ? null : announce;
        if (block.type === 'timer') {
          // Optionaler Takt in einer Timer-Übung, z. B. Atmung beim Abschluss (ohne Luftanhalten).
          const steps = item.flow ? parseFlow(item.flow, 0) : null;
          const cyc = steps && steps[0].label ? { steps, repLen: steps.reduce((x, y) => x + y.sec, 0), reps: Infinity } : {};
          phases.push({ ...base, kind: 'work', seconds: item.value, announce: a, ...cyc });
        }
        else if (pacing === 'manual') phases.push({ ...base, kind: 'manual', seconds: Infinity, reps: item.value, announce: a });
        else {
          const steps = parseFlow(item.flow, repSec);
          const repLen = steps.reduce((x, st) => x + st.sec, 0);
          phases.push({ ...base, kind: 'reps', seconds: item.value * repLen, reps: item.value, steps, repLen, announce: a });
        }
      }
    });
  });
  return phases;
}

function startTimer(mode, blockId) {
  const all = state.settings.routines[mode];
  const rec = activeSession(dayRecord());
  // Nach einem Abbruch geht es mit dem ersten offenen Block weiter.
  const blocks = (blockId ? all.filter((b) => b.id === blockId) : all.filter((b) => !blockDone(rec, mode, b))).filter(
    (b) => b.items.length
  );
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
  timer.lastRep = null; // erster Schritt bzw. erster Atemzug wird im nächsten Tick angesagt
  if (ph.announce === 'side') {
    vibrate(150);
    if (!say('Seite wechseln')) {
      beep(660, 0.12);
      beep(660, 0.12, 0.2);
    }
  } else if (ph.announce === 'item') {
    if (!say(ph.item.name)) beep(880, 0.15);
  } else if (ph.kind !== 'prep' && !ph.steps && !stretchBreath(ph, ph.seconds * 1000)) {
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
  if (ph.steps) {
    const { rep, step } = repState(ph, timer.endAt - now);
    const key = rep * 100 + step;
    if (key !== timer.lastRep) {
      // Jeder Schritt (z. B. Runter, Halten, Hoch) wird angesagt oder mit leisem Ton markiert.
      // Auch der allererste Schritt wird angesagt, damit die Atmung von Anfang an geführt ist.
      const st = ph.steps[step];
      const words = st.breathOnly ? st.label : [st.label, BREATH_WORD[st.breath]].filter(Boolean).join(', ');
      if (!(words && say(words))) {
        if (st.breath) breathTone(st.breath);
        else beep([587, 784, 494][step % 3], 0.07, 0, 0.15);
      }
      if (st.breath === 'ein') vibrate(40);
      timer.lastRep = key;
    }
  } else {
    // Dehnen: ruhig weiteratmen, leise geführt.
    const sb = stretchBreath(ph, timer.endAt - now);
    if (sb && sb.key !== timer.lastRep) {
      if (!say(BREATH_WORD[sb.breath])) breathTone(sb.breath);
      timer.lastRep = sb.key;
    }
  }
  paintTimer();
}

/** "Hoch und halten 3 ausatmen · Runter 2 einatmen" → [{label, sec, breath}]. breath: 'ein' | 'aus' | ''.
    Ohne Ablauf: ein Schritt im festen Takt. Atem-Kommandos selbst ("Einatmen 4") gelten als Atmung. */
function parseFlow(flow, fallbackSec) {
  const steps = String(flow || '')
    .split(/[·,;|]/)
    .map((part) => part.trim().match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*s?\s*\(?\s*(ein|aus)?(?:atmen)?\s*\)?$/i))
    .filter(Boolean)
    .map((m) => {
      const label = m[1].trim().slice(0, 24);
      const own = /^(ein|aus)atmen$/i.exec(label);
      return {
        label,
        sec: Math.min(10, Math.max(0.5, Number(m[2].replace(',', '.')))),
        breath: (m[3] || (own && own[1]) || '').toLowerCase(),
        breathOnly: !!own,
      };
    });
  return steps.length ? steps : [{ label: '', sec: fallbackSec, breath: '' }];
}

const BREATH_WORD = { ein: 'einatmen', aus: 'ausatmen' };

/** Atem-Ton ohne Stimme: aufsteigend beim Einatmen, absteigend und länger beim Ausatmen. */
function breathTone(dir) {
  const ctx = ensureAudio();
  if (!ctx || !state.settings.sound) return;
  const t = ctx.currentTime;
  const dur = dir === 'ein' ? 0.9 : 1.3;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(dir === 'ein' ? 330 : 523, t);
  osc.frequency.exponentialRampToValueAtTime(dir === 'ein' ? 523 : 330, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.18, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Ruhiger Atem-Rhythmus beim Dehnen: 4 s ein, 6 s aus, ohne Luftanhalten. */
const STRETCH_BREATH = [
  { breath: 'ein', sec: 4 },
  { breath: 'aus', sec: 6 },
];
function stretchBreath(ph, leftMs) {
  if (ph.kind !== 'work' || ph.steps || ph.block.id !== 'stretch') return null;
  const cyc = STRETCH_BREATH.reduce((a, b) => a + b.sec, 0);
  const elapsed = Math.max(0, ph.seconds - leftMs / 1000);
  let t = elapsed % cyc;
  let i = 0;
  while (t >= STRETCH_BREATH[i].sec) t -= STRETCH_BREATH[i++].sec;
  return { key: Math.floor(elapsed / cyc) * 10 + i, breath: STRETCH_BREATH[i].breath, left: STRETCH_BREATH[i].sec - t };
}

/** Atem-Hinweis der aktuellen Phase für die Anzeige, oder null. */
function breathNow(ph, leftMs) {
  if (ph.kind === 'reps' && ph.steps) {
    const { step } = repState(ph, leftMs);
    const st = ph.steps[step];
    return st.breath && !st.breathOnly ? st.breath : null;
  }
  const sb = stretchBreath(ph, leftMs);
  return sb ? sb.breath : null;
}

/** Aktuelle Wiederholung (1…n) und Schritt darin. */
function repState(ph, leftMs) {
  const elapsed = Math.max(0, ph.seconds * 1000 - leftMs) / 1000;
  const rep = Math.min(ph.reps, Math.floor(elapsed / ph.repLen) + 1);
  let t = elapsed - (rep - 1) * ph.repLen;
  let step = 0;
  while (step < ph.steps.length - 1 && t >= ph.steps[step].sec) {
    t -= ph.steps[step].sec;
    step++;
  }
  return { rep, step, stepLeft: Math.max(0, ph.steps[step].sec - t), stepFrac: Math.min(1, t / ph.steps[step].sec) };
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

/* ---------- Übungsbilder ----------
   Selbst gezeichnete Strichfiguren, direkt im Code: nichts wird nachgeladen.
   Kraft: Die Figur bewegt sich im Takt der Schritte (Runter/Strecken = hin, Halten = bleiben, Hoch/Zurück = zurück).
   Dehnen: Die Figur geht in den ersten Sekunden langsam in die Position und bleibt dort, ohne zu wippen.
   Bei der zweiten Seite wird das Bild gespiegelt. Bewegungsumfang bewusst klein: neutraler Rücken, keine Rotation. */

const FIGURES = {
  'Indoor-Bike': bikeFigure,
  Kniebeugen: squatFigure,
  Liegestütze: pushupFigure,
  'Bein nach hinten strecken': legBackFigure,
  Wadenheben: calfRaiseFigure,
  'Brust/Schultern': chestFigure,
  Nacken: neckFigure,
  Hüftbeuger: hipFlexorFigure,
  'Oberschenkel vorn': quadFigure,
  Waden: calfStretchFigure,
  Abschluss: standFigure,
};

function figureFor(item) {
  return item && FIGURES[item.name] ? FIGURES[item.name] : null;
}

const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

/** Bewegungsgrad 0 (Ausgangsstellung) … 1 (Endstellung) und Sekunden seit Beginn der Phase. */
function figureMotion(ph, leftMs) {
  if (ph.kind === 'prep' || ph.kind === 'manual') return { d: 0, t: 0 };
  const t = Math.max(0, ph.seconds - leftMs / 1000);
  if (ph.kind === 'work' && !ph.steps) return { d: ease(t / 2.5), t }; // Dehnen: sanft hinein, dann halten
  if (!ph.steps) return { d: 0, t };
  const { step, stepFrac } = repState(ph, leftMs);
  const n = ph.steps.length;
  if (n < 2) return { d: Math.sin(Math.PI * stepFrac), t }; // ohne Ablauf: eine sanfte Welle pro Wiederholung
  // Nach Position im Ablauf: erster Schritt bewegt hin, reines "Halten" bleibt, letzter Schritt geht zurück.
  const label = (ph.steps[step].label || '').toLowerCase();
  if (step === n - 1) return { d: 1 - ease(stepFrac), t };
  if (step > 0 && /^halt/.test(label)) return { d: 1, t };
  // "… und halten": in den ersten zwei Dritteln bewegen, dann ruhig halten.
  if (/halt/.test(label)) return { d: ease(stepFrac * 1.5), t };
  return { d: ease(stepFrac), t };
}

/* Geometrie: Winkel in Grad, 0 = nach oben, 90 = nach rechts, 180 = nach unten. Boden bei y = 186. */
const SHIN = 46;
const THIGH = 46;
const TORSO = 56;
const ARM = 36;
const NECK = 17;
const at = (p, len, deg) => [p[0] + len * Math.sin((deg * Math.PI) / 180), p[1] - len * Math.cos((deg * Math.PI) / 180)];
const P = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const line = (...pts) => `M${pts.map(P).join(' L')}`;

/** Mittelgelenk (Knie, Ellbogen) zwischen a und b; bend = 1 oder -1 wählt die Seite, in die es knickt. */
function joint(a, b, len, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), len * 2 - 0.01);
  const ang = Math.atan2(dy, dx) + bend * Math.acos(d / (2 * len));
  return [a[0] + len * Math.cos(ang), a[1] + len * Math.sin(ang)];
}

/** Gestrichelte Hilfslinie knapp hinter dem Rücken: zeigt, dass der Rücken gerade bleibt. */
function backGuide(hip, head, deg, side = 1) {
  const off = (p) => at(p, 11, deg + side * 90);
  return [off(hip), off(head)];
}

const GROUND = '<path class="fig-ground" d="M12 186 H188"/>';
/** Bike von der Seite, Lenker rechts bei (100, 100): Halt für Übungen im Stehen. */
const BIKE_PROP = `${GROUND}<path d="M22 186 H104 M40 186 L48 128 M36 122 H58 M48 150 L80 150 M80 186 L94 104 M86 100 H104"/><circle cx="66" cy="166" r="16"/>`;
const HAND_BAR = [100, 100];

function standingAtBike({ hip, torso = 0, near, far, nearArm = true }) {
  const sh = at(hip, TORSO, torso);
  const head = at(sh, NECK, torso);
  const el = joint(sh, HAND_BAR, ARM, -1);
  return {
    far: far || '',
    body: `${near} M${P(hip)} L${P(sh)}${nearArm ? ` L${P(el)} L${P(HAND_BAR)}` : ''}`,
    head,
    sh,
    spine: backGuide(hip, head, torso),
  };
}

/** Bein von Knöchel bis Hüfte mit Fußspitze nach links. */
function legUp(ankle, shinDeg, thighDeg, footDeg = -90) {
  const knee = at(ankle, SHIN, shinDeg);
  const hip = at(knee, THIGH, thighDeg);
  return { hip, path: line(at(ankle, 18, footDeg), ankle, knee, hip) };
}

function squatFigure(d) {
  const leg = legUp([132, 186], -16 * d, 44 * d);
  return { prop: BIKE_PROP, ...standingAtBike({ hip: leg.hip, torso: -22 * d, near: leg.path }) };
}

/** Schräge Liegestütze am Lenker: Körper bleibt eine gerade Linie von Ferse bis Kopf. */
function pushupFigure(d) {
  const ankle = [184, 186];
  const lean = -(20 + 11 * d);
  const hip = at(ankle, SHIN + THIGH, lean);
  const sh = at(hip, TORSO, lean);
  const head = at(sh, NECK, lean);
  const el = joint(sh, HAND_BAR, ARM, -1);
  return {
    prop: BIKE_PROP,
    body: `${line(at(ankle, 18, -110), ankle, hip, sh, el, HAND_BAR)}`,
    head,
    spine: backGuide(ankle, head, lean),
  };
}

/** Bein gestreckt ein kleines Stück nach hinten, Oberkörper bleibt aufrecht. */
function legBackFigure(d) {
  const stand = legUp([132, 186], 0, 0);
  const hip = stand.hip;
  const a = 180 - 22 * d;
  const knee = at(hip, THIGH, a);
  const ankle = at(knee, SHIN, a);
  const toe = at(ankle, 18, -90 - 22 * d);
  return { prop: BIKE_PROP, ...standingAtBike({ hip, torso: -4 * d, far: stand.path, near: line(hip, knee, ankle, toe) }) };
}

/** Wadenheben: Fußballen bleiben am Boden, die Fersen heben sich. */
function calfRaiseFigure(d) {
  const toe = [114, 186];
  const ankle = [132, 186 - 12 * d];
  const knee = at(ankle, SHIN, 0);
  const hip = at(knee, THIGH, 0);
  return { prop: BIKE_PROP, ...standingAtBike({ hip, near: line(toe, ankle, knee, hip) }) };
}

/** Rad von der Seite: Sattel links, Lenker rechts, Pedale drehen gleichmäßig. */
function bikeFigure(d, { t }) {
  const crank = [86, 158];
  const a = t * 2 * Math.PI * (60 / 60); // eine Umdrehung pro Sekunde, locker
  const pedal = (k) => [crank[0] + 13 * Math.cos(a + k), crank[1] + 13 * Math.sin(a + k)];
  const hip = [62, 96];
  const leg = (p) => {
    const knee = joint(hip, p, THIGH, -1);
    return line(hip, knee, p, [p[0] + 14, p[1]]);
  };
  const lean = 38;
  const sh = at(hip, TORSO - 4, lean);
  const head = at(sh, NECK, lean);
  const hand = [122, 86];
  const el = joint(sh, hand, ARM, 1);
  return {
    prop: `${GROUND}<path d="M40 186 H136 M62 100 L74 160 M52 98 H72 M74 160 L110 160 M120 186 L114 88 M108 84 H128 M56 186 L74 160"/><circle cx="${crank[0]}" cy="${crank[1]}" r="20"/>`,
    far: leg(pedal(Math.PI)),
    body: `${leg(pedal(0))} M${P(hip)} L${P(sh)} L${P(el)} L${P(hand)}`,
    head,
  };
}

/* Frontansicht für Brust/Schultern, Nacken und Abschluss: Mitte bei x = 100. */
function front({ armL, armR, headTilt = 0, lift = 0 }) {
  const neck = [100, 50 - lift];
  const shL = [80, 52 - lift];
  const shR = [120, 52 - lift];
  const head = at(neck, 20, headTilt);
  const neckTop = at(neck, 9, headTilt);
  const arm = (sh, spec) => line(sh, spec[0], spec[1]);
  return {
    body: `${line([84, 186], [92, 142], [96, 104], [104, 104], [108, 142], [116, 186])} M100 104 L${P(neck)} L${P(neckTop)} M${P(shL)} L${P(shR)} ${arm(shL, armL)} ${arm(shR, armR)}`,
    head,
    headR: 12,
  };
}
const hang = (side) => [
  [100 + side * 22, 80],
  [100 + side * 24, 106],
];

/** Arm seitlich an der Wand, Körper leicht weggedreht: hier als kleiner Schritt weg von der Wand. */
function chestFigure(d) {
  const f = front({ armL: [[58, 52 - 4 * d], [34, 50 - 6 * d]], armR: hang(1) });
  return { prop: `${GROUND}<path d="M28 40 V186"/>`, ...f };
}

/** Ohr Richtung Schulter, Schultern bleiben unten. */
function neckFigure(d) {
  return { prop: GROUND, ...front({ armL: hang(-1), armR: hang(1), headTilt: -32 * d }) };
}

/** Aufrecht stehen, Schultern locker; beim Einatmen hebt sich der Brustkorb kaum merklich. */
function standFigure(d) {
  return { prop: '', ...front({ armL: hang(-1), armR: hang(1), lift: 2.5 * d }) };
}

/** Knie, das nach vorn (links) zeigt, wie es natürlich beugt. */
function kneeFwd(hip, ankle, len) {
  const a = joint(hip, ankle, len, 1);
  const b = joint(hip, ankle, len, -1);
  return a[0] < b[0] ? a : b;
}

/** Kleiner Ausfallschritt: vorderes Schienbein senkrecht, hinteres Bein lang mit leicht gebeugtem Knie,
    Ferse hinten angehoben. Oberkörper aufrecht, Hände an der Hüfte. Das Becken schiebt sich nur wenig nach vorn-unten. */
function hipFlexorFigure(d) {
  const frontAnkle = [88, 186];
  const frontKnee = [92, 186 - SHIN];
  const hipX = 120 + 4 * d;
  const hip = [hipX, frontKnee[1] - Math.sqrt(THIGH * THIGH - (hipX - frontKnee[0]) ** 2)];
  const backToe = [160, 186];
  const backAnkle = [174, 178];
  const bk = kneeFwd(hip, backAnkle, THIGH);
  const sh = at(hip, TORSO, 0);
  const head = at(sh, NECK, 0);
  const hand = [hip[0] - 2, hip[1] - 6];
  const el = joint(sh, hand, 20, 1);
  return {
    prop: GROUND,
    far: line(hip, bk, backAnkle, backToe),
    body: `${line(hip, frontKnee, frontAnkle, [frontAnkle[0] - 18, 186])} M${P(hip)} L${P(sh)} L${P(el)} L${P(hand)}`,
    head,
    spine: backGuide(hip, head, 0),
  };
}

/** Ferse zum Po, eine Hand am Bike, Knie zeigen nach unten. */
function quadFigure(d) {
  const stand = legUp([132, 186], 0, 0);
  const hip = stand.hip;
  const knee = at(hip, THIGH, 184);
  const ankle = at(knee, SHIN, 180 - 160 * d);
  const sh = at(hip, TORSO, 0);
  const head = at(sh, NECK, 0);
  const elFar = joint(sh, HAND_BAR, ARM, -1);
  const elNear = joint(sh, ankle, ARM, 1);
  return {
    prop: BIKE_PROP,
    far: `${stand.path} M${P(sh)} L${P(elFar)} L${P(HAND_BAR)}`,
    body: `${line(hip, knee, ankle, at(ankle, 16, 270 - 160 * d))} M${P(hip)} L${P(sh)} L${P(elNear)} L${P(ankle)}`,
    head,
    spine: backGuide(hip, head, 0),
  };
}

/** Ausfallschritt am Bike, hinteres Bein gestreckt, Ferse am Boden. */
function calfStretchFigure(d) {
  const back = [172, 186];
  const lean = -(10 + 10 * d);
  const hip = at(back, SHIN + THIGH, lean);
  const frontAnkle = [110, 186];
  const fk = kneeFwd(hip, frontAnkle, THIGH);
  return {
    prop: BIKE_PROP,
    ...standingAtBike({ hip, torso: lean, far: line(hip, fk, frontAnkle, [frontAnkle[0] - 18, 186]), near: line([back[0] - 18, 186], back, hip) }),
  };
}

function figureSvg(ph, small) {
  return `<svg class="fig${small ? ' fig-small' : ''}" id="fig" viewBox="0 0 200 200" aria-hidden="true">
    <g id="fig-mirror"><g class="fig-prop" id="fig-prop"></g><g id="fig-dyn"></g></g>
  </svg>`;
}

function paintFigure(ph, leftMs) {
  const svg = document.getElementById('fig');
  const fig = figureFor(ph.item);
  if (!svg || !fig) return;
  const { d, t } = figureMotion(ph, leftMs);
  const f = fig(d, { t });
  const prop = document.getElementById('fig-prop');
  if (prop.dataset.name !== ph.item.name) {
    prop.innerHTML = f.prop;
    prop.dataset.name = ph.item.name;
  }
  // Zweite Seite: Bild spiegeln, damit der Wechsel auch optisch klar ist.
  document.getElementById('fig-mirror').setAttribute('transform', ph.side === 2 ? 'translate(200 0) scale(-1 1)' : '');
  const spine = f.spine ? `<path class="fig-spine" d="${line(...f.spine)}"/>` : '';
  document.getElementById('fig-dyn').innerHTML =
    `${f.far ? `<path class="fig-body fig-far" d="${f.far}"/>` : ''}${spine}` +
    `<path class="fig-body" d="${f.body}"/><circle class="fig-head" cx="${f.head[0].toFixed(1)}" cy="${f.head[1].toFixed(1)}" r="${f.headR || 11}"/>`;
}

/** Flüssige Bewegung zwischen den Timer-Ticks, nur solange eine Figur sichtbar ist. */
function animateFigure() {
  if (!timer || timer.paused || !document.getElementById('fig')) return;
  paintFigure(timer.phases[timer.idx], timer.endAt - Date.now());
  requestAnimationFrame(animateFigure);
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
  paintFigure(ph, leftMs);
  const bc = document.getElementById('breath-cue');
  if (bc) {
    // Atmung passend zur Bewegung: beim Anstrengen aus, beim Zurückgehen ein. Nie Luft anhalten.
    const b = breathNow(ph, leftMs);
    const sb = stretchBreath(ph, leftMs);
    bc.className = `breath-cue${b ? ' ' + b : ''}`;
    bc.textContent = b ? `${BREATH_WORD[b]}${sb ? ' · ' + Math.ceil(sb.left) : ''}` : '';
  }
  if (ph.kind === 'work' && ph.steps) {
    // Atem-Takt: Kommando groß, Kreis wächst beim Einatmen und schrumpft beim Ausatmen.
    const { step, stepLeft, stepFrac } = repState(ph, leftMs);
    clock.textContent = ph.steps[step].label;
    clock.classList.add('cue');
    const sub = document.getElementById('clock-sub');
    if (sub) sub.textContent = `noch ${Math.ceil(stepLeft)} s · gesamt ${fmtClock(leftMs / 1000)}`;
    const orb = document.getElementById('orb');
    if (orb) {
      const grow = step % 2 === 0;
      const f = grow ? stepFrac : 1 - stepFrac;
      orb.style.transform = `scale(${(0.55 + 0.45 * f).toFixed(3)})`;
    }
  } else if (ph.kind === 'reps') {
    const { rep, step, stepLeft } = repState(ph, leftMs);
    const label = ph.steps[step].label;
    clock.textContent = label || String(rep);
    clock.classList.toggle('cue', !!label);
    clock.classList.toggle('long', label.length > 9);
    const sub = document.getElementById('clock-sub');
    if (sub) sub.textContent = label ? `${rep} von ${ph.reps} · noch ${Math.ceil(stepLeft)} s` : `Wiederholung von ${ph.reps}`;
  } else clock.textContent = fmtClock(leftMs / 1000);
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
  if (timer) {
    paintTimer();
    requestAnimationFrame(animateFigure);
  }
}

function fmtDuration(sec) {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} Min ${s} s` : `${m} Min`;
}

/** Ungefähre Gesamtdauer eines Durchgangs inkl. Vorlauf (bei eigenem Tempo ohne Kraft). */
function programSeconds(mode, rec) {
  const st = state.settings;
  let sec = 0;
  for (const b of st.routines[mode]) {
    if (rec && blockDone(rec, mode, b)) continue;
    for (const it of b.items) {
      const n = it.sides ? 2 : 1;
      const repLen = parseFlow(it.flow, st.repSeconds).reduce((x, y) => x + y.sec, 0);
      const per = b.type === 'timer' ? it.value : st.strengthPacing === 'tempo' ? it.value * repLen : 0;
      sec += n * (per + st.prepSeconds);
    }
    sec += st.blockBreakSeconds;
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
  const allDone = n >= day.required;
  const st = computeStreaks();
  const started = state.settings.routines[mode].some((b) => blockDone(rec, mode, b));

  // Startseite: Streak, Stand von heute, ein Knopf. Alles andere liegt in Kalender/Einstellungen.
  const action = allDone
    ? `<p class="home-done">Für heute erledigt.</p>`
    : `<button class="primary home-start" data-act="program">${started ? 'Weitermachen' : 'Start'}</button>
       <button class="quiet home-mini" data-act="mode" data-mode="${mode === 'mini' ? 'full' : 'mini'}">${
         mode === 'mini' ? 'Mini-Durchgang aktiv · zurück zu normal' : 'Schlechter Tag? Mini-Durchgang'
       }</button>`;

  // Wie im Banner: die letzten zwei Wochen als Raster, darunter die Streak als Leiste.
  const monday = weekOf(k);
  let cells = WEEKDAYS.map((w) => `<span class="wd">${w}</span>`).join('');
  for (let i = -7; i < 7; i++) {
    const dk = addDays(monday, i);
    const dd = state.days[dk];
    const cls = st.status[dk] || (dd && dd.partial ? 'partial' : '');
    const label = cls === 'full' ? 'erledigt' : cls === 'mini' ? 'Mini-Tag' : cls === 'frozen' ? 'Joker' : cls === 'partial' ? 'teilweise' : '';
    cells += `<span class="sq ${cls} ${dk === k ? 'today' : ''} ${dk > k ? 'future' : ''}" title="${label}"></span>`;
  }
  return `<div class="screen home">
    <div class="week-grid" aria-hidden="true">${cells}</div>
    <div class="streak-bar">
      <b>${st.current}</b>
      <span>${st.current === 1 ? 'Tag' : 'Tage'} in Folge · ohne Druck</span>
    </div>
    <p class="home-today">Heute <b>${Math.min(n, day.required)}/${day.required}</b></p>
    ${action}
    ${updateReady ? '<button class="quiet" data-act="update">Neue Version bereit · jetzt laden</button>' : ''}
  </div>`;
}

function renderTimer() {
  const ph = timer.phases[timer.idx];
  const isWork = (p) => p.kind !== 'prep';
  const works = timer.phases.filter(isWork);
  const workIdx = timer.phases.slice(0, timer.idx + 1).filter(isWork).length + (ph.kind === 'prep' ? 1 : 0);
  const next = timer.phases.slice(timer.idx + 1).find(isWork);
  const prepText = ph.isBreak ? `Pause · gleich: ${ph.block.title}` : ph.side === 2 ? 'Seite wechseln' : 'Gleich: in Position gehen';
  const all = state.settings.routines[timer.mode];
  const where = `${esc(ph.block.title)} (Block ${all.indexOf(ph.block) + 1} von ${all.length})`;
  const breath = ph.kind === 'work' && ph.steps;
  const sub = breath
    ? ' '
    : ph.kind === 'reps'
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
    <div class="timer-clock${figureFor(ph.item) ? ' has-fig' : ''}">
      ${breath ? `<div class="orb-wrap" aria-hidden="true"><div class="orb" id="orb"></div>${figureFor(ph.item) ? figureSvg(ph, true) : ''}</div>` : ''}
      ${!breath && figureFor(ph.item) ? `<div class="fig-wrap">${figureSvg(ph)}</div>` : ''}
      <div class="clock ${ph.kind === 'prep' ? 'prep' : ''}" id="clock" role="timer" aria-live="off">0</div>
      ${sub ? `<p class="clock-sub" id="clock-sub">${sub}</p>` : ''}
      ${ph.kind === 'reps' || stretchBreath(ph, ph.seconds * 1000) ? '<p class="breath-cue" id="breath-cue"></p>' : ''}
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
    <p class="muted small">${st.jokerUsedThisWeek ? 'Joker diese Woche: eingesetzt' : 'Joker diese Woche: verfügbar'}</p>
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
            ${
              true
                ? `<div class="field"><label class="small muted" for="f-${mode}-${b.id}-${i}">${b.type === 'check' ? 'Ablauf pro Wiederholung' : 'Takt (optional, ohne Luftanhalten)'}</label>
              <input type="text" id="f-${mode}-${b.id}-${i}" value="${esc(it.flow || '')}" placeholder="${b.type === 'check' ? 'z. B. Hoch und halten 3 ausatmen · Runter 2 einatmen' : 'optional, z. B. Einatmen 4 · Ausatmen 6'}" data-edit="flow" data-mode="${mode}" data-block="${b.id}" data-i="${i}" /></div>`
                : ''
            }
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
        <label for="brk">Pause zwischen den Blöcken (Sekunden)</label>
        <input type="number" id="brk" min="0" max="180" inputmode="numeric" value="${s.blockBreakSeconds}" data-edit="brk" />
        <p class="muted small">Zum Wechseln zwischen Rad, Kraft und Stretching.</p>
      </div>
      <div class="field">
        <label for="prep">Vorlauf vor jeder Übung (Sekunden)</label>
        <input type="number" id="prep" min="0" max="30" inputmode="numeric" value="${s.prepSeconds}" data-edit="prep" />
        <p class="muted small">Zeit zum Umstellen und Seitenwechseln. 0 schaltet den Vorlauf ab.</p>
      </div>
      <div class="field">
        <span>Takt der Kraftübungen</span>
        <div class="row" role="group" aria-label="Takt der Kraftübungen">
          <button class="chip" data-act="pacing" data-pacing="tempo" aria-pressed="${s.strengthPacing === 'tempo'}">Fester Takt</button>
          <button class="chip" data-act="pacing" data-pacing="manual" aria-pressed="${s.strengthPacing === 'manual'}">Eigenes Tempo</button>
        </div>
      </div>
      ${
        s.strengthPacing === 'tempo'
          ? `<div class="field">
        <label for="rep">Sekunden pro Wiederholung (für Übungen ohne eigenen Ablauf)</label>
        <input type="number" id="rep" min="2" max="10" inputmode="numeric" value="${s.repSeconds}" data-edit="rep" />
        <p class="muted small">Jede Wiederholung läuft nach dem Ablauf der Übung (z. B. Runter 2 · Halten 1 · Hoch 2). Weiteratmen, nicht pressen.</p>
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
    case 'mode': {
      const day = dayRecord(k);
      activeSession(day).mode = ds.mode;
      save();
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
      block.items.push({ name: 'Neue Übung', text: '', value: block.type === 'timer' ? 30 : 8, sides: false, flow: block.type === 'check' ? 'Hoch 2 ausatmen · Runter 2 einatmen' : '' });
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
    case 'brk':
      s.blockBreakSeconds = clampInt(el.value, 0, 180);
      el.value = s.blockBreakSeconds;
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
      if (ds.edit === 'flow') it.flow = el.value.slice(0, 120);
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
