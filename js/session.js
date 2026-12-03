/* Momo Word Basket — round building (pick words, foils, scheduling). */

import { WORDS, BY_ID, PACK_BY_ID, PACKS, LANGS, CONFUSE, INTERVALS, COMBOS, COMBO_NOUNS, TREASURES, packWordList } from './data.js';
import { shuffle, todayKey } from './util.js';
import { settings, progress, save, levelFor, foilCount, pickVariant, getRec, activeWords } from './state.js';

/* ---------------- session building ---------------- */

// The five Elsa/ice words enter the first round first, so the child meets
// her interest words immediately instead of waiting for a random draw.
var INTEREST = { elsa: true, snowflake: true, ice: true, magic: true, castle: true };

export function pickFoils(targetId, n) {
  var target = BY_ID[targetId];
  var bad = CONFUSE[targetId] || [];
  var picked = [];
  // Some contrasts are worth showing every time: dirty/clean, on/under,
  // skirt/dress, put on/take off. The data can name those foils explicitly.
  (target.foils || []).forEach(function (id) {
    if (picked.length < n && id !== targetId && BY_ID[id] && picked.indexOf(id) < 0) picked.push(id);
  });
  var pool = shuffle(WORDS.filter(function (w) {
    return w.id !== targetId && bad.indexOf(w.id) < 0 && picked.indexOf(w.id) < 0;
  }));
  pool.sort(function (a, b) {
    return (a.cat === target.cat ? 1 : 0) - (b.cat === target.cat ? 1 : 0);
  });
  pool.forEach(function (w) { if (picked.length < n) picked.push(w.id); });
  return picked;
}

export function sessionBase(no) {
  return {
    no: no,
    index: 0,
    completed: 0,
    stars: 0,
    misses: 0,
    penalized: false,
    answered: false,
    locked: false,
    current: null,
    cardIds: [],
    breakAt: 0,
    breakDone: false,
    promptPlays: 0,
    replayTimer: 0,
    recorded: {},
    demoTimer: 0,
    demo: false,
    results: []
  };
}

export function buildSession(kind) {
  kind = kind || 'play';
  var review = kind === 'review';
  var mode = settings.mode;
  var pool = review ? WORDS : activeWords();
  var len = Math.min(settings.length, pool.length);
  var no = progress.sessions + 1;
  var langs = mode === 'both' ? LANGS : [mode];
  var totalSeen = pool.filter(function (w) {
    return langs.some(function (l) { return getRec(w.id)[l].seen; });
  }).length;

  // Half of a normal round is brand-new material (four of eight), so the
  // bank keeps opening up instead of turning into an endless review deck.
  // Review mode still only draws words that are due.
  var newCap = review ? 0 : (totalSeen === 0 ? len : Math.min(4, len));
  var dueCap = review ? len : Math.max(0, len - newCap);

  // A concept shown last round is held back one round when there are enough
  // other concepts to fill the round. This kills the "same words again"
  // feeling without switching off spaced repetition: its due date stays in
  // the past and it comes back the round after next.
  var recent = review ? [] : (progress.recent || []);
  var recentSet = {};
  recent.forEach(function (id) { recentSet[id] = true; });
  var recentInPool = pool.filter(function (w) { return recentSet[w.id]; }).length;
  var skipRecent = !review && pool.length - recentInPool >= len;
  function blocked(id) { return skipRecent && recentSet[id]; }

  var concepts = pool.map(function (w) {
    var recs = langs.map(function (l) { return getRec(w.id)[l]; });
    return {
      id: w.id,
      seenAny: recs.some(function (r) { return r.seen; }),
      dueAny: recs.some(function (r) { return r.seen && r.due <= no; }),
      minLvl: Math.min.apply(null, recs.map(function (r) { return r.lvl; })),
      dueMin: Math.min.apply(null, recs.map(function (r) { return r.seen ? r.due : 9999; }))
    };
  });

  var dueOnes = concepts.filter(function (c) { return c.dueAny && !blocked(c.id); }).sort(function (a, b) {
    return a.minLvl - b.minLvl || a.dueMin - b.dueMin || Math.random() - 0.5;
  });
  if (review && !dueOnes.length) return null;
  var newOnes = shuffle(concepts.filter(function (c) { return !c.seenAny; }));
  newOnes.sort(function (a, b) {
    return (INTEREST[b.id] ? 1 : 0) - (INTEREST[a.id] ? 1 : 0);
  });
  var rest = shuffle(concepts.filter(function (c) {
    return c.seenAny && !c.dueAny && !blocked(c.id);
  }));
  var heldDue = skipRecent ? concepts.filter(function (c) {
    return c.dueAny && recentSet[c.id];
  }).sort(function (a, b) {
    return a.minLvl - b.minLvl || a.dueMin - b.dueMin || Math.random() - 0.5;
  }) : [];

  // Exactly one entry per concept: no word repeats inside a round.
  var picked = [];
  if (review) {
    dueOnes.forEach(function (c) { if (picked.length < len) picked.push(c); });
  } else {
    dueOnes.forEach(function (c) { if (picked.length < dueCap) picked.push(c); });
    var added = 0;
    newOnes.forEach(function (c) {
      if (picked.length >= len || added >= newCap) return;
      picked.push(c); added++;
    });
    // If there are fewer due reviews than the round can hold, open more new
    // words instead of recycling old ones.
    newOnes.forEach(function (c) {
      if (picked.length < len && picked.indexOf(c) < 0) picked.push(c);
    });
    rest.forEach(function (c) { if (picked.length < len) picked.push(c); });
    // Tiny pools (positions, adjectives) may not have enough non-recent
    // concepts; only then do last round's due words come back.
    heldDue.forEach(function (c) { if (picked.length < len) picked.push(c); });
    concepts.forEach(function (c) {
      if (picked.length < len && picked.indexOf(c) < 0) picked.push(c);
    });
  }

  shuffle(picked);

  // One language per word. In bilingual mode, the missing language wins over
  // a due review: otherwise a word learned in English keeps coming back in
  // English while its French version never gets a turn.
  var assignments;
  if (mode === 'both') {
    var enSlots = Math.ceil(len / 2);
    var frSlots = Math.floor(len / 2);
    var enCount = 0;
    var frCount = 0;
    assignments = picked.map(function (c) {
      var recs = getRec(c.id);
      var unseen = LANGS.filter(function (l) { return !recs[l].seen; });
      if (unseen.length === 1) return unseen[0];
      var due = LANGS.filter(function (l) { return recs[l].seen && recs[l].due <= no; });
      return due.length === 1 ? due[0] : null;
    });
    assignments.forEach(function (l) {
      if (l === 'en') enCount++;
      if (l === 'fr') frCount++;
    });
    assignments = assignments.map(function (l) {
      if (l) return l;
      var chooseEn;
      if (enCount >= enSlots) chooseEn = false;
      else if (frCount >= frSlots) chooseEn = true;
      else chooseEn = Math.random() < 0.5;
      if (chooseEn) { enCount++; return 'en'; }
      frCount++;
      return 'fr';
    });
  } else {
    assignments = picked.map(function () { return mode; });
  }

  var queue = picked.map(function (c, i) {
    var lang = assignments[i];
    var level = levelFor(lang);
    return { id: c.id, lang: lang, foils: pickFoils(c.id, foilCount()), variant: pickVariant(c.id, lang, level) };
  });

  var breakAt = Math.floor(queue.length / 2);
  if (queue.length < 4 || breakAt >= queue.length) breakAt = 0;

  progress.recent = picked.map(function (c) { return c.id; });
  progress.sessions = no;
  var key = todayKey();
  progress.days[key] = (progress.days[key] || 0) + 1;
  save();

  var s = sessionBase(no);
  s.kind = kind;
  s.queue = queue;
  s.breakAt = breakAt;
  s.demo = kind === 'play' && progress.sessions === 1 && progress.stats.trials === 0;
  return s;
}

/* ---------------- combo mode (adjective + noun) ---------------- */

// Foils are only pictures — their audio is never played. They are drawn in
// order of how much they teach, so any foil count still shows the sharpest
// contrasts first:
//   1. same noun, another adjective in its group (red ball vs blue ball);
//   2. same adjective, another noun (red ball vs red apple);
//   3. another adjective and another noun, only needed for 5 options.
// With 3 options this is exactly the old pair; with 4, a colour combo also
// gets its third colour, and a size combo gets a second same-size noun.
function comboFoils(c, n) {
  n = Math.max(1, Number(n) || 2);
  var group = (c.adj === 'red' || c.adj === 'blue' || c.adj === 'yellow')
    ? ['red', 'blue', 'yellow'] : ['big', 'small'];
  var target = c.adj + ':' + c.noun;
  var picked = [];
  function add(key) {
    if (picked.length < n && key !== target && picked.indexOf(key) < 0) picked.push(key);
  }
  shuffle(group.filter(function (a) { return a !== c.adj; })).forEach(function (a) {
    add(a + ':' + c.noun);
  });
  shuffle(COMBO_NOUNS.filter(function (noun) { return noun !== c.noun; })).forEach(function (noun) {
    add(c.adj + ':' + noun);
  });
  var allAdjs = ['red', 'blue', 'yellow', 'big', 'small'];
  var others = [];
  allAdjs.forEach(function (a) {
    if (a === c.adj) return;
    COMBO_NOUNS.forEach(function (noun) {
      if (noun !== c.noun) others.push(a + ':' + noun);
    });
  });
  shuffle(others).forEach(add);
  return picked;
}

export function buildComboSession() {
  var mode = settings.mode;
  var picked = shuffle(COMBOS.slice()).slice(0, 6);
  var langs;
  if (mode === 'both') {
    langs = shuffle(['en', 'en', 'en', 'fr', 'fr', 'fr']);
  } else {
    langs = picked.map(function () { return mode; });
  }
  var queue = picked.map(function (c, i) {
    return {
      id: c.adj + ':' + c.noun,
      combo: c.id,
      adj: c.adj,
      noun: c.noun,
      lang: langs[i],
      foils: comboFoils(c, foilCount())
    };
  });

  // Combo rounds do not touch the word SRS: no sessions counter, no recent
  // list, no due dates. Only the separate progress.combo counters move —
  // plus the daily "today" counter, so the home screen counts every round.
  progress.combo.played++;
  var key = todayKey();
  progress.days[key] = (progress.days[key] || 0) + 1;
  save();

  var s = sessionBase(progress.sessions + 1);
  s.kind = 'combo';
  s.queue = queue;
  s.breakAt = 0;
  return s;
}

/* ---------------- treasure hunt (noun + adjective + position) ---------------- */

// Foils are the same treasure in other positions: the four cards of one
// question differ ONLY in where the treasure is relative to the box, so
// the child must hear the position word to pick the right card.
var TREASURE_POSITIONS = ['on', 'inside', 'under', 'in_front', 'behind', 'next_to'];
function treasureFoils(t, n) {
  var picked = [];
  shuffle(TREASURE_POSITIONS.filter(function (p) { return p !== t.pos; })).forEach(function (p) {
    if (picked.length < n) picked.push(t.noun + ':' + p);
  });
  return picked;
}

export function buildTreasureSession() {
  var mode = settings.mode;
  var seen = progress.treasure.seen;
  var unseen = shuffle(TREASURES.filter(function (t) { return !seen[t.id]; }));
  var seenList = shuffle(TREASURES.filter(function (t) { return seen[t.id]; }));

  // 5 missions per round: 2 new + 3 review. When fewer than 3 have been
  // seen yet, unseen missions fill the round instead.
  var picked = [];
  unseen.forEach(function (t) { if (picked.length < 2) picked.push(t); });
  seenList.forEach(function (t) { if (picked.length < 5) picked.push(t); });
  unseen.forEach(function (t) { if (picked.length < 5 && picked.indexOf(t) < 0) picked.push(t); });
  seenList.forEach(function (t) { if (picked.length < 5 && picked.indexOf(t) < 0) picked.push(t); });
  shuffle(picked);

  var langs;
  if (mode === 'both') {
    langs = shuffle(['en', 'en', 'en', 'fr', 'fr']);
  } else {
    langs = picked.map(function () { return mode; });
  }
  var queue = picked.map(function (t, i) {
    return {
      id: t.noun + ':' + t.pos,
      treasure: t.id,
      noun: t.noun,
      adj: t.adj,
      pos: t.pos,
      lang: langs[i],
      foils: treasureFoils(t, foilCount())
    };
  });

  // Treasure rounds do not touch the word SRS: no sessions counter, no
  // recent list, no due dates. Only the separate progress.treasure counters —
  // plus the daily "today" counter, so the home screen counts every round.
  progress.treasure.played++;
  var key = todayKey();
  progress.days[key] = (progress.days[key] || 0) + 1;
  save();

  var s = sessionBase(progress.sessions + 1);
  s.kind = 'treasure';
  s.queue = queue;
  s.breakAt = 0;
  return s;
}

export function buildCheck(packId) {
  var pack = PACK_BY_ID[packId] || PACKS[0];
  if (!pack) return null;
  var ids = packWordList(pack);
  if (!ids.length) return null;
  var no = progress.sessions + 1;
  var lang = pack.lang === 'en' ? 'en' : 'fr';
  var level = Math.max(1, Math.min(3, Number(pack.level) || 1));
  var queue = shuffle(ids.slice()).map(function (id) {
    return { id: id, lang: lang, level: level, foils: pickFoils(id, foilCount()) };
  });
  progress.sessions = no;
  save();

  var s = sessionBase(no);
  s.kind = 'check';
  s.packId = pack.id;
  s.packLabel = pack.label;
  s.queue = queue;
  s.breakAt = 0;
  return s;
}

export function noteConfusion(targetId, chosenId) {
  if (!targetId || !chosenId || targetId === chosenId) return;
  if (!progress.confusions[targetId]) progress.confusions[targetId] = {};
  var row = progress.confusions[targetId];
  row[chosenId] = (Number(row[chosenId]) || 0) + 1;
}

export function record(s, ok) {
  var key = s.current.id + ':' + s.current.lang;
  if (s.recorded[key]) return;
  s.recorded[key] = true;
  var rec = getRec(s.current.id)[s.current.lang];
  rec.seen = true;
  rec.tries++;
  if (!ok) rec.misses++;
  if (ok) {
    if (s.penalized) {
      rec.due = s.no + 1;
    } else {
      rec.lvl = Math.min(5, rec.lvl + 1);
      rec.due = s.no + INTERVALS[rec.lvl - 1];
      progress.stats.firstTry++;
    }
    progress.stats.trials++;
  } else {
    rec.lvl = Math.max(0, rec.lvl - 1);
    rec.due = s.no + 1;
    s.penalized = true;
  }
}
