/* Momo Word Basket — audio playback, TTS fallback, sound effects. */

import { settings, state, promptFor } from './state.js';
import { treasurePromptFor } from './data.js';
import { $ } from './util.js';

/* ---------------- audio ---------------- */

var voice = new Audio();
voice.preload = 'auto';
var voiceResolve = null;
var audioTimer = 0;
var sayToken = 0;

export function playAudio(src) {
  clearTimeout(audioTimer);
  return new Promise(function (resolve) {
    if (!src) { resolve(false); return; }
    var prev = voiceResolve;
    voiceResolve = null;
    if (prev) prev(false);
    try { voice.pause(); } catch (e) {}

    var settled = false;
    function finish(ok) {
      if (settled) return;
      settled = true;
      clearTimeout(audioTimer);
      if (voiceResolve === resolve) voiceResolve = null;
      resolve(ok);
    }

    voice.onended = function () { finish(true); };
    voice.onerror = function () { finish(false); };
    voice.onloadedmetadata = function () {
      if (settled) return;
      var dur = voice.duration;
      var ms = (isFinite(dur) && dur > 0) ? Math.max(3000, Math.min(16000, dur * 1000 + 2000)) : 5000;
      clearTimeout(audioTimer);
      audioTimer = setTimeout(function () { try { voice.pause(); } catch (e) {} finish(true); }, ms);
    };
    voiceResolve = resolve;
    voice.src = src;
    voice.preservesPitch = true;
    voice.playbackRate = settings.speed;

    var p;
    try { p = voice.play(); } catch (e) { finish(false); return; }
    if (p && p.catch) p.catch(function () { finish(false); });

    // Safety net: never let a stalled media element freeze the game.
    audioTimer = setTimeout(function () { try { voice.pause(); } catch (e) {} finish(true); }, 16000);
  });
}

export function tts(text, lang) {
  return new Promise(function (resolve) {
    if (!text || !('speechSynthesis' in window)) { resolve(); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'fr' ? 'fr-FR' : 'en-US';
      u.rate = Math.min(1.4, 0.82 * settings.speed);
      u.pitch = 1.05;
      var voices = window.speechSynthesis.getVoices() || [];
      var want = u.lang.toLowerCase();
      var v = voices.filter(function (x) {
        return (x.lang || '').toLowerCase().replace('_', '-').indexOf(want) === 0;
      })[0];
      if (v) u.voice = v;
      var done = false;
      var finish = function () { if (!done) { done = true; resolve(); } };
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
      setTimeout(finish, 12000);
    } catch (e) { resolve(); }
  });
}

export async function say(file, text, lang) {
  var my = ++sayToken;
  setBubble(true);
  var ok = await playAudio(file ? 'audio/' + file + '.mp3' : null);
  if (my !== sayToken) return false;
  if (!ok) {
    await tts(text, lang);
    if (my !== sayToken) return false;
  }
  setBubble(false);
  return true;
}

export function stopAudio() {
  sayToken++;
  clearTimeout(audioTimer);
  if (voiceResolve) { var r = voiceResolve; voiceResolve = null; r(false); }
  try { voice.pause(); } catch (e) {}
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  setBubble(false);
  if (state.session) clearTimeout(state.session.replayTimer);
}

var bubble = $('#bubble');
function setBubble(on) { if (bubble) bubble.classList.toggle('on', !!on); }

/* ---------------- prefetch ---------------- */

// Warm the service-worker audio cache in the background so the next
// question plays instantly instead of waiting for its download. The
// service worker caches every 200 response it serves, so a plain fetch()
// here is enough to fill the cache; the <audio> element then reads from
// cache. Fire-and-forget: a failed prefetch changes nothing, the normal
// play path still downloads (and caches) on demand.
var prefetched = {};
var prefetchQueue = [];
var prefetchRunning = 0;
var PREFETCH_CONCURRENCY = 2;

export function prefetchFiles(files) {
  try {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.saveData) return;
  } catch (e) {}
  files.forEach(function (f) {
    var url = f.indexOf('audio/') === 0 ? f : 'audio/' + f;
    if (prefetched[url]) return;
    prefetched[url] = true;
    prefetchQueue.push(url);
  });
  pumpPrefetch();
}

function pumpPrefetch() {
  while (prefetchRunning < PREFETCH_CONCURRENCY && prefetchQueue.length) {
    var url = prefetchQueue.shift();
    prefetchRunning++;
    fetch(url).then(prefetchDone, prefetchDone);
  }
}

function prefetchDone() {
  prefetchRunning--;
  pumpPrefetch();
}

// Prefetch everything one round will play, in play order: each question's
// prompt clip, its praise clip, plus the shared retry/end clips for the
// languages in the round.
export function prefetchSession(queue, kind) {
  if (!queue || !queue.length) return;
  var files = [];
  var langs = {};
  queue.forEach(function (item) {
    if (item.treasure) {
      files.push(treasurePromptFor(item).file + '.mp3');
      files.push(item.lang + '/' + item.noun + '_praise.mp3');
    } else if (item.combo) {
      files.push(item.lang + '/combo_' + item.combo + '.mp3');
      files.push(item.lang + '/' + item.noun + '_praise.mp3');
    } else {
      files.push(promptFor(item).file + '.mp3');
      files.push(item.lang + '/' + item.id + '_praise.mp3');
    }
    langs[item.lang] = true;
  });
  Object.keys(langs).forEach(function (lang) {
    files.push(lang + '/retry.mp3');
    files.push(lang + (kind === 'check' ? '/check_end.mp3' : '/end.mp3'));
  });
  prefetchFiles(files);
}

/* ---------------- sound effects ---------------- */

var actx = null;

export function sfx(kind) {
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = actx || new AC();
    if (actx.state === 'suspended') actx.resume();
    var t0 = actx.currentTime + 0.01;
    var notes;
    if (kind === 'correct') notes = [[784, 0], [988, 0.09], [1319, 0.18]];
    else if (kind === 'wrong') notes = [[300, 0], [240, 0.12]];
    else if (kind === 'win') notes = [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]];
    else notes = [[660, 0]];
    notes.forEach(function (n) {
      var f = n[0], dt = n[1];
      var o = actx.createOscillator();
      var g = actx.createGain();
      o.type = kind === 'wrong' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f, t0 + dt);
      if (kind === 'wrong') o.frequency.exponentialRampToValueAtTime(f * 0.82, t0 + dt + 0.16);
      g.gain.setValueAtTime(0.0001, t0 + dt);
      g.gain.exponentialRampToValueAtTime(kind === 'wrong' ? 0.045 : 0.085, t0 + dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.34);
      o.connect(g).connect(actx.destination);
      o.start(t0 + dt);
      o.stop(t0 + dt + 0.4);
    });
  } catch (e) {}
}

// Debug/status readout for window.__momo (voice element stays private).
export function voiceStatus() { return { paused: voice.paused, t: voice.currentTime, dur: voice.duration, err: voice.error ? voice.error.code : 0, src: voice.currentSrc, rate: voice.playbackRate }; }
