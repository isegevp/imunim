/* רקע חי: שדה חום שמגיב למה שקורה. חם בזמן סט, מתקרר במנוחה, קר בלילה */
const Aura = (() => {
  const still = matchMedia('(prefers-reduced-motion:reduce)'), cur = { h: .4, i: 0, y: .75, f: 0 }, to = { ...cur }; let gl, u = {}, cv, raf = 0, last = 0, t0 = performance.now();
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', FS = `precision mediump float;uniform vec2 r;uniform float t,h,i,y,f;
float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hs(a),hs(a+vec2(1,0)),b.x),mix(hs(a+vec2(0,1)),hs(a+vec2(1,1)),b.x),b.y);}
float fb(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}
void main(){vec2 q=gl_FragCoord.xy/r;vec2 p=vec2(q.x*1.5,q.y*2.6);float s=t*.09;vec2 w=vec2(fb(p+vec2(0.,-s*1.7)),fb(p*1.2+vec2(5.2,s)));float v=fb(p*1.1+w*1.9+vec2(0.,-s*2.2));
float d=length(vec2((q.x-.5)*.95,(q.y-y)*1.35));float m=exp(-d*d*5.2);float g=smoothstep(.28,.82,v)*m*(h+f*.8);
vec3 e=mix(vec3(.52,.20,.07),vec3(1.,.62,.32),smoothstep(.2,.75,g));vec3 c=mix(vec3(.07,.21,.36),vec3(.42,.68,.88),smoothstep(.2,.75,g));
vec3 b=vec3(.036,.055,.074);vec3 o=b+mix(e,c,i)*g*.78+mix(vec3(.05,.022,.008),vec3(.01,.03,.055),i)*m*h;o+=(hs(gl_FragCoord.xy+t)-.5)*.016;gl_FragColor=vec4(o,1.);}`;
  function init() {
    cv = document.createElement('canvas'); cv.id = 'aura'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv); gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return;
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); 'rthiyf'.split('').forEach(k => u[k] = gl.getUniformLocation(P, k));
    size(); addEventListener('resize', size); document.addEventListener('visibilitychange', () => document.hidden ? stop() : run()); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); gl = null; cv.remove(); }); run();
  }
  const size = () => { if (!gl) return; cv.width = Math.max(90, Math.round(innerWidth / 3.2)); cv.height = Math.round(cv.width * innerHeight / innerWidth); gl.viewport(0, 0, cv.width, cv.height); if (still.matches) paint(performance.now()); };
  function paint(now) { const k = still.matches ? 1 : Math.min(1, (now - last) / 900); last = now; for (const a of ['h', 'i', 'y']) cur[a] += (to[a] - cur[a]) * k; cur.f *= .93; gl.uniform2f(u.r, cv.width, cv.height); gl.uniform1f(u.t, still.matches ? 20 : (now - t0) / 1000); for (const a of ['h', 'i', 'y', 'f']) gl.uniform1f(u[a], cur[a]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function loop(now) { raf = requestAnimationFrame(loop); if (now - last < 32) return; paint(now); }
  const run = () => { if (!gl) return; if (still.matches) return paint(performance.now()); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
  // ניצוצות קצרים, רק כשעוקפים או שוברים שיא
  function burst(x, y, k = 26, ice) {
    if (still.matches) return; const c = document.createElement('canvas'), D = Math.min(2, devicePixelRatio || 1); c.className = 'sparks'; c.width = innerWidth * D; c.height = innerHeight * D; document.body.append(c); const g = c.getContext('2d'); g.scale(D, D); g.globalCompositeOperation = 'lighter';
    const P = Array.from({ length: k }, () => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 130 + Math.random() * 330; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + Math.random() * 2.6, l: .6 + Math.random() * .9 }; }); let a = performance.now(), b = a;
    (function f(n) { const d = Math.min(.04, (n - b) / 1000), e = (n - a) / 1000; b = n; g.clearRect(0, 0, innerWidth, innerHeight); let on = 0; P.forEach(p => { const q = 1 - e / p.l; if (q <= 0) return; on = 1; p.vy += 420 * d; p.vx *= .985; p.x += p.vx * d; p.y += p.vy * d; g.strokeStyle = ice ? `rgba(160,205,240,${q})` : `rgba(255,${130 + 90 * q | 0},${60 + 90 * q | 0},${q})`; g.lineWidth = p.r * q + .4; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); }); on ? requestAnimationFrame(f) : c.remove(); })(a);
  }
  return { init, set: o => { Object.assign(to, o); if (still.matches && gl) paint(performance.now()); }, flare: (x = 1) => { cur.f = x; }, burst };
})();
