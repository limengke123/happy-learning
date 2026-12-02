/* Momo Word Basket app logic. */

import { $, $$, toast } from './js/util.js';
import { settings, progress, state, save, dueWords, promptFor, resetProgress } from './js/state.js';
import { say, stopAudio, sfx, voiceStatus, prefetchFiles } from './js/audio.js';
import { startSession, endSession, updateHome, showScreen, playPrompt, renderRound, updateCaption, choose } from './js/game.js';
import { openSettings, closeSettings, openCheckIntro, renderSettings, renderCheckBlock, renderBank, setBankFilter, cacheAllAudio, exportProgress, importProgress } from './js/settings.js';
import { ART, PACKS, comboPromptFor, treasurePromptFor } from './js/data.js';

/* ---------------- events ---------------- */

$('#btn-start').addEventListener('click', function () { sfx('tap'); startSession('play'); });
$('#btn-combo').addEventListener('click', function () { sfx('tap'); startSession('combo'); });
$('#btn-treasure').addEventListener('click', function () { sfx('tap'); startSession('treasure'); });
$('#btn-again').addEventListener('click', function () {
  sfx('tap');
  var last = state.last;
  if (last && last.kind === 'check') startSession('check', last.packId);
  else if (last && last.kind === 'combo') startSession('combo');
  else if (last && last.kind === 'treasure') startSession('treasure');
  else startSession(last && last.kind === 'review' ? 'review' : 'play');
});
$('#btn-home').addEventListener('click', function () { stopAudio(); showScreen('home'); });
$('#btn-replay').addEventListener('click', function () { playPrompt(); });
$('#btn-pause').addEventListener('click', function () { stopAudio(); $('#pause').classList.add('open'); });
$('#btn-resume').addEventListener('click', function () {
  $('#pause').classList.remove('open');
  if (state.session && state.session.current && !state.session.answered) playPrompt();
});
$('#btn-pause-end').addEventListener('click', function () {
  $('#pause').classList.remove('open');
  endSession();
});
$('#btn-pause-settings').addEventListener('click', function () { openSettings(); });
$('#btn-tpr').addEventListener('click', function () {
  $('#tpr').classList.remove('open');
  stopAudio();
  renderRound();
});

$('#cards').addEventListener('click', function (e) {
  var card = e.target.closest('.card');
  if (!card) return;
  choose(card.dataset.id, card);
});

$$('.mode-pill').forEach(function (b) {
  b.addEventListener('click', function () {
    settings.mode = b.dataset.mode;
    save();
    updateHome();
    sfx('tap');
  });
});

$('#home-modes').addEventListener('click', function (e) { e.stopPropagation(); });

var pressTimer = 0;
var downAt = 0;
var openedByPress = false;
var gear = $('#btn-settings');

gear.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  downAt = Date.now();
  openedByPress = false;
  gear.classList.add('pressing');
  clearTimeout(pressTimer);
  pressTimer = setTimeout(function () {
    openedByPress = true;
    gear.classList.remove('pressing');
    openSettings();
  }, 800);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
  gear.addEventListener(ev, function () {
    clearTimeout(pressTimer);
    gear.classList.remove('pressing');
  });
});
gear.addEventListener('click', function (e) {
  e.preventDefault();
  if (openedByPress) { openedByPress = false; return; }
  if (Date.now() - downAt < 800) toast('长按 1 秒，进入家长设置');
});
gear.addEventListener('contextmenu', function (e) { e.preventDefault(); });
gear.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSettings(); }
});

/* ---------------- PWA install ---------------- */

var installBtn = $('#btn-install');
var deferredInstall = null;
var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

if (installBtn) {
  if (standalone) installBtn.hidden = true;
  else if (isIOS) installBtn.hidden = false;

  installBtn.addEventListener('click', async function () {
    if (deferredInstall) {
      deferredInstall.prompt();
      try { await deferredInstall.userChoice; } catch (e) {}
      deferredInstall = null;
      installBtn.hidden = true;
      return;
    }
    $('#install-help').classList.add('open');
  });
}

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredInstall = e;
  if (installBtn && !standalone) installBtn.hidden = false;
});

window.addEventListener('appinstalled', function () {
  deferredInstall = null;
  if (installBtn) installBtn.hidden = true;
});

$('#btn-install-close').addEventListener('click', function () {
  $('#install-help').classList.remove('open');
});
$('#install-help').addEventListener('click', function (e) {
  if (e.target === $('#install-help')) $('#install-help').classList.remove('open');
});

$('#btn-offline').addEventListener('click', cacheAllAudio);
$('#btn-export').addEventListener('click', exportProgress);
$('#btn-import').addEventListener('click', function () { $('#import-file').click(); });
$('#import-file').addEventListener('change', function (e) {
  importProgress(e.target.files && e.target.files[0]);
  e.target.value = '';
});

$('#settings-modes').addEventListener('click', function (e) {
  var b = e.target.closest('[data-mode]');
  if (!b) return;
  settings.mode = b.dataset.mode;
  save(); renderSettings(); updateHome(); sfx('tap');
});
$('#settings-length').addEventListener('click', function (e) {
  var b = e.target.closest('[data-len]');
  if (!b) return;
  settings.length = Number(b.dataset.len);
  save(); renderSettings(); sfx('tap');
});
$('#settings-choices').addEventListener('click', function (e) {
  var b = e.target.closest('[data-choices]');
  if (!b) return;
  var n = Number(b.dataset.choices);
  if ([3, 4, 5].indexOf(n) < 0) return;
  settings.choices = n;
  save(); renderSettings(); sfx('tap');
});
$('#settings-en-level').addEventListener('click', function (e) {
  var b = e.target.closest('[data-en-level]');
  if (!b) return;
  settings.enLevel = Number(b.dataset.enLevel);
  save(); renderSettings(); updateHome(); sfx('tap');
});
$('#settings-fr-level').addEventListener('click', function (e) {
  var b = e.target.closest('[data-fr-level]');
  if (!b) return;
  settings.frLevel = Number(b.dataset.frLevel);
  settings.frLevelV3 = true;
  save(); renderSettings(); updateHome(); sfx('tap');
});
$('#settings-speed').addEventListener('click', function (e) {
  var b = e.target.closest('[data-speed]');
  if (!b) return;
  settings.speed = Number(b.dataset.speed);
  save(); renderSettings(); sfx('tap');
});
$('#settings-pos').addEventListener('click', function (e) {
  var b = e.target.closest('[data-pos]');
  if (!b) return;
  settings.pos = b.dataset.pos;
  save(); renderSettings(); updateHome(); sfx('tap');
});
$('#bank-filter').addEventListener('click', function (e) {
  var b = e.target.closest('[data-pos]');
  if (!b) return;
  setBankFilter(b.dataset.pos);
  renderBank(); sfx('tap');
});
$('#check-pack').addEventListener('change', function () {
  settings.pack = $('#check-pack').value;
  save();
  renderCheckBlock();
  sfx('tap');
});
$('#btn-review').addEventListener('click', function () {
  if (dueWords().length === 0) { toast('现在没有到期的复习词'); return; }
  sfx('tap');
  startSession('review');
});
$('#btn-check').addEventListener('click', function () { sfx('tap'); openCheckIntro(); });
$('#btn-check-start').addEventListener('click', function () {
  sfx('tap');
  startSession('check', settings.pack);
});
$('#btn-check-cancel').addEventListener('click', function () {
  $('#check-intro').classList.remove('open');
});
$('#check-intro').addEventListener('click', function (e) {
  if (e.target === $('#check-intro')) $('#check-intro').classList.remove('open');
});
$('#toggle-hint').addEventListener('click', function () {
  settings.showHint = !settings.showHint;
  save(); renderSettings();
  if (state.session && state.session.current) updateCaption(state.session.current);
});
$('#btn-close-settings').addEventListener('click', closeSettings);
$('#settings').addEventListener('click', function (e) {
  if (e.target === $('#settings')) closeSettings();
});
$('#test-en').addEventListener('click', function () {
  var p = promptFor({ id: 'apple', lang: 'en' });
  say(p.file, p.text, 'en');
});
$('#test-fr').addEventListener('click', function () {
  var p = promptFor({ id: 'apple', lang: 'fr' });
  say(p.file, p.text, 'fr');
});

var resetArmed = false;
var resetTimer = 0;
$('#btn-reset').addEventListener('click', function () {
  var btn = $('#btn-reset');
  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = '再点一次，确认清空';
    resetTimer = setTimeout(function () {
      resetArmed = false;
      btn.textContent = '清空学习记录';
    }, 3200);
    return;
  }
  clearTimeout(resetTimer);
  resetArmed = false;
  resetProgress();
  save();
  renderSettings();
  updateHome();
  btn.textContent = '已清空';
  setTimeout(function () { btn.textContent = '清空学习记录'; }, 1600);
  toast('学习记录已清空');
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if ($('#check-intro').classList.contains('open')) { $('#check-intro').classList.remove('open'); return; }
    if ($('#settings').classList.contains('open')) { closeSettings(); return; }
    if ($('#pause').classList.contains('open')) { $('#btn-resume').click(); return; }
    if (state.screen === 'game') { stopAudio(); $('#pause').classList.add('open'); return; }
  }
  if (state.screen !== 'game' || !state.session) return;
  if (e.key >= '1' && e.key <= '5') {
    var card = $('#cards').children[Number(e.key) - 1];
    if (card) card.click();
  } else if (e.key === ' ') {
    e.preventDefault();
    playPrompt();
  }
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden) stopAudio();
});

/* ---------------- boot ---------------- */

updateHome();

// Warm the intro clips while the home screen sits idle, so the first tap
// plays instantly even before anything is cached.
prefetchFiles(['en/intro.mp3', 'fr/intro.mp3', 'en/check.mp3', 'fr/check.mp3']);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
  // A new service worker version installs in the background and takes over
  // immediately (skipWaiting + clients.claim in sw.js), firing
  // controllerchange. Reload once so the page runs the new shell instead of
  // the old cached one — otherwise the first load after an update shows the
  // new page with old code (e.g. a new button that does nothing). Only
  // reload on the home screen, never in the middle of a game.
  var sw = navigator.serviceWorker;
  if (sw && typeof sw.addEventListener === 'function') {
    sw.addEventListener('controllerchange', function () {
      if (state.screen === 'home') location.reload();
    });
  }
}

var demo = new URLSearchParams(location.search).get('demo');
if (demo) {
  if (demo === 'en' || demo === 'fr' || demo === 'both') settings.mode = demo;
  setTimeout(function () { startSession(); }, 220);
}

window.__momo = {
  get session() { return state.session; },
  get progress() { return progress; },
  get settings() { return settings; },
  screen: function () { return state.screen; },
  current: function () {
    var s = state.session;
    if (!s || !s.current) return null;
    var p = s.current.treasure ? treasurePromptFor(s.current) : s.current.combo ? comboPromptFor(s.current) : promptFor(s.current);
    return { id: s.current.id, lang: s.current.lang, cards: s.cardIds.slice(), index: s.index, completed: s.completed, total: s.queue.length, locked: s.locked, answered: s.answered, misses: s.misses, level: p.level, prompt: p.text, audio: p.file };
  },
  audio: function () { return voiceStatus(); },
  choose: function (id) {
    var el = $('#cards').querySelector('[data-id="' + id + '"]');
    if (el) el.click();
  },
  start: function (kind, packId) { startSession(kind, packId); },
  check: function (packId) { startSession('check', packId || settings.pack); },
  end: function () { endSession(); },
  openSettings: openSettings,
  openCheckIntro: openCheckIntro,
  art: ART,
  packs: PACKS
};
