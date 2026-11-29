/* Momo Word Basket — small shared helpers (DOM, shuffle, toast). */

export var $ = function (s, r) { return (r || document).querySelector(s); };
export var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

export function shuffle(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

export function blank() { return { lvl: 0, due: 0, seen: false, tries: 0, misses: 0 }; }

export function todayKey() {
  var d = new Date();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

var toastTimer = 0;
export function toast(msg) {
  var t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('on'); }, 1900);
}
