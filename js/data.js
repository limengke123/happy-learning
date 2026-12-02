/* Momo Word Basket — word data index (reads window.MOMO_DATA).
   Imports levelFor from state.js only (used at call time inside
   treasurePromptFor); state.js imports this module, so this is a cycle,
   but both sides only call across it after both modules have evaluated. */

import { levelFor } from './state.js';

var DATA = window.MOMO_DATA;
if (!DATA || !Array.isArray(DATA.words)) {
  document.body.textContent = '词库加载失败：请确认 word-data.js 与 index.html 在同一目录。';
  throw new Error('MOMO_DATA failed to load');
}

export var WORDS = DATA.words;
export var ACTIONS = DATA.actions;
export var PACKS = DATA.packs || [];
export var COMBOS = DATA.combos || [];
export var COMBO_BY_ID = {};
COMBOS.forEach(function (c) { COMBO_BY_ID[c.id] = c; });
export var TREASURES = DATA.treasures || [];
export var TREASURE_BY_ID = {};
TREASURES.forEach(function (t) { TREASURE_BY_ID[t.id] = t; });
export var COMBO_NOUNS = [];
COMBOS.forEach(function (c) { if (COMBO_NOUNS.indexOf(c.noun) < 0) COMBO_NOUNS.push(c.noun); });
export var BY_ID = {};
WORDS.forEach(function (w) { BY_ID[w.id] = w; });

export var LANGS = ['en', 'fr'];
export var POS = {
  noun: { label: '名词', hint: '人、东西、地方' },
  verb: { label: '动词', hint: '动作' },
  adj: { label: '形容词', hint: '样子、感觉' },
  position: { label: '位置词', hint: '在哪里' }
};
export var POS_ORDER = ['noun', 'verb', 'adj', 'position'];
export var PACK_BY_ID = {};
PACKS.forEach(function (p) { PACK_BY_ID[p.id] = p; });
export var INTERVALS = [1, 2, 4, 8, 16];
export var KEY = 'momo-word-basket.v1';
export var COLORS = ['#FF8A6B', '#FFCE6B', '#8FD3B6', '#86C5EA', '#E97A9A', '#B79CED', '#F4A261'];

export var CONFUSE = {
  banana: ['moon'], moon: ['banana'],
  cat: ['dog', 'bear'], dog: ['cat', 'bear'], bear: ['cat', 'dog'],
  duck: ['bird'], bird: ['duck'],
  sun: ['star'], star: ['sun'],
  flower: ['tree'], tree: ['flower']
};
[
  ['cat', 'lion'], ['cat', 'tiger'], ['lion', 'tiger'],
  ['bear', 'elephant'], ['bear', 'monkey'], ['duck', 'penguin'], ['zebra', 'penguin'],
  ['bus', 'train'], ['bus', 'car'], ['train', 'car'], ['car', 'bicycle'],
  ['airplane', 'helicopter'], ['airplane', 'rocket'], ['helicopter', 'rocket'],
  ['bird', 'airplane'], ['bird', 'helicopter'],
  ['fish', 'boat'], ['fish', 'turtle'], ['apple', 'orange'], ['ball', 'orange'],
  ['strawberry', 'grapes'], ['cake', 'cookie'],
  ['cloud', 'rain'], ['cloud', 'snowflake'], ['rain', 'water'], ['ice', 'water'],
  ['star', 'snowflake'], ['tree', 'mountain'], ['tree', 'giraffe'], ['house', 'castle'],
  ['hand', 'nose'], ['hand', 'eyes'], ['nose', 'eyes'],
  ['skirt', 'dress'], ['triangle', 'rectangle'], ['teeth', 'tongue'],
  ['dirty', 'clean'], ['sky', 'cloud'], ['sky', 'sun'], ['sea', 'water'],
  ['snack', 'cookie'], ['snack', 'cake'], ['yogurt', 'milk'], ['papers', 'book'],
  ['goat', 'donkey'], ['put_on', 'take_off'], ['move', 'fall'], ['belt', 'scarf'],
  ['underwear', 'skirt'], ['underwear', 'dress'], ['underwear', 'scarf'],
  ['snack', 'apple'], ['snack', 'orange'], ['snack', 'grapes'], ['snack', 'watermelon'],
  ['snack', 'cookie'], ['snack', 'cake'], ['snack', 'yogurt'], ['snack', 'milk'], ['snack', 'cashews'],
  ['share', 'cookie'], ['share', 'snack'], ['prepare', 'egg'], ['prepare', 'cake'],
  ['catch', 'ball'], ['yogurt', 'spoon'],
  ['get_dressed', 'dirty'], ['get_dressed', 'clean'], ['get_dressed', 'skirt'],
  ['get_dressed', 'dress'], ['get_dressed', 'underwear'], ['get_dressed', 'put_on'],
  ['get_dressed', 'take_off'], ['work', 'papers']
].forEach(function (pair) {
  CONFUSE[pair[0]] = CONFUSE[pair[0]] || [];
  CONFUSE[pair[1]] = CONFUSE[pair[1]] || [];
  if (CONFUSE[pair[0]].indexOf(pair[1]) < 0) CONFUSE[pair[0]].push(pair[1]);
  if (CONFUSE[pair[1]].indexOf(pair[0]) < 0) CONFUSE[pair[1]].push(pair[0]);
});

export var INTRO = { en: "Let's play!", fr: 'On joue !' };
export var RETRY = { en: 'Hmm... try again.', fr: 'Hmm... essaie encore.' };
export var END = { en: 'You did it! Bravo!', fr: "C'est fini ! Bravo !" };
export var CHECK = { en: "Let's check your words! Listen carefully.", fr: 'On vérifie les mots ! Écoute bien.' };
export var CHECK_END = { en: "Good job! Let's look at the words together.", fr: 'Bravo ! Regardons les mots ensemble.' };

var MOMO = '' +
  '<svg class="momo" viewBox="0 0 220 210" aria-hidden="true">' +
    '<g class="momo-bob">' +
      '<g><ellipse cx="78" cy="44" rx="17" ry="38" fill="#EFC094" transform="rotate(-9 78 44)"/><ellipse cx="78" cy="46" rx="8" ry="24" fill="#F6B8B0" transform="rotate(-9 78 46)"/></g>' +
      '<g><ellipse cx="142" cy="44" rx="17" ry="38" fill="#EFC094" transform="rotate(9 142 44)"/><ellipse cx="142" cy="46" rx="8" ry="24" fill="#F6B8B0" transform="rotate(9 142 46)"/></g>' +
      '<ellipse cx="110" cy="130" rx="66" ry="63" fill="#F4C99B"/>' +
      '<ellipse cx="110" cy="151" rx="43" ry="37" fill="#FFF3DF"/>' +
      '<g class="eyes"><ellipse cx="86" cy="114" rx="6.5" ry="7.5" fill="#4A3226"/><ellipse cx="134" cy="114" rx="6.5" ry="7.5" fill="#4A3226"/><circle cx="88" cy="111" r="2.2" fill="#fff"/><circle cx="136" cy="111" r="2.2" fill="#fff"/></g>' +
      '<ellipse cx="68" cy="132" rx="11" ry="6" fill="#F7A9A0" opacity=".75"/><ellipse cx="152" cy="132" rx="11" ry="6" fill="#F7A9A0" opacity=".75"/>' +
      '<path d="M103 125 Q110 131 117 125" stroke="#4A3226" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M99 136 Q110 146 121 136" stroke="#4A3226" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
      '<path d="M75 170 Q110 184 145 170" stroke="#8FD3B6" stroke-width="13" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="48" cy="174" rx="10" ry="13" fill="#F4C99B"/><ellipse cx="172" cy="174" rx="10" ry="13" fill="#F4C99B"/>' +
    '</g>' +
  '</svg>';

document.querySelectorAll('[data-momo]').forEach(function (el) { el.innerHTML = MOMO; });

/* Hand-drawn SVG art for comparisons that need a controlled layout
   (positions, shapes, dirty/clean). Keyed by word id. Rendering order is
   FLASHCARDS -> ART -> the word's emoji. */

export var ART = {
  rectangle:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect x="12" y="28" width="76" height="44" rx="9" fill="#86C5EA" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M22 38 H78" stroke="#FFF3DF" stroke-width="3" stroke-linecap="round" opacity=".55"/>' +
      '<circle cx="18" cy="34" r="2.4" fill="#5B4636"/><circle cx="82" cy="34" r="2.4" fill="#5B4636"/>' +
      '<circle cx="18" cy="66" r="2.4" fill="#5B4636"/><circle cx="82" cy="66" r="2.4" fill="#5B4636"/>' +
    '</svg>',

  triangle:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M50 16 L88 80 H12 Z" fill="#FF8A6B" stroke="#5B4636" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M50 28 L76 72 H24 Z" fill="none" stroke="#FFF3DF" stroke-width="2.4" opacity=".5"/>' +
      '<circle cx="50" cy="16" r="2.4" fill="#5B4636"/><circle cx="88" cy="80" r="2.4" fill="#5B4636"/><circle cx="12" cy="80" r="2.4" fill="#5B4636"/>' +
    '</svg>',

  dirty:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M35 24 L43 28 Q50 35 57 28 L65 24 L80 34 L72 47 L66 43 L68 82 Q50 88 32 82 L34 43 L28 47 L20 34 Z" fill="#FFFDF8" stroke="#5B4636" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M43 29 Q50 36 57 29" fill="none" stroke="#5B4636" stroke-width="2.4" opacity=".5"/>' +
      '<ellipse cx="42" cy="55" rx="8" ry="6" fill="#8C5A32"/>' +
      '<ellipse cx="58" cy="67" rx="6" ry="4.5" fill="#8C5A32"/>' +
      '<ellipse cx="52" cy="45" rx="4" ry="3.2" fill="#6D8C45"/>' +
      '<path d="M37 76 q5 4 10 0" fill="none" stroke="#B98A5E" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M74 22 q4 -5 8 0" fill="none" stroke="#5B4636" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>' +
    '</svg>',

  clean:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M35 24 L43 28 Q50 35 57 28 L65 24 L80 34 L72 47 L66 43 L68 82 Q50 88 32 82 L34 43 L28 47 L20 34 Z" fill="#F4FBFF" stroke="#5B4636" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M43 29 Q50 36 57 29" fill="none" stroke="#5B4636" stroke-width="2.4" opacity=".5"/>' +
      '<path d="M22 22 l2.5 7 7 2.5 -7 2.5 -2.5 7 -2.5 -7 -7 -2.5 7 -2.5 Z" fill="#FFCE6B"/>' +
      '<path d="M78 62 l2 5.5 5.5 2 -5.5 2 -2 5.5 -2 -5.5 -5.5 -2 5.5 -2 Z" fill="#FFCE6B"/>' +
      '<path d="M62 20 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6 Z" fill="#86C5EA"/>' +
      '<path d="M72 38 q6 0 6 6 q0 6 -6 6 q-6 0 -6 -6 q0 -6 6 -6" fill="#EAF7FF" stroke="#5B4636" stroke-width="2" opacity=".8"/>' +
    '</svg>',

  on:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="30" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<rect x="30" y="48" width="40" height="34" rx="5" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M30 58 H70" stroke="#5B4636" stroke-width="2" opacity=".4"/>' +
      '<circle cx="50" cy="38" r="10" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="46" cy="34" r="2.4" fill="#FFF3DF"/>' +
    '</svg>',

  inside:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="30" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<path d="M30 34 H70 V76 H30 Z" fill="#E0A96B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="50" cy="64" r="10" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="46" cy="60" r="2.4" fill="#FFF3DF"/>' +
      '<path d="M26 56 H74 V82 H26 Z" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M26 56 H74" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M32 60 V78 M68 60 V78" stroke="#5B4636" stroke-width="1.8" opacity=".25"/>' +
    '</svg>',

  under:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="30" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<rect x="30" y="24" width="40" height="34" rx="5" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M30 34 H70" stroke="#5B4636" stroke-width="2" opacity=".4"/>' +
      '<circle cx="50" cy="70" r="10" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="46" cy="66" r="2.4" fill="#FFF3DF"/>' +
    '</svg>',

  in_front:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="30" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<rect x="30" y="34" width="40" height="36" rx="5" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M30 44 H70" stroke="#5B4636" stroke-width="2" opacity=".4"/>' +
      '<circle cx="50" cy="74" r="11" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="46" cy="70" r="2.6" fill="#FFF3DF"/>' +
    '</svg>',

  behind:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="30" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<circle cx="64" cy="60" r="17" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="74" cy="54" r="3.6" fill="#FFF3DF"/>' +
      '<rect x="22" y="42" width="42" height="42" rx="5" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M22 52 H64" stroke="#5B4636" stroke-width="2" opacity=".4"/>' +
      '<path d="M30 62 V78 M50 62 V78" stroke="#5B4636" stroke-width="1.8" opacity=".25"/>' +
    '</svg>',

  next_to:
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<ellipse cx="50" cy="87" rx="34" ry="4" fill="#5B4636" opacity=".10"/>' +
      '<rect x="16" y="48" width="34" height="32" rx="5" fill="#EFC182" stroke="#5B4636" stroke-width="3"/>' +
      '<path d="M16 57 H50" stroke="#5B4636" stroke-width="2" opacity=".4"/>' +
      '<circle cx="68" cy="70" r="10" fill="#FF8A6B" stroke="#5B4636" stroke-width="3"/>' +
      '<circle cx="64" cy="66" r="2.4" fill="#FFF3DF"/>' +
    '</svg>'
};

// Downloaded picture cards for concepts that are hard to read as an emoji.
// Source: ARASAAC (https://arasaac.org), author Sergio Palao, Gobierno de
// Aragón, CC BY-NC-SA 4.0. Files are cropped/scaled, not redrawn.
export var FLASHCARDS = {
  share: 'flashcards/share.png',
  move: 'flashcards/move.png',
  fall: 'flashcards/fall.png',
  get_dressed: 'flashcards/get_dressed.png',
  prepare: 'flashcards/prepare.png',
  push: 'flashcards/push.png',
  catch: 'flashcards/catch.png',
  blow: 'flashcards/blow.png',
  take_off: 'flashcards/take_off.png',
  put_on: 'flashcards/put_on.png',
  donkey: 'flashcards/donkey.png',
  skirt: 'flashcards/skirt.png',
  dress: 'flashcards/dress.png',
  belt: 'flashcards/belt.png',
  yogurt: 'flashcards/yogurt.png',
  cashews: 'flashcards/cashews.png',
  snack: 'flashcards/snack.png',
  papers: 'flashcards/papers.png',
  sky: 'flashcards/sky.png'
};

export function packWordList(pack) {
  var out = [];
  ((pack && pack.words) || []).forEach(function (id) {
    if (BY_ID[id] && out.indexOf(id) < 0) out.push(id);
  });
  return out;
}

export function phraseFor(id, lang) {
  var w = BY_ID[id];
  return lang === 'en' ? w.en.phrase : w.fr.phrase;
}

export function artFor(id) {
  if (FLASHCARDS[id]) {
    return '<img src="' + FLASHCARDS[id] + '" alt="" draggable="false" decoding="async">';
  }
  return ART[id] || BY_ID[id].emoji;
}

/* ---------------- combos (adjective + noun) ---------------- */

// Short caption for the subtitle line, derived from the spoken sentence
// ("Find the red ball." -> "red ball", "Trouve le ballon rouge." ->
// "ballon rouge"). The sentences themselves stay untouched in word-data.js.
export function comboCaption(combo, lang) {
  var text = combo[lang] || '';
  if (lang === 'en') return text.replace(/^Find the /, '').replace(/\.$/, '');
  return text.replace(/^Trouve (le |la |l'|les )?/, '').replace(/\.$/, '');
}

export function comboPromptFor(item) {
  var c = COMBO_BY_ID[item.combo];
  return { file: item.lang + '/combo_' + item.combo, text: c[item.lang], level: 1 };
}

// One card is an (adjective, noun) pair, keyed "adj:noun". Colour
// adjectives get a soft coloured disc behind the picture; size adjectives
// scale the picture, so two "ball" cards only differ in what the child
// heard: both words matter.
export function comboArtFor(key) {
  var parts = key.split(':');
  var adj = parts[0], noun = parts[1];
  var cls = '';
  if (adj === 'red' || adj === 'blue' || adj === 'yellow') cls = ' combo-' + adj;
  else if (adj === 'big') cls = ' combo-big';
  else if (adj === 'small') cls = ' combo-small';
  return '<span class="art' + cls + '">' + artFor(noun) + '</span>';
}

/* ---------------- treasure hunt (noun + adjective + position) ---------------- */

// L1 hears the short clue, L2/L3 the long n+1 clue (English 10-13 words
// with because/when, French 4-5 words with passé composé "J'ai caché...").
// Audio files: audio/<lang>/treasure_<id>.mp3 (short) and
// audio/<lang>/treasure_<id>2.mp3 (long).
export function treasurePromptFor(item) {
  var t = TREASURE_BY_ID[item.treasure];
  var level = levelFor(item.lang);
  var long = level > 1;
  return {
    file: item.lang + '/treasure_' + item.treasure + (long ? '2' : ''),
    text: long ? t[item.lang].long : t[item.lang].short,
    level: level
  };
}

// Caption for the subtitle line, derived from the words' own phrases —
// no second copy of the wording. French adjectives agree with the noun's
// gender (read off its article: un/le = masculine, une/la = feminine) and
// size adjectives go before the noun, colours after it.
function phraseCore(phrase) {
  return phrase.replace(/^(a|an|the|un|une|le|la|les|du|des)\s+/i, '').replace(/^l'/i, '');
}
var FR_ADJ = {
  red: { m: 'rouge', f: 'rouge', before: false },
  blue: { m: 'bleu', f: 'bleue', before: false },
  yellow: { m: 'jaune', f: 'jaune', before: false },
  big: { m: 'grand', f: 'grande', before: true },
  small: { m: 'petit', f: 'petite', before: true }
};
export function treasureCaption(t, lang) {
  var noun = BY_ID[t.noun], adj = BY_ID[t.adj];
  if (lang === 'en') return adj.en.phrase + ' ' + phraseCore(noun.en.phrase);
  var fem = /^(une|la)\b/i.test(noun.fr.phrase);
  var core = phraseCore(noun.fr.phrase);
  var form = FR_ADJ[t.adj] || { m: adj.fr.phrase, f: adj.fr.phrase, before: false };
  var word = fem ? form.f : form.m;
  return form.before ? word + ' ' + core : core + ' ' + word;
}

// One card is a little scene: the same treasure next to / on / in / under /
// behind / in front of the same box, keyed "noun:position". The adjective
// (same for every card of one question) is passed in so the treasure gets
// the combo colour disc / size scaling; the cards differ ONLY in position.
export function treasureArtFor(key, adj) {
  var parts = key.split(':');
  var noun = parts[0], pos = parts[1];
  var cls = ' treasure-' + pos;
  if (adj === 'red' || adj === 'blue' || adj === 'yellow') cls += ' combo-' + adj;
  else if (adj === 'big') cls += ' combo-big';
  else if (adj === 'small') cls += ' combo-small';
  return '<span class="art treasure-scene"><span class="scene-box">📦</span>' +
    '<span class="scene-treasure' + cls + '">' + BY_ID[noun].emoji + '</span></span>';
}
