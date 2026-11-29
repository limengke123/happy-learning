/* Momo Word Basket — parent settings sheet, word bank, offline audio. */

import { WORDS, PACKS, PACK_BY_ID, POS, POS_ORDER, BY_ID, FLASHCARDS, KEY, phraseFor, packWordList } from './data.js';
import { $, $$, todayKey, toast } from './util.js';
import { settings, progress, getRec, seenCount, dueWords, state } from './state.js';
import { stopAudio } from './audio.js';
import { playPrompt } from './game.js';

/* ---------------- settings ---------------- */

function bar(lvl) {
  var html = '';
  for (var i = 0; i < 5; i++) html += '<i class="' + (i < lvl ? 'f' : '') + '"></i>';
  return html;
}

var bankFilter = 'all';

// Entry (app.js) changes the filter through this setter: module bindings
// are read-only from the outside, so it cannot assign bankFilter itself.
export function setBankFilter(pos) { bankFilter = pos; }

function shortDate(at) {
  var d = new Date(at);
  if (isNaN(d.getTime())) return '';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

export function renderBank() {
  $$('#bank-filter button').forEach(function (b) {
    b.classList.toggle('sel', b.dataset.pos === bankFilter);
  });
  var counts = {};
  WORDS.forEach(function (w) { counts[w.pos] = (counts[w.pos] || 0) + 1; });
  $('#bank-summary').textContent = '词库 ' + WORDS.length + ' 词 · ' +
    POS_ORDER.map(function (p) { return POS[p].label + ' ' + (counts[p] || 0); }).join(' · ');

  var groups = POS_ORDER.filter(function (p) { return bankFilter === 'all' || p === bankFilter; });
  var html = '';
  groups.forEach(function (p) {
    var list = WORDS.filter(function (w) { return w.pos === p; });
    if (!list.length) return;
    html += '<div class="pgroup"><div class="pgroup-head"><b>' + POS[p].label + '</b><span>' +
      list.length + ' 词 · ' + POS[p].hint + '</span></div><div class="pgrid">' +
      list.map(function (w) {
        var r = getRec(w.id);
        var tries = (Number(r.en.tries) || 0) + (Number(r.fr.tries) || 0);
        var misses = (Number(r.en.misses) || 0) + (Number(r.fr.misses) || 0);
        return '<div class="pcell" title="' + w.fr.phrase + ' / ' + w.en.phrase +
          ' · 练习 ' + tries + ' 次，错 ' + misses + ' 次">' +
          '<span class="pemoji">' + (FLASHCARDS[w.id] ? '<img src="' + FLASHCARDS[w.id] + '" alt="" loading="lazy">' : w.emoji) + '</span>' +
          '<span class="pname">' + w.fr.phrase + '</span>' +
          '<div class="pbars"><div class="pbar en">' + bar(r.en.lvl) + '</div><div class="pbar fr">' + bar(r.fr.lvl) + '</div></div>' +
          '</div>';
      }).join('') + '</div></div>';
  });
  $('#settings-grid').innerHTML = html;
}

export function renderCheckBlock() {
  var sel = $('#check-pack');
  if (sel) {
    sel.innerHTML = PACKS.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === settings.pack ? ' selected' : '') + '>' +
        p.label + ' · ' + packWordList(p).length + ' 词</option>';
    }).join('');
  }
  var pack = PACK_BY_ID[settings.pack] || PACKS[0];
  if (!pack) return;
  var checkLang = pack.lang === 'en' ? 'en' : 'fr';
  var list = packWordList(pack);
  var last = progress.checks[pack.id];
  var box = $('#check-last');
  if (!last) {
    box.innerHTML = '<span class="muted">还没有检查过。</span>';
  } else {
    var pct = last.answered ? Math.round(last.correct / last.answered * 100) : 0;
    var line = last.aborted
      ? '上次 ' + shortDate(last.at) + ' 中断：答对 ' + last.correct + ' / ' + last.answered
      : '上次 ' + shortDate(last.at) + '：答对 ' + last.correct + ' / ' + last.total + '（' + pct + '%）';
    var missed = (last.missed || []).map(function (id) {
      var w = BY_ID[id];
      if (!w) return '';
      return '<span class="miss"><b>' + w.emoji + '</b>' + phraseFor(id, checkLang) + '</span>';
    }).join('');
    box.innerHTML = '<div class="check-last-line">' + line + '</div>' +
      (missed ? '<div class="check-last-missed">' + missed + '</div>' : '');
  }
  $('#pack-words').innerHTML = list.map(function (id) {
    var w = BY_ID[id];
    return '<span class="miss"><b>' + w.emoji + '</b>' + phraseFor(id, checkLang) + '</span>';
  }).join('');
  var due = dueWords().length;
  $('#due-count').textContent = due ? '有 ' + due + ' 个词到期' : '今天没有到期的词';
  $('#btn-review').disabled = due === 0;
  $('#btn-review').textContent = due
    ? '开始复习 · ' + Math.min(due, settings.length) + ' 词'
    : '暂无到期复习';
  $('#btn-check').textContent = '开始检查 · ' + list.length + ' 词';
}

function miniArt(id) {
  return FLASHCARDS[id] ? '<img src="' + FLASHCARDS[id] + '" alt="">' : BY_ID[id].emoji;
}

function topConfusions(limit) {
  var rows = [];
  Object.keys(progress.confusions || {}).forEach(function (targetId) {
    var target = BY_ID[targetId];
    if (!target) return;
    Object.keys(progress.confusions[targetId]).forEach(function (chosenId) {
      var chosen = BY_ID[chosenId];
      if (!chosen) return;
      rows.push({
        target: targetId,
        chosen: chosenId,
        count: Number(progress.confusions[targetId][chosenId]) || 0
      });
    });
  });
  rows.sort(function (a, b) {
    return b.count - a.count || BY_ID[a.target].fr.phrase.localeCompare(BY_ID[b.target].fr.phrase);
  });
  return rows.slice(0, limit);
}

function renderConfusions() {
  var box = $('#confusion-list');
  if (!box) return;
  var rows = topConfusions(5);
  if (!rows.length) {
    box.innerHTML = '<p class="note" style="margin:0">还没有足够的错题记录；玩几轮后这里会出现最容易混的卡片。</p>';
    return;
  }
  box.innerHTML = rows.map(function (r) {
    var a = BY_ID[r.target];
    var b = BY_ID[r.chosen];
    return '<div class="confusion-row">' +
      '<span class="confusion-pic">' + miniArt(a.id) + '</span>' +
      '<span class="confusion-name">' + a.fr.phrase + '</span>' +
      '<span class="confusion-arrow">→ 点成</span>' +
      '<span class="confusion-pic">' + miniArt(b.id) + '</span>' +
      '<span class="confusion-name">' + b.fr.phrase + '</span>' +
      '<span class="confusion-count">' + r.count + '×</span>' +
      '</div>';
  }).join('');
}

export function renderSettings() {
  $$('#settings-modes button').forEach(function (b) { b.classList.toggle('sel', b.dataset.mode === settings.mode); });
  $$('#settings-length button').forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.len) === settings.length); });
  $$('#settings-choices button').forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.choices) === settings.choices); });
  $$('#settings-en-level button').forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.enLevel) === settings.enLevel); });
  $$('#settings-fr-level button').forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.frLevel) === settings.frLevel); });
  $$('#settings-speed button').forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.speed) === settings.speed); });
  $$('#settings-pos button').forEach(function (b) { b.classList.toggle('sel', b.dataset.pos === settings.pos); });
  $('#en-preview').textContent = 'L' + settings.enLevel + ' 示例：' + BY_ID.apple.en.prompts[settings.enLevel - 1];
  $('#fr-preview').textContent = 'L' + settings.frLevel + ' 示例：' + BY_ID.apple.fr.prompts[settings.frLevel - 1];
  $('#toggle-hint').classList.toggle('on', settings.showHint);
  $('#toggle-hint').setAttribute('aria-checked', settings.showHint ? 'true' : 'false');
  $('#settings-summary').textContent = '已学 英语 ' + seenCount('en') + '/' + WORDS.length + ' · 法语 ' + seenCount('fr') + '/' + WORDS.length;
  var today = progress.days[todayKey()] || 0;
  var todayNote = $('#today-note');
  if (todayNote) {
    todayNote.textContent = today === 0
      ? '今天还没玩。'
      : '今天已玩 ' + today + ' 轮' + (today >= 2 ? '；建议最多 1–2 轮，休息一下再玩。' : '。');
  }
  renderCheckBlock();
  renderBank();
  renderConfusions();
}

export function openSettings() {
  stopAudio();
  renderSettings();
  var sheet = $('.settings-sheet');
  if (sheet) sheet.scrollTop = 0;
  $('#settings').classList.add('open');
  refreshOfflineButton();
}

export function closeSettings() {
  $('#settings').classList.remove('open');
  if (state.session && state.session.current && !state.session.answered) playPrompt();
}

export function openCheckIntro() {
  var pack = PACK_BY_ID[settings.pack] || PACKS[0];
  if (!pack) { toast('还没有可用的检查词单'); return; }
  var list = packWordList(pack);
  var lang = pack.lang === 'en' ? '英语' : '法语';
  var minutes = Math.max(3, Math.ceil(list.length * 8 / 60));
  $('#check-intro-text').textContent = pack.label + '：' + list.length + ' 个词，约 ' +
    minutes + ' 分钟。用' + lang + '提示，每个词只出一次。';
  $('#btn-check-start-label').textContent = '开始检查 · ' + list.length + ' 词';
  $('#check-intro').classList.add('open');
}

function getAudioCacheName() {
  return new Promise(function (resolve) {
    if (!('serviceWorker' in navigator) || !window.MessageChannel) { resolve(null); return; }
    var settled = false;
    var timer = setTimeout(function () { finish(null); }, 2500);
    function finish(name) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(name);
    }
    navigator.serviceWorker.ready.then(function (reg) {
      var worker = reg.active || navigator.serviceWorker.controller;
      if (!worker) { finish(null); return; }
      var channel = new MessageChannel();
      channel.port1.onmessage = function (event) {
        var data = event.data || {};
        finish(data.audioCache || null);
      };
      worker.postMessage({ type: 'GET_CACHES' }, [channel.port2]);
    }).catch(function () { finish(null); });
  });
}

function fetchWithTimeout(url, ms) {
  if (!window.AbortSignal || typeof AbortSignal.timeout !== 'function') return fetch(url);
  return fetch(url, { signal: AbortSignal.timeout(ms) });
}

export async function refreshOfflineButton() {
  var btn = $('#btn-offline');
  var status = $('#offline-status');
  if (!btn || !('caches' in window)) return;
  var cacheName = await getAudioCacheName();
  if (!cacheName) return;
  var list;
  try {
    list = await fetchWithTimeout('audio/manifest.json?v=4', 15000).then(function (r) { return r.json(); });
  } catch (e) { return; }
  if (!Array.isArray(list) || !list.length) return;
  var cache = await caches.open(cacheName);
  var done = 0;
  for (var i = 0; i < list.length; i++) {
    var hit = await cache.match(new URL(list[i], location.href).href);
    if (hit && hit.status === 200) done++;
  }
  if (done >= list.length) {
    btn.textContent = '离线音频已缓存 ✓';
    status.textContent = '已缓存 ' + done + ' / ' + list.length + ' 段，断网也能玩。';
  } else {
    btn.textContent = '下载离线音频（约 35 MB）';
    if (done > 0) status.textContent = '已缓存 ' + done + ' / ' + list.length + ' 段，可继续下载剩余部分。';
  }
}

export async function cacheAllAudio() {
  var btn = $('#btn-offline');
  var status = $('#offline-status');
  if (!('caches' in window)) {
    toast('这个浏览器不支持离线缓存');
    return;
  }
  if (btn.disabled) return;
  btn.disabled = true;
  btn.textContent = '正在缓存…';

  // The service worker owns cache names; asking it avoids the old bug where
  // index.html and sw.js each had a hard-coded copy that could drift apart.
  var cacheName = await getAudioCacheName();
  if (!cacheName) {
    status.textContent = '离线缓存需要 HTTPS 或 localhost，并等应用加载完成；刷新后再试。';
    btn.disabled = false;
    btn.textContent = '下载离线音频（约 35 MB）';
    return;
  }

  try {
    // Version the manifest URL so a returning client does not read the old
    // 727-entry list from the service-worker cache after new clips ship.
    var list = await fetchWithTimeout('audio/manifest.json?v=4', 15000).then(function (r) { return r.json(); });
    if (!Array.isArray(list)) throw new Error('bad audio manifest');
    var cache = await caches.open(cacheName);
    var done = 0;
    var failed = 0;
    var cursor = 0;
    status.textContent = '0 / ' + list.length;

    async function worker() {
      while (cursor < list.length) {
        var path = list[cursor++];
        var url = new URL(path, location.href).href;
        try {
          var hit = await cache.match(url);
          if (hit && hit.status !== 200) {
            await cache.delete(url);
            hit = null;
          }
          if (!hit) {
            var res = await fetchWithTimeout(url, 20000);
            if (res.status !== 200) throw new Error('HTTP ' + res.status);
            await cache.put(url, res);
          }
          done++;
        } catch (e) {
          failed++;
        }
        if ((done + failed) % 25 === 0 || done + failed === list.length) {
          status.textContent = '已缓存 ' + done + ' / ' + list.length;
        }
      }
    }

    await Promise.all([worker(), worker(), worker(), worker(), worker()]);
    if (failed === 0) {
      status.textContent = '离线音频已就绪（' + done + ' 段）';
      btn.textContent = '离线音频已缓存 ✓';
    } else {
      status.textContent = '已缓存 ' + done + ' 段，' + failed + ' 段失败；可再点一次重试。';
      btn.disabled = false;
      btn.textContent = '重试下载离线音频';
    }
  } catch (e) {
    status.textContent = '下载失败，请检查网络后重试。';
    btn.disabled = false;
    btn.textContent = '下载离线音频（约 35 MB）';
  }
}

export function exportProgress() {
  var payload = {
    app: 'momo-word-basket',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: settings,
    progress: progress
  };
  var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'momo-progress-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  toast('已导出进度文件');
}

export function importProgress(file) {
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () {
    var data;
    try { data = JSON.parse(String(reader.result)); }
    catch (e) { toast('导入失败：文件不是 JSON'); return; }
    var imported = data && data.progress && typeof data.progress === 'object'
      ? data.progress
      : (data && typeof data.words === 'object' ? data : null);
    if (!imported || !imported.words) {
      toast('导入失败：找不到学习进度');
      return;
    }
    if (!window.confirm('导入会覆盖这台设备上的学习记录，确定继续吗？')) return;
    var next = {
      settings: data.settings && typeof data.settings === 'object' ? data.settings : settings,
      progress: imported
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      location.reload();
    } catch (e) {
      toast('导入失败：浏览器存储空间不足');
    }
  };
  reader.readAsText(file);
}
