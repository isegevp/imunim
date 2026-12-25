/* תגובות תנועה: הבזק כשסט נרשם, ורסיסים כשעוקפים או שוברים שיא */
const Aura = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  function flare(k = 1) { // הבזק קצר על השדה הצבעוני
    if (still.matches) return; const f = document.getElementById('field'); if (!f) return;
    const e = document.createElement('i'); e.className = 'flash'; f.append(e); e.animate([{ opacity: Math.min(1, .55 + k * .3) }, { opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = () => e.remove();
  }
  function burst(x, y, k = 26) {
    if (still.matches) return; const c = document.createElement('canvas'), D = Math.min(2, devicePixelRatio || 1); c.className = 'sparks'; c.width = innerWidth * D; c.height = innerHeight * D; document.body.append(c); const g = c.getContext('2d'); g.scale(D, D);
    const K = ['#FF4B33', '#FFFFFF', '#1F3BFF', '#FF4B33'], P = Array.from({ length: k }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 260 + Math.random() * 520; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 5 + Math.random() * 13, h: 5 + Math.random() * 9, c: K[i % 4], l: .55 + Math.random() * .6 }; }); let a = performance.now(), b = a;
    (function f(n) { const d = Math.min(.04, (n - b) / 1000), e = (n - a) / 1000; b = n; g.clearRect(0, 0, innerWidth, innerHeight); let on = 0; P.forEach(p => { const q = 1 - e / p.l; if (q <= 0) return; on = 1; p.vy += 900 * d; p.x += p.vx * d; p.y += p.vy * d; g.fillStyle = p.c; const s = Math.min(1, q * 2.5); g.fillRect(p.x - p.w * s / 2, p.y - p.h * s / 2, p.w * s, p.h * s); }); on ? requestAnimationFrame(f) : c.remove(); })(a);
  }
  return { init() { }, set() { }, flare, burst };
})();
