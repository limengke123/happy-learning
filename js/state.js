/* Momo Word Basket — settings + spaced-repetition progress state. */

import { WORDS, BY_ID, PACK_BY_ID, POS, PACKS, LANGS, KEY, COMBO_BY_ID, TREASURE_BY_ID } from './data.js';
import { blank } from './util.js';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
  catch (e) { return {}; }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ settings: settings, progress: progress })); }
  catch (e) {}
}

function normalize(p) {
  p = p || {};
  p.words = p.words || {};
  WORDS.forEach(function (w) {
    var r = p.words[w.id] || {};
    ['en', 'fr'].forEach(function (l) {
      r[l] = Object.assign(blank(), r[l] || {});
      r[l].lvl = Math.max(0, Math.min(5, Number(r[l].lvl) || 0));
      r[l].due = Number(r[l].due) || 0;
      r[l].seen = !!r[l].seen;
      r[l].tries = Math.max(0, Number(r[l].tries) || 0);
      r[l].misses = Math.max(0, Number(r[l].misses) || 0);
    });
    p.words[w.id] = r;
  });
  p.sessions = Math.max(0, Number(p.sessions) || 0);
  p.stats = Object.assign({ trials: 0, firstTry: 0 }, p.stats || {});
  p.checks = p.checks || {};
  // Concepts shown in the previous round. Kept as a separate list so a
  // word never comes back in the very next round just because its due date
  // says so; the due date is still honored one round later.
  var recent = [];
  (Array.isArray(p.recent) ? p.recent : []).forEach(function (id) {
    if (BY_ID[id] && recent.indexOf(id) < 0) recent.push(id);
  });
  p.recent = recent.slice(0, 20);

  // Real confusion pairs: target word -> the card the child tapped instead.
  // Older saves simply get an empty map.
  var confusions = {};
  var rawConfusions = p.confusions && typeof p.confusions === 'object' ? p.confusions : {};
  Object.keys(rawConfusions).forEach(function (targetId) {
    if (!BY_ID[targetId] || !rawConfusions[targetId] || typeof rawConfusions[targetId] !== 'object') return;
    var row = {};
    Object.keys(rawConfusions[targetId]).forEach(function (chosenId) {
      if (!BY_ID[chosenId] || chosenId === targetId) return;
      var count = Math.max(0, Number(rawConfusions[targetId][chosenId]) || 0);
      if (count > 0) row[chosenId] = count;
    });
    if (Object.keys(row).length) confusions[targetId] = row;
  });
  p.confusions = confusions;

  var days = {};
  var rawDays = p.days && typeof p.days === 'object' ? p.days : {};
  Object.keys(rawDays).forEach(function (key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    var n = Math.max(0, Number(rawDays[key]) || 0);
    if (n > 0) days[key] = n;
  });
  p.days = days;

  var altPicks = {};
  var rawAltPicks = p.altPicks && typeof p.altPicks === 'object' ? p.altPicks : {};
  Object.keys(rawAltPicks).forEach(function (key) {
    if (!/^[a-z0-9_]+:(en|fr):[123]$/.test(key)) return;
    var n = Number(rawAltPicks[key]);
    if (Number.isInteger(n) && n >= 0 && n <= 2) altPicks[key] = n;
  });
  p.altPicks = altPicks;

  // Combo mode ("find the red ball") keeps its own counters, separate from
  // the spaced-repetition progress above: played counts rounds started,
  // correct counts first-try answers, seen counts correct answers per combo.
  var comboRaw = p.combo && typeof p.combo === 'object' ? p.combo : {};
  var comboSeen = {};
  var rawComboSeen = comboRaw.seen && typeof comboRaw.seen === 'object' ? comboRaw.seen : {};
  Object.keys(rawComboSeen).forEach(function (id) {
    if (COMBO_BY_ID[id]) comboSeen[id] = Math.max(0, Number(rawComboSeen[id]) || 0);
  });
  p.combo = {
    played: Math.max(0, Number(comboRaw.played) || 0),
    correct: Math.max(0, Number(comboRaw.correct) || 0),
    seen: comboSeen
  };

  // Treasure Hunt keeps its own counters, exactly like combo: played counts
  // rounds started, correct counts first-try answers, seen counts correct
  // answers per mission. The word SRS above is never touched by it.
  var treasureRaw = p.treasure && typeof p.treasure === 'object' ? p.treasure : {};
  var treasureSeen = {};
  var rawTreasureSeen = treasureRaw.seen && typeof treasureRaw.seen === 'object' ? treasureRaw.seen : {};
  Object.keys(rawTreasureSeen).forEach(function (id) {
    if (TREASURE_BY_ID[id]) treasureSeen[id] = Math.max(0, Number(rawTreasureSeen[id]) || 0);
  });
  p.treasure = {
    played: Math.max(0, Number(treasureRaw.played) || 0),
    correct: Math.max(0, Number(treasureRaw.correct) || 0),
    seen: treasureSeen
  };
  return p;
}

var saved = load();
export var settings = Object.assign({ mode: 'both', length: 8, choices: 4, showHint: true, enLevel: 2, frLevel: 3, speed: 1, pos: 'all', pack: '' }, saved.settings || {});
if (['en', 'fr', 'both'].indexOf(settings.mode) < 0) settings.mode = 'both';
if ([6, 8, 10].indexOf(Number(settings.length)) < 0) settings.length = 8;
// How many picture cards each question shows (3–5, default 4). Older saves
// have no choices field and get the new default; anything outside 3–5
// (e.g. a hand-edited save) falls back to 4 instead of breaking the round.
if ([3, 4, 5].indexOf(Number(settings.choices)) < 0) settings.choices = 4;
settings.choices = Number(settings.choices);
settings.length = Number(settings.length);
settings.showHint = settings.showHint !== false;
settings.enLevel = [1, 2, 3].indexOf(Number(settings.enLevel)) >= 0 ? Number(settings.enLevel) : 2;
settings.frLevel = [1, 2, 3].indexOf(Number(settings.frLevel)) >= 0 ? Number(settings.frLevel) : 3;
settings.speed = [0.8, 1, 1.2].indexOf(Number(settings.speed)) >= 0 ? Number(settings.speed) : 1;
if (settings.pos !== 'all' && !POS[settings.pos]) settings.pos = 'all';
if (!PACK_BY_ID[settings.pack]) settings.pack = PACKS[0] ? PACKS[0].id : '';
// One-time move from the old two-level French setup to the new L3. The
// parent asked for the deeper French prompts; switching back is one tap in
// the settings sheet. Explicit L1 stays untouched.
var migratedFr3 = false;
if (saved.settings && !saved.settings.frLevelV3) {
  if (Number(saved.settings.frLevel) === 2) settings.frLevel = 3;
  settings.frLevelV3 = true;
  migratedFr3 = true;
} else if (!saved.settings) {
  settings.frLevelV3 = true;
}
export var progress = normalize(saved.progress);
if (migratedFr3) save();

export function levelFor(lang) {
  return lang === 'en' ? settings.enLevel : settings.frLevel;
}

// Number of wrong cards per question: choices minus the answer itself.
// Word, check and combo sessions all go through here, so the setting
// applies everywhere a round is built.
export function foilCount() {
  return settings.choices - 1;
}

export function promptFor(item) {
  var word = BY_ID[item.id][item.lang];
  var level = Math.min(item.level || levelFor(item.lang), word.prompts.length);
  var index = level - 1;
  var alts = word.alts && word.alts[String(level)];
  var variant = Math.max(0, Math.min(Number(item.variant) || 0, alts ? alts.length : 0));
  var suffix = index === 0 ? '' : String(index + 1);
  if (variant > 0) suffix += String.fromCharCode(97 + variant); // b, c
  return {
    text: variant > 0 ? alts[variant - 1] : word.prompts[index],
    file: item.lang + '/' + item.id + '_prompt' + suffix,
    level: level,
    variant: variant
  };
}

export function pickVariant(id, lang, level) {
  var word = BY_ID[id][lang];
  var alts = word.alts && word.alts[String(level)];
  var count = 1 + (alts ? alts.length : 0);
  if (count <= 1) return 0;
  var key = id + ':' + lang + ':' + level;
  var last = progress.altPicks[key];
  var pool = [];
  for (var i = 0; i < count; i++) if (i !== last) pool.push(i);
  var pick = pool[Math.floor(Math.random() * pool.length)];
  progress.altPicks[key] = pick;
  return pick;
}

export var state = {
  screen: 'home',
  session: null,
  last: null,
  starting: false
};

export function getRec(id) {
  if (!progress.words[id]) progress.words[id] = { en: blank(), fr: blank() };
  var r = progress.words[id];
  if (!r.en) r.en = blank();
  if (!r.fr) r.fr = blank();
  return r;
}

export function mastered(lang) {
  return WORDS.filter(function (w) { return getRec(w.id)[lang].seen && getRec(w.id)[lang].lvl >= 3; }).length;
}

export function seenCount(lang) {
  return WORDS.filter(function (w) { return getRec(w.id)[lang].seen; }).length;
}

export function activeWords() {
  return settings.pos === 'all' ? WORDS : WORDS.filter(function (w) { return w.pos === settings.pos; });
}

export function dueWords() {
  var no = progress.sessions + 1;
  // A round only reviews the language(s) it is playing. Counting both
  // languages here made the home badge and review button disagree with
  // buildSession() in single-language mode.
  var langs = settings.mode === 'both' ? LANGS : [settings.mode];
  return WORDS.filter(function (w) {
    return langs.some(function (l) {
      var r = getRec(w.id)[l];
      return r.seen && r.due <= no;
    });
  });
}

// progress is a live binding: other modules read it, only this module
// reassigns it (used by the "clear progress" button).
export function resetProgress() { progress = normalize({}); }
