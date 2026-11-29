/* Momo Word Basket — confetti / bubble visual effects. */

import { COLORS } from './data.js';
import { $ } from './util.js';

export function burst(x, y, n, dist) {
  for (var i = 0; i < n; i++) {
    var p = document.createElement('i');
    p.className = 'confetti-bit';
    var angle = Math.random() * Math.PI * 2;
    var d = dist * (0.35 + Math.random() * 0.85);
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    p.style.width = (5 + Math.random() * 7) + 'px';
    p.style.height = (7 + Math.random() * 8) + 'px';
    p.style.background = COLORS[i % COLORS.length];
    document.body.appendChild(p);
    var dx = Math.cos(angle) * d;
    var dy = Math.sin(angle) * d + 50;
    p.animate([
      { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + (Math.random() * 720 - 360) + 'deg)', opacity: 0 }
    ], { duration: 800 + Math.random() * 500, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = function () { this.effect.target.remove(); };
  }
}

export function burstAt(el, n) {
  var r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, n, Math.max(90, r.width * 0.9));
}

export function confettiRain(n) {
  for (var i = 0; i < n; i++) {
    (function (i) {
      setTimeout(function () {
        burst(window.innerWidth * (0.15 + Math.random() * 0.7), window.innerHeight * (0.2 + Math.random() * 0.3), 6, 150);
      }, i * 90);
    })(i);
  }
}

export function happyMomo() {
  var m = $('#momo-game');
  if (!m) return;
  m.classList.remove('happy');
  void m.offsetWidth;
  m.classList.add('happy');
  setTimeout(function () { m.classList.remove('happy'); }, 720);
}
