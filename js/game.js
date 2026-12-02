/* Momo Word Basket — game screens, round flow, answering, TPR break. */

import { WORDS, BY_ID, POS, INTRO, RETRY, END, CHECK, CHECK_END, ACTIONS, ART, FLASHCARDS, COMBO_BY_ID, TREASURE_BY_ID, phraseFor, artFor, comboPromptFor, comboCaption, comboArtFor, treasurePromptFor, treasureCaption, treasureArtFor } from './data.js';
import { $, $$, toast, todayKey, shuffle } from './util.js';
import { settings, progress, save, levelFor, promptFor, getRec, seenCount, dueWords, state } from './state.js';
import { say, stopAudio, sfx, prefetchSession } from './audio.js';
import { burstAt, confettiRain, happyMomo } from './effects.js';
import { buildSession, buildCheck, buildComboSession, buildTreasureSession, record, noteConfusion } from './session.js';

var EN_LEVELS = { 1: '单词句', 2: '两句话', 3: '听描述猜' };
var FR_LEVELS = { 1: '简短', 2: '形容句', 3: '听描述猜' };

/* ---------------- rendering ---------------- */

export function showScreen(name) {
  state.screen = name;
  $$('.screen').forEach(function (el) { el.classList.toggle('active', el.id === 'screen-' + name); });
  document.body.dataset.screen = name;
  if (name === 'home') updateHome();
}

export function updateHome() {
  $$('.mode-pill').forEach(function (b) { b.classList.toggle('sel', b.dataset.mode === settings.mode); });
  var levels = $('#home-levels');
  if (levels) {
    levels.textContent = '英语：' + EN_LEVELS[settings.enLevel] + ' · Français：' + FR_LEVELS[settings.frLevel] +
      (settings.pos === 'all' ? '' : ' · 本轮：' + POS[settings.pos].label);
  }
  var en = seenCount('en'), fr = seenCount('fr');
  var stats = $('#home-stats');
  if (!stats) return;
  if (progress.sessions === 0) stats.textContent = '每轮 3–5 分钟 · 先陪她玩一次';
  else {
    var due = dueWords().length;
    var today = progress.days[todayKey()] || 0;
    stats.textContent = '英语 ' + en + '/' + WORDS.length + ' · 法语 ' + fr + '/' + WORDS.length +
      (due ? ' · 待复习 ' + due : '') + (today ? ' · 今天 ' + today + ' 轮' : '');
  }
}

function renderDots() {
  var s = state.session;
  var dots = $('#dots');
  if (!s || !dots) return;
  if (s.kind === 'check') {
    dots.innerHTML = '<span class="check-count">' + s.completed + ' / ' + s.queue.length + '</span>';
    return;
  }
  var html = '';
  for (var i = 0; i < s.queue.length; i++) {
    html += '<i class="dot' + (i < s.completed ? ' done' : '') + (i === s.index ? ' now' : '') + '"></i>';
  }
  dots.innerHTML = html;
}

export function updateCaption(item) {
  var cap = $('#caption');
  if (!cap) return;
  if (state.session && state.session.kind === 'check') {
    cap.innerHTML = '';
    cap.title = promptFor(item).text;
    cap.classList.add('hide');
    return;
  }
  if (item.treasure) {
    var tr = TREASURE_BY_ID[item.treasure];
    var trEnCap = treasureCaption(tr, 'en');
    var trFrCap = treasureCaption(tr, 'fr');
    if (settings.mode === 'both') {
      cap.innerHTML = '<span class="' + (item.lang === 'en' ? 'on' : '') + '">' + trEnCap + '</span><i>·</i><span class="' + (item.lang === 'fr' ? 'on' : '') + '">' + trFrCap + '</span>';
    } else {
      cap.innerHTML = '<span class="on">' + (item.lang === 'en' ? trEnCap : trFrCap) + '</span>';
    }
    cap.title = tr[item.lang].long;
    cap.classList.toggle('hide', !settings.showHint);
    return;
  }
  if (item.combo) {
    var c = COMBO_BY_ID[item.combo];
    var enCap = comboCaption(c, 'en');
    var frCap = comboCaption(c, 'fr');
    if (settings.mode === 'both') {
      cap.innerHTML = '<span class="' + (item.lang === 'en' ? 'on' : '') + '">' + enCap + '</span><i>·</i><span class="' + (item.lang === 'fr' ? 'on' : '') + '">' + frCap + '</span>';
    } else {
      cap.innerHTML = '<span class="on">' + (item.lang === 'en' ? enCap : frCap) + '</span>';
    }
    cap.title = c[item.lang];
    cap.classList.toggle('hide', !settings.showHint);
    return;
  }
  var w = BY_ID[item.id];
  if (settings.mode === 'both') {
    if (w.en.phrase === w.fr.phrase) {
      cap.innerHTML = '<span class="on">' + w.en.phrase + '</span>';
    } else {
      cap.innerHTML = '<span class="' + (item.lang === 'en' ? 'on' : '') + '">' + w.en.phrase + '</span><i>·</i><span class="' + (item.lang === 'fr' ? 'on' : '') + '">' + w.fr.phrase + '</span>';
    }
  } else {
    cap.innerHTML = '<span class="on">' + w[item.lang].phrase + '</span>';
  }
  cap.title = promptFor(item).text;
  cap.classList.toggle('hide', !settings.showHint);
}

export function renderRound(silent) {
  var s = state.session;
  if (!s) return;
  var item = s.queue[s.index];
  if (!item) { endSession(); return; }
  s.current = item;
  s.misses = 0;
  s.penalized = false;
  s.answered = false;
  s.locked = false;
  s.promptPlays = 0;
  s.cardIds = shuffle([item.id].concat(item.foils));

  var game = $('#screen-game');
  game.dataset.lang = item.lang;
  var badge = $('#badge');
  badge.textContent = s.kind === 'check'
    ? (item.lang === 'en' ? 'EN' : 'FR') + ' · 检查'
    : s.kind === 'combo'
      ? (item.lang === 'en' ? 'EN' : 'FR') + ' · 组合'
      : s.kind === 'treasure'
        ? '🏴‍☠️ 寻宝 · ' + (item.lang === 'en' ? 'EN' : 'FR')
        : (item.lang === 'en' ? 'EN' : 'FR') + ' L' + (item.level || levelFor(item.lang));
  badge.className = 'lang-badge ' + item.lang;

  var cards = $('#cards');
  // The layout shrinks the cards when there are 4–5 of them (see styles.css).
  cards.dataset.count = String(s.cardIds.length);
  if (s.kind === 'treasure') {
    cards.innerHTML = s.cardIds.map(function (key, i) {
      return '<button class="card" data-id="' + key + '" style="--d:' + (i * 70) + 'ms" aria-label="图片选项 ' + (i + 1) + '">' +
        treasureArtFor(key, s.current.adj) + '</button>';
    }).join('');
  } else if (s.kind === 'combo') {
    cards.innerHTML = s.cardIds.map(function (key, i) {
      return '<button class="card" data-id="' + key + '" style="--d:' + (i * 70) + 'ms" aria-label="图片选项 ' + (i + 1) + '">' +
        comboArtFor(key) + '</button>';
    }).join('');
  } else {
    cards.innerHTML = s.cardIds.map(function (id, i) {
      var kind = FLASHCARDS[id] ? ' art-img' : (ART[id] ? ' art-svg' : '');
      return '<button class="card" data-id="' + id + '" style="--d:' + (i * 70) + 'ms" aria-label="图片选项 ' + (i + 1) + '">' +
        '<span class="art' + kind + '">' + artFor(id) + '</span></button>';
    }).join('');
  }

  requestAnimationFrame(function () {
    $$('.card', cards).forEach(function (c) { c.classList.add('in'); });
  });

  renderDots();
  updateCaption(item);

  clearTimeout(s.demoTimer);
  if (s.demo && s.index === 0) {
    s.demoTimer = setTimeout(function () {
      if (state.session === s && !s.answered && s.index === 0) {
        var t = cards.querySelector('[data-id="' + s.current.id + '"]');
        if (t) t.classList.add('demo');
      }
    }, 3800);
  }

  if (!silent) {
    clearTimeout(s.replayTimer);
    s.replayTimer = setTimeout(function () {
      if (state.session === s && !s.answered) playPrompt();
    }, 420);
  }
}

function overlayOpen() {
  return ['#pause', '#tpr', '#settings', '#check-intro'].some(function (sel) {
    var el = $(sel);
    return el && el.classList.contains('open');
  });
}

export async function playPrompt() {
  var s = state.session;
  if (!s || !s.current || s.answered || s.locked || overlayOpen()) return;
  var item = s.current;
  var prompt = item.treasure ? treasurePromptFor(item) : item.combo ? comboPromptFor(item) : promptFor(item);
  s.promptPlays++;
  clearTimeout(s.replayTimer);
  await say(prompt.file, prompt.text, item.lang);
  if (state.session !== s || s.answered || s.locked) return;
  // L3 clips are 8-11 seconds now. Auto-playing them twice made one question
  // take over 20 seconds, so L3 plays once and the child can tap replay.
  var maxPlays = prompt.level >= 3 ? 1 : 2;
  if (s.promptPlays < maxPlays) {
    s.replayTimer = setTimeout(function () {
      if (state.session === s && !s.answered && !s.locked) playPrompt();
    }, 4200);
  }
}

/* ---------------- game flow ---------------- */

function closeAllOverlays() {
  ['#pause', '#settings', '#check-intro', '#tpr'].forEach(function (sel) {
    var el = $(sel);
    if (el) el.classList.remove('open');
  });
}

export function startSession(kind, packId) {
  if (state.starting) return;
  state.starting = true;
  stopAudio();
  closeAllOverlays();
  var s = kind === 'check' ? buildCheck(packId) : kind === 'combo' ? buildComboSession() : kind === 'treasure' ? buildTreasureSession() : buildSession(kind);
  if (!s || !s.queue.length) {
    state.starting = false;
    var isReview = kind === 'review';
    toast(isReview ? '现在没有到期的复习词，先玩一轮新词吧' : '这个词类暂时没有可用的词');
    return;
  }
  if (kind === 'play' && s.queue.length < settings.length) {
    toast('这一类只有 ' + s.queue.length + ' 个词，本轮 ' + s.queue.length + ' 次');
  }
  if (kind === 'review' && s.queue.length < settings.length) {
    toast('到期复习 ' + s.queue.length + ' 个词，本轮 ' + s.queue.length + ' 次');
  }
  state.session = s;
  // The whole round is known now: warm its audio in the background while
  // the intro plays, so each question starts instantly instead of waiting
  // for its clip to download.
  prefetchSession(s.queue, kind);
  showScreen('game');
  renderRound(true);
  s.locked = true;
  var firstLang = s.queue[0] ? s.queue[0].lang : (settings.mode === 'both' ? 'en' : settings.mode);
  var intro = kind === 'check'
    ? say(firstLang + '/check', CHECK[firstLang], firstLang)
    : say(firstLang + '/intro', INTRO[firstLang], firstLang);
  // The check intro is ~2.6–3.3s, so a 1.2s fallback used to cut it off and
  // then start the first prompt twice. Give the clip room to finish and make
  // sure only one of the two paths can unlock the board.
  var introDone = false;
  function beginPrompt() {
    if (introDone) return;
    introDone = true;
    clearTimeout(unlockTimer);
    if (state.session === s && !s.answered) {
      s.locked = false;
      playPrompt();
    }
  }
  // Safety net for a stalled media element; playAudio() also has its own cap.
  var unlockTimer = setTimeout(beginPrompt, 6000);
  intro.then(beginPrompt);
  setTimeout(function () { state.starting = false; }, 500);
}

export function choose(id, el) {
  var s = state.session;
  if (!s || !s.current || s.locked || s.answered) return;
  if (id === s.current.id) correct(el);
  else if (s.kind === 'check') checkWrong(el);
  else wrong(el);
}

async function correct(el) {
  var s = state.session;
  if (!s) return;
  s.answered = true;
  s.locked = true;
  s.completed++;
  clearTimeout(s.replayTimer);
  clearTimeout(s.demoTimer);
  stopAudio();
  el.classList.remove('demo');
  el.classList.add('correct');
  $$('.card', $('#cards')).forEach(function (c) { if (c !== el) c.classList.add('dim'); });
  sfx('correct');
  burstAt(el, 12);
  happyMomo();
  if (s.kind === 'treasure') {
    // Treasure progress only: first-try correct answers and per-mission
    // counts. The word SRS is never touched here.
    if (!s.penalized) progress.treasure.correct++;
    progress.treasure.seen[s.current.treasure] = (progress.treasure.seen[s.current.treasure] || 0) + 1;
  } else if (s.kind === 'combo') {
    // Combo progress only: first-try correct answers and per-combo counts.
    // The word SRS is never touched here.
    if (!s.penalized) progress.combo.correct++;
    progress.combo.seen[s.current.combo] = (progress.combo.seen[s.current.combo] || 0) + 1;
  } else {
    record(s, true);
  }
  if (s.kind === 'check') s.results.push({ id: s.current.id, ok: true });
  save();
  renderDots();

  var item = s.current;
  var praiseFile, praiseText;
  if (item.combo || item.treasure) {
    var nw = BY_ID[item.noun];
    praiseFile = item.lang + '/' + item.noun + '_praise';
    praiseText = nw[item.lang].praise;
  } else {
    var w = BY_ID[item.id];
    praiseFile = item.lang + '/' + item.id + '_praise';
    praiseText = w[item.lang].praise;
  }
  await say(praiseFile, praiseText, item.lang);
  if (state.session !== s) return;
  s.locked = false;
  setTimeout(function () { if (state.session === s) next(); }, 650);
}

function wrong(el) {
  var s = state.session;
  if (!s) return;
  s.locked = true;
  clearTimeout(s.replayTimer);
  stopAudio();
  el.classList.add('wrong');
  sfx('wrong');
  s.misses++;
  if (s.kind === 'combo' || s.kind === 'treasure') {
    // No SRS, no confusion log for combos and treasure hunts — just mark
    // the question as no longer first-try so the correct counters stay honest.
    s.penalized = true;
  } else {
    noteConfusion(s.current.id, el.dataset.id);
    if (!s.penalized) {
      record(s, false);
    } else {
      var missedRec = getRec(s.current.id)[s.current.lang];
      missedRec.tries++;
      missedRec.misses++;
    }
  }
  save();

  setTimeout(async function () {
    if (state.session !== s) return;
    el.classList.remove('wrong');
    el.classList.add('dim');
    if (s.misses >= 2) {
      var t = $('#cards').querySelector('[data-id="' + s.current.id + '"]');
      if (t) t.classList.add('hint');
    }
    var item = s.current;
    await say(item.lang + '/retry', RETRY[item.lang], item.lang);
    if (state.session !== s || s.answered) return;
    s.locked = false;
    s.promptPlays = 0;
    playPrompt();
  }, 460);
}

function checkWrong(el) {
  var s = state.session;
  if (!s) return;
  s.answered = true;
  s.locked = true;
  s.completed++;
  clearTimeout(s.replayTimer);
  clearTimeout(s.demoTimer);
  stopAudio();
  el.classList.add('wrong');
  sfx('wrong');
  s.misses++;
  noteConfusion(s.current.id, el.dataset.id);
  record(s, false);
  s.results.push({ id: s.current.id, ok: false });
  save();
  renderDots();

  var item = s.current;
  var target = $('#cards').querySelector('[data-id="' + item.id + '"]');
  if (target) target.classList.add('hint');

  setTimeout(async function () {
    if (state.session !== s) return;
    el.classList.remove('wrong');
    el.classList.add('dim');
    // A check gives one attempt, but it still shows the right answer so the
    // child learns from the miss instead of just seeing a score.
    var p = promptFor({ id: item.id, lang: item.lang, level: item.level || 1 });
    await say(p.file, p.text, item.lang);
    if (state.session !== s) return;
    s.locked = false;
    setTimeout(function () { if (state.session === s) next(); }, 450);
  }, 700);
}

function next() {
  var s = state.session;
  if (!s) return;
  s.index++;
  if (s.index >= s.queue.length) { endSession(); return; }
  if (s.breakAt && s.index === s.breakAt && !s.breakDone) {
    s.breakDone = true;
    openTPR();
    return;
  }
  renderRound();
}

function openTPR() {
  var s = state.session;
  if (!s) return;
  var action = ACTIONS[Math.floor(Math.random() * ACTIONS.length)];
  var lang = (s.queue[s.index] && s.queue[s.index].lang) || 'en';
  $('#tpr-emoji').textContent = action.emoji;
  $('#tpr-lang').textContent = lang === 'en' ? 'English' : 'Français';
  $('#tpr').classList.add('open');
  say(lang + '/' + action.id, action[lang], lang);
}

export function endSession() {
  var s = state.session;
  if (!s) return;
  stopAudio();
  state.last = s;
  state.session = null;

  var isCheck = s.kind === 'check';
  var answered = s.results.length;
  var correctCount = s.results.filter(function (r) { return r.ok; }).length;
  var total = s.queue.length;
  var done = isCheck ? answered : s.completed;
  var aborted = isCheck && done < total;

  $('#end-stars').textContent = isCheck ? correctCount : s.completed;
  $('#end-unit').innerHTML = isCheck
    ? (aborted ? '/ ' + answered + ' 答对（已中断，共 ' + total + ' 词）' : '/ ' + total + ' 答对')
    : '/ ' + total + ' 颗星';

  if (isCheck) {
    $('#end-title').textContent = done === 0 ? '检查中断' : (aborted ? '检查中断' : (correctCount === total ? '全部答对！' : '检查完成'));
  } else if (s.kind === 'combo') {
    $('#end-title').textContent = s.completed === 0 ? '下次见！' : '组合完成！';
  } else if (s.kind === 'treasure') {
    $('#end-title').textContent = s.completed === 0 ? '下次见！' : '寻宝完成！';
  } else if (s.kind === 'review') {
    $('#end-title').textContent = s.completed === 0 ? '下次见！' : (s.completed >= total ? '复习完成！' : '今天先到这里');
  } else {
    $('#end-title').textContent = s.completed === 0 ? '下次见！' : (s.completed >= total ? '全部完成！' : '今天先到这里');
  }

  var report = $('#end-report');
  if (isCheck) {
    var missed = s.results.filter(function (r) { return !r.ok; }).map(function (r) { return r.id; });
    var pct = answered ? Math.round(correctCount / answered * 100) : 0;
    $('#report-score').textContent = '答对 ' + correctCount + ' / ' + (aborted ? answered : total);
    $('#report-pct').textContent = answered ? pct + '%' : '—';
    var byPos = {};
    missed.forEach(function (id) { var p = BY_ID[id].pos; byPos[p] = (byPos[p] || 0) + 1; });
    var meta = Object.keys(byPos).map(function (p) { return POS[p].label + ' ' + byPos[p]; }).join(' · ');
    $('#report-meta').textContent = missed.length
      ? '需要再看一眼：' + meta
      : '';
    var checkLang = s.queue[0] ? s.queue[0].lang : 'fr';
    $('#report-missed').innerHTML = missed.length
      ? missed.map(function (id) {
          var w = BY_ID[id];
          var pic = FLASHCARDS[id] ? '<img src="' + FLASHCARDS[id] + '" alt="">' : w.emoji;
          return '<span class="miss"><b>' + pic + '</b>' + phraseFor(id, checkLang) + '</span>';
        }).join('')
      : '<span class="miss all">全部答对，太棒了！</span>';
    report.hidden = false;
    $('#end-basket').innerHTML = '';
    // A check that was opened and abandoned before the first answer should
    // not erase the last real result with a 0/0 "aborted" entry.
    if (answered > 0) {
      progress.checks[s.packId] = {
        at: Date.now(),
        total: total,
        answered: answered,
        correct: correctCount,
        missed: missed,
        aborted: aborted
      };
      save();
    }
  } else {
    report.hidden = true;
    if (s.kind === 'treasure') {
      var seenTreasureKeys = {};
      var treasureItems = [];
      s.queue.slice(0, s.completed).forEach(function (q) {
        if (!seenTreasureKeys[q.id]) { seenTreasureKeys[q.id] = true; treasureItems.push(q); }
      });
      $('#end-basket').innerHTML = treasureItems.map(function (q) {
        var t = TREASURE_BY_ID[q.treasure];
        return '<span title="' + treasureCaption(t, 'en') + ' / ' + treasureCaption(t, 'fr') + '">' + BY_ID[q.noun].emoji + '</span>';
      }).join('');
    } else if (s.kind === 'combo') {
      var seenKeys = {};
      var comboItems = [];
      s.queue.slice(0, s.completed).forEach(function (q) {
        if (!seenKeys[q.id]) { seenKeys[q.id] = true; comboItems.push(q); }
      });
      $('#end-basket').innerHTML = comboItems.map(function (q) {
        var c = COMBO_BY_ID[q.combo];
        return '<span title="' + comboCaption(c, 'en') + ' / ' + comboCaption(c, 'fr') + '">' + BY_ID[q.noun].emoji + '</span>';
      }).join('');
    } else {
      var basket = [];
      s.queue.slice(0, s.completed).forEach(function (q) {
        if (basket.indexOf(q.id) < 0) basket.push(q.id);
      });
      $('#end-basket').innerHTML = basket.map(function (id) {
        var pic = FLASHCARDS[id] ? '<img src="' + FLASHCARDS[id] + '" alt="">' : BY_ID[id].emoji;
        return '<span title="' + BY_ID[id].en.phrase + ' / ' + BY_ID[id].fr.phrase + '">' + pic + '</span>';
      }).join('');
    }
  }

  var lastLang = s.queue.length ? s.queue[s.queue.length - 1].lang : 'en';
  $('#screen-end').classList.toggle('check', isCheck);
  $('#end-sub').textContent = isCheck
    ? (answered === 0
        ? '这次还没有答题，之前的检查结果会保留'
        : (aborted
            ? '这次先到这里，已经答过的词都记在下面'
            : (correctCount === total ? '每个词都认出来了，太棒了！' : '没答对的词都留在下面，下次陪她再看一遍')))
    : (s.kind === 'treasure'
      ? (lastLang === 'fr' ? "Raconte-moi : qu'est-ce que tu as trouvé, et où c'était ?" : 'Tell me: what did you find, and where was it?')
      : (s.kind === 'review' ? '这次复习的词都收好啦' : 'Momo 把星星都收进小篮子里啦'));
  $('#btn-again-label').textContent = isCheck ? '再检查一次' : (s.kind === 'combo' ? '再来一组' : (s.kind === 'treasure' ? '再寻一次宝' : (s.kind === 'review' ? '再复习一次' : '再玩一次')));
  showScreen('end');

  if (isCheck) {
    if (done === 0) return;
    var lang = s.queue[0].lang;
    if (correctCount === total) {
      sfx('win');
      confettiRain(9);
    } else {
      sfx('correct');
    }
    setTimeout(function () {
      if (state.screen === 'end') say(lang + '/check_end', CHECK_END[lang], lang);
    }, 500);
    return;
  }

  if (s.completed > 0) {
    sfx('win');
    confettiRain(9);
    setTimeout(function () {
      if (state.screen === 'end') say(lastLang + '/end', END[lastLang], lastLang);
    }, 600);
  }
}
