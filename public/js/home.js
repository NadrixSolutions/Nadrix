(() => {
  'use strict';
  const { motionOK, NS, mk, clamp, onEnter, watchVisible, onScrollFrame } = window.NX;

  /* ---------- Hero: a machined slewing ring turns on the stage; the light follows the pointer ---------- */
  // Drawn per pixel in WebGL so the metal answers the light: turned faces carry the radial streak of
  // a lathe finish, edges glint, and every screw and grease nipple throws its own shadow.
  const BEARING_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uC; uniform float uR; uniform float uRot; uniform vec3 uL; uniform float uA;
#define TAU 6.28318531
#define PI 3.14159265
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 cell(vec2 p, float rc, float n, float a0){
  float a = atan(p.y, p.x) - a0;
  float ai = floor(a / (TAU / n) + .5) * TAU / n + a0;
  return p - rc * vec2(cos(ai), sin(ai));
}
float sdTrap(vec2 p, float r1, float r2, float he){
  vec2 k1 = vec2(r2, he), k2 = vec2(r2 - r1, 2. * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, p.y < 0. ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot(k2, k2), 0., 1.);
  float s = (cb.x < 0. && ca.y < 0.) ? -1. : 1.;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
float sdHex(vec2 p, float r){
  vec3 k = vec3(-.866025404, .5, .577350269);
  p = abs(p); p -= 2. * min(dot(k.xy, p), 0.) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float sdGear(vec2 p){
  float k = floor(atan(p.y, p.x) / (TAU / 96.) + .5);
  vec2 q = rot(p, -k * TAU / 96.);
  float pitch = TAU * .976 / 96.;
  return smin(length(p) - .954, sdTrap(vec2(q.y, q.x - .976), pitch * .3, pitch * .165, .024), .006);
}
float sdOut(vec2 p){ float r = length(p); return r < .93 ? r - .954 : sdGear(p); }
vec3 metal(vec3 n, vec3 tint, vec2 T, float aniso, float grain, float spk, float ao, float sh){
  vec3 H = normalize(uL + vec3(0., 0., 1.));
  float ndl = max(dot(n, uL), 0.);
  vec3 R = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.);
  float env = .12 + .36 * smoothstep(-.1, .6, R.z) + .8 * pow(max(dot(R, uL), 0.), 5.);
  float th = dot(T, H.xy);
  float kk = sqrt(max(1. - th * th, 0.));
  float broad = pow(kk, 18.);
  float an = (pow(kk, 150.) * .62 + broad * .12) * aniso * grain;
  float sp = pow(max(dot(n, H), 0.), 140.) * 1.6;
  vec3 c = tint * (.1 + .3 * ndl * sh + .72 * env * mix(.62, 1., sh)) * mix(1., .64 + .52 * broad, aniso);
  c += vec3(1., .985, .96) * (an + sp) * spk * sh;
  return c * ao;
}
void main(){
  vec2 P = (gl_FragCoord.xy - uC) / uR;
  float px = 1.2 / uR;
  float r = length(P);
  vec2 Lxy = normalize(uL.xy + 1e-5);
  float cotE = length(uL.xy) / uL.z;
  vec2 p = rot(P, -uRot);
  vec2 Ll = rot(Lxy, -uRot);
  vec2 rd = r > 1e-5 ? P / r : vec2(1., 0.);
  vec2 T = vec2(-rd.y, rd.x);
  float fA = min(1150., uR * .42), fB = min(210., uR * .2);
  float g2 = n1(r * fB + 5.);
  float grain = .7 + .4 * (.6 * n1(r * fA) + .4 * g2);
  vec3 steel = vec3(.9, .925, .95) * (.98 + .04 * g2);

  float dOut = sdOut(p);
  float cov = 1. - smoothstep(-px, px, dOut);
  vec4 bg = vec4(0.);
  if (dOut > -px) {
    float soft = 1. - smoothstep(-.11, .11, length(P + Lxy * .075) - .975);
    float dc = sdOut(rot(P + Lxy * .012, -uRot));
    float cont = 1. - smoothstep(-.004, .02, dc);
    float a = 1. - (1. - soft * .36) * (1. - cont * .44);
    bg = vec4(vec3(.05, .08, .1) * a, a);
  }
  if (cov <= 0.) { gl_FragColor = bg * uA; return; }

  vec3 col;
  vec3 n = vec3(0., 0., 1.);
  float ao = 1., sh = 1., aniso = 1.;
  if (r > .765) {
    // outer ring and gear teeth
    float dIn = -dOut;
    if (dIn < .0075) {
      vec2 e = vec2(.0007, 0.);
      vec2 g = normalize(vec2(sdGear(p + e.xy) - sdGear(p - e.xy), sdGear(p + e.yx) - sdGear(p - e.yx)) + 1e-6);
      g = rot(g, uRot);
      float t = 1. - dIn / .0075; float th = t * t * 1.3;
      n = vec3(g * sin(th), cos(th)); aniso = 1. - t;
    }
    float dg = r - .940;
    if (abs(dg) < .0026) { n = normalize(vec3(-rd * sign(dg) * .85, 1.)); aniso = .35; ao = .82; }
    if (r < .7695) { n = normalize(vec3(-rd * .95, 1.)); aniso = .2; }
    vec2 q = cell(p, .862, 24., 0.);
    float dh = length(q);
    if (dh < .0158) {
      vec2 qs = rot(q, uRot) / max(dh, 1e-5);
      float lit = max(dot(-qs, Lxy), 0.);
      float w = smoothstep(.0158, .0108, dh);
      col = mix(vec3(.34, .36, .38) * lit + vec3(.1, .11, .12), vec3(.07, .078, .086), w);
    } else {
      if (dh < .0205) { vec2 qs = rot(q, uRot) / dh; n = normalize(vec3(-qs, 1.)); aniso = .15; }
      ao *= mix(.8, 1., smoothstep(.0158, .023, dh));
      col = metal(n, steel, T, aniso, grain, 1., ao, sh);
    }
  } else if (r > .752) {
    // nitrile seal between the rings, sitting low
    float t = (r - .752) / .013;
    n = normalize(vec3(-rd * cos(t * PI) * .75, 1.));
    float rr = length(P + Lxy * .012 * cotE);
    sh = smoothstep(.751, .7535, rr) * smoothstep(.766, .7635, rr);
    ao = .4 + .6 * sin(t * PI);
    vec3 H = normalize(uL + vec3(0., 0., 1.));
    col = vec3(.04, .043, .047) * (.7 + 1.1 * max(dot(n, uL), 0.) * sh) + vec3(.3) * pow(max(dot(n, H), 0.), 16.) * sh * .45;
    col *= ao;
  } else if (r > .560) {
    // inner ring: cap screws and four grease nipples
    if (r > .7475) { n = normalize(vec3(rd * .95, 1.)); aniso = .2; }
    if (r < .5645) { n = normalize(vec3(-rd * .95, 1.)); aniso = .2; }
    vec2 q = cell(p, .652, 24., TAU / 48.);
    float ds = length(q);
    vec2 qn = cell(p, .712, 4., PI / 4. + TAU / 96.);
    float dn = length(qn);
    vec2 Lq = Ll * cotE;
    sh = smoothstep(.0195, .0235, length(q + Lq * .012));
    sh *= smoothstep(.021, .025, length(qn + Lq * .018)) * smoothstep(.0105, .0135, length(qn + Lq * .036));
    ao = mix(.5, 1., smoothstep(.0212, .031, ds)) * mix(.5, 1., smoothstep(.022, .036, dn));
    if (ds < .0215) {
      vec2 qs = rot(q, uRot);
      float d = ds / .0215;
      float th = asin(clamp(d, 0., 1.)) * .82;
      vec3 sn = vec3(qs / max(ds, 1e-5) * sin(th), cos(th));
      col = metal(sn, vec3(.74, .76, .79), vec2(0.), 0., 1., 1.2, mix(.6, 1., smoothstep(1., .7, d)), 1.);
      float hx = sdHex(q, .0066);
      if (hx < .0014) {
        float rim = smoothstep(.0014, -.0004, hx);
        vec2 e = vec2(.0004, 0.);
        vec2 g = rot(normalize(vec2(sdHex(q + e.xy, .0066) - sdHex(q - e.xy, .0066), sdHex(q + e.yx, .0066) - sdHex(q - e.yx, .0066)) + 1e-6), uRot);
        float edge = max(dot(-g, Lxy), 0.);
        col = mix(col, vec3(.05, .055, .06) + vec3(.22) * edge * smoothstep(-.0016, .0, hx), rim);
      }
    } else if (dn < .026) {
      vec2 qs = rot(qn, uRot);
      vec3 brass = vec3(.95, .72, .38);
      if (dn < .0118) {
        vec2 b = qs / .0118; float z = sqrt(max(1. - dot(b, b), 0.));
        col = metal(vec3(b * .97, z), brass * 1.05, vec2(0.), 0., 1., 1.5, mix(.55, 1., smoothstep(.0, .35, z)), 1.);
      } else {
        float hx = sdHex(qn, .0205);
        if (hx < 0.) {
          vec3 hn = vec3(0., 0., 1.);
          if (hx > -.0032) {
            vec2 e = vec2(.0004, 0.);
            vec2 g = rot(normalize(vec2(sdHex(qn + e.xy, .0205) - sdHex(qn - e.xy, .0205), sdHex(qn + e.yx, .0205) - sdHex(qn - e.yx, .0205)) + 1e-6), uRot);
            hn = normalize(vec3(g * .9, 1.));
          }
          float neck = mix(.45, 1., smoothstep(.0118, .0155, dn));
          col = metal(hn, brass, vec2(0.), 0., 1., 1.25, neck, 1.);
        } else {
          col = metal(n, steel, T, aniso, grain, 1., ao, sh);
        }
      }
    } else {
      col = metal(n, steel, T, aniso, grain, 1., ao, sh);
    }
  } else if (r > .2) {
    // cover plate, set down inside the inner ring
    sh = 1. - smoothstep(.553, .561, length(P + Lxy * .026 * cotE));
    sh *= smoothstep(.194, .204, length(P + Lxy * .03 * cotE));
    ao = mix(.45, 1., smoothstep(.0, .04, .56 - r)) * mix(.6, 1., smoothstep(.2, .235, r));
    vec2 q = cell(p, .482, 8., TAU / 16.);
    float dq = length(q);
    if (dq < .0128) {
      vec2 qs = rot(q, uRot);
      col = metal(vec3(0., 0., 1.), vec3(.66, .68, .71), vec2(-qs.y, qs.x) / max(dq, 1e-5), .8, .9, .9, ao, sh);
      float hx = sdHex(q, .0056);
      if (hx < .001) col = mix(col, vec3(.05, .055, .06), smoothstep(.001, -.0004, hx));
    } else {
      if (dq < .0172) { vec2 qs = rot(q, uRot) / dq; n = normalize(vec3(-qs, 1.)); aniso = .15; }
      col = metal(n, steel * .97, T, aniso, grain * 1.08, 1., ao, sh);
    }
  } else {
    // centre boss
    if (r > .191) { float t = (r - .191) / .009; float th = t * t * 1.3; n = vec3(rd * sin(th), cos(th)); aniso = 1. - t; }
    if (abs(r - .128) < .0026) { n = normalize(vec3(rd * .9, 1.)); aniso = .25; }
    if (r < .054) {
      float lit = max(dot(-rd, Lxy), 0.);
      float w = smoothstep(.054, .04, r);
      col = mix(vec3(.34, .36, .38) * lit + vec3(.1, .11, .12), vec3(.07, .078, .086), w);
    } else {
      if (r < .067) { n = normalize(vec3(-rd, 1.)); aniso = .15; }
      col = metal(n, steel, T, aniso, grain, 1., ao, sh);
    }
  }
  col = 1. - exp(-col * 1.45);
  gl_FragColor = mix(bg, vec4(col, 1.), cov) * uA;
}`;
  const makeBearing = canvas => {
    let gl = null;
    try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return null;
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : (console.warn(gl.getShaderInfoLog(s)), null); };
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }');
    const fs = shader(gl.FRAGMENT_SHADER, BEARING_FS);
    if (!vs || !fs) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uC', 'uR', 'uRot', 'uL', 'uA'].forEach(k => { U[k] = gl.getUniformLocation(pr, k); });
    gl.clearColor(0, 0, 0, 0);
    return {
      draw(o) {
        gl.viewport(0, 0, o.w, o.h);
        gl.uniform2f(U.uC, o.cx, o.cy); gl.uniform1f(U.uR, o.r); gl.uniform1f(U.uRot, o.rot); gl.uniform1f(U.uA, o.a);
        const ce = Math.cos(o.el);
        gl.uniform3f(U.uL, Math.cos(o.az) * ce, Math.sin(o.az) * ce, Math.sin(o.el));
        gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  };
  window.NX.bearing = makeBearing;

  (() => {
    const hero = document.getElementById('hero');
    if (!hero) return;
    const stage = hero.querySelector('.hero__stage'), canvas = hero.querySelector('.hero__part');
    const btn = hero.querySelector('.hero__toggle'), poster = hero.querySelector('.hero__poster');
    const copy = [...hero.querySelectorAll('.hero__title span, .hero__lead, .hero__actions .btn')];
    const titleEl = hero.querySelector('.hero__title'), footEl = hero.querySelector('.hero__foot');
    const fallback = () => { hero.classList.add('no-gl'); canvas.hidden = true; poster.src = '/assets/img/hero-bearing.webp'; poster.hidden = false; };
    const part = makeBearing(canvas);
    if (!part) { fallback(); return; }
    let lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fallback(); });

    const wide = window.matchMedia('(min-width: 1024px)'), mid = window.matchMedia('(min-width: 768px)');
    let W = 1, H = 1, dpr = 1, geo = { x: .66, y: .5, r: 400 };
    let running = motionOK, visible = true, raf = 0, last = 0, t0 = 0;
    let rot = 0, az = .85, azT = .85, el = .68, elT = .68, pointer = false, sk = 0;
    const size = () => {
      const b = stage.getBoundingClientRect();
      W = Math.max(1, b.width); H = Math.max(1, b.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (W * H * dpr * dpr > 3.2e6) dpr = Math.sqrt(3.2e6 / (W * H));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      // the stage runs edge to edge; the ring sits within the content width, below the floating nav
      const hx = Math.max(wide.matches ? 56 : 24, (W - 1360) / 2), cw = W - 2 * hx;
      if (wide.matches) {
        // keep the ring clear of the copy: measure where the headline, lead and buttons end
        const T = 64, a = H - T;
        const textRight = copy.reduce((m, el) => Math.max(m, el.getBoundingClientRect().right - b.left), hx + 400);
        const minLeft = textRight + 48;
        let r = Math.min(a * .42, (W - minLeft) / 1.75);
        const cx = Math.max(hx + .76 * cw, minLeft + r);
        geo = { x: cx / W, y: (T + .475 * a) / H, r };
      }
      else {
        // tablet and phone: the ring fills the room between the headline and the lead (layout boxes, not the intro animation)
        const tb = titleEl.offsetTop + titleEl.offsetHeight;
        if (mid.matches) {
          const top = tb + 24, bot = footEl.offsetTop - 16, r = clamp((bot - top) / 2, 180, W * .44);
          geo = { x: Math.max(.6, (W - r * .9) / W), y: (top + bot) / 2 / H, r };
        } else {
          const r = W * .74;
          geo = { x: .66, y: Math.max(.56 * H, tb + 14 + r) / H, r };
        }
      }
      kick();
    };
    const frame = now => {
      raf = 0;
      if (lost) return;
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      if (running) rot += dt * .075;
      if (!pointer) { azT = .85 + Math.sin(now / 5200) * .32; elT = .68; }
      const d = Math.atan2(Math.sin(azT - az), Math.cos(azT - az));
      az += d * Math.min(1, dt * 3.2);
      el += (elT - el) * Math.min(1, dt * 3);
      const sy = Math.min(window.scrollY, H * 1.2);
      sk += (sy - sk) * (motionOK ? Math.min(1, dt * 6) : 1);
      const intro = motionOK ? Math.min(1, (now - t0) / 1500) : 1, ei = 1 - Math.pow(1 - intro, 3);
      part.draw({
        w: canvas.width, h: canvas.height,
        cx: geo.x * W * dpr, cy: (H - (geo.y * H + (motionOK ? sk * .22 : 0))) * dpr,
        r: geo.r * (1.05 - .05 * ei) * dpr,
        rot: rot + (motionOK ? (ei - 1) * .55 + sk * .0016 : 0),
        az, el, a: ei
      });
      const settling = intro < 1 || Math.abs(d) > .002 || Math.abs(elT - el) > .002 || Math.abs(sy - sk) > .5;
      if (visible && !document.hidden && ((running && motionOK) || settling)) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    // the light comes from wherever the pointer is; nearer the centre it climbs overhead
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !visible) return;
      const b = stage.getBoundingClientRect();
      const cx = b.left + geo.x * W, cy = b.top + geo.y * H + (motionOK ? sk * .22 : 0);
      const dx = e.clientX - cx, dy = cy - e.clientY;
      azT = Math.atan2(dy, dx);
      elT = 1.02 - .36 * clamp(Math.hypot(dx, dy) / (geo.r * 1.1), 0, 1);
      pointer = true; kick();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pointer = false; kick(); });
    window.addEventListener('scroll', kick, { passive: true });
    document.addEventListener('visibilitychange', kick);
    watchVisible(hero, v => { visible = v; kick(); });
    const sync = () => { btn.setAttribute('aria-pressed', String(!running)); btn.setAttribute('aria-label', running ? 'Pause animation' : 'Play animation'); };
    btn.addEventListener('click', () => { running = !running; sync(); kick(); });
    sync();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(stage); else window.addEventListener('resize', size);
    if (document.fonts) document.fonts.ready.then(size);
    t0 = performance.now();
    size();
  })();

  /* ---------- Partners: the strip on the banner comes down into its section as you scroll ---------- */
  (() => {
    const hero = document.getElementById('hero'), sec = document.getElementById('partners'), pp = document.getElementById('pp');
    if (!hero || !sec || !pp) return;
    const card = pp.querySelector('.pp__card'), title = sec.querySelector('.partners__title'), bg = sec.querySelector('.partners__bg');
    const mores = [...pp.querySelectorAll('.pp__more')];
    const lights = [...pp.querySelectorAll('.pp__on-light')], darks = [...pp.querySelectorAll('.pp__on-dark')];
    const wide = window.matchMedia('(min-width: 1024px)');
    const BAND = 88, root = document.documentElement;
    let fullH = 0, dy0 = 0, insL = 0, insR = 0, endScroll = 1, raf = 0, active = false;
    const lerp = (a, b, t) => a + (b - a) * t;
    const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
    const clear = () => {
      [card, title, bg].forEach(el => el.removeAttribute('style'));
      pp.removeAttribute('style');
      mores.concat(lights, darks).forEach(el => el.removeAttribute('style'));
    };
    const apply = t => {
      const s = t * t * (3 - 2 * t);
      card.style.transform = `translate3d(0, ${(dy0 * (1 - s)).toFixed(1)}px, 0)`;
      card.style.height = lerp(BAND, fullH, s).toFixed(1) + 'px';
      card.style.left = (insL * (1 - s)).toFixed(1) + 'px'; card.style.right = (insR * (1 - s)).toFixed(1) + 'px';
      const padY = lerp(16, 80, s).toFixed(1);
      card.style.padding = `${padY}px ${lerp(28, 48, s).toFixed(1)}px ${padY}px`;
      // the colour flips in a short window so the strip never sits in a muddy grey
      const c = seg(s, .3, .6), cs = c * c * (3 - 2 * c);
      card.style.backgroundColor = `rgba(${lerp(255, 26, cs) | 0}, ${lerp(255, 34, cs) | 0}, ${lerp(255, 43, cs) | 0}, ${lerp(.86, 1, cs).toFixed(3)})`;
      card.style.borderRadius = lerp(14, 0, s).toFixed(1) + 'px';
      card.style.boxShadow = `0 24px 60px rgba(0, 0, 0, ${(.28 * (1 - cs)).toFixed(3)})`;
      const blur = (16 * (1 - cs)).toFixed(1);
      card.style.backdropFilter = card.style.webkitBackdropFilter = `blur(${blur}px) saturate(1.3)`;
      card.style.setProperty('--div', `rgba(${lerp(32, 196, cs) | 0}, ${lerp(44, 196, cs) | 0}, ${lerp(50, 196, cs) | 0}, ${lerp(.12, .9, cs).toFixed(3)})`);
      card.style.setProperty('--rad', s.toFixed(3));
      const swap = cs;
      lights.forEach(el => { el.style.opacity = (1 - swap).toFixed(3); });
      darks.forEach(el => { el.style.opacity = swap.toFixed(3); });
      const more = seg(s, .55, .95);
      mores.forEach(el => { el.style.opacity = more.toFixed(3); el.style.transform = `translateY(${lerp(14, 0, more).toFixed(1)}px)`; });
      const head = seg(s, .82, 1);
      title.style.opacity = head.toFixed(3); title.style.transform = `translateY(${lerp(20, 0, head).toFixed(1)}px)`;
      bg.style.opacity = s.toFixed(3);
      card.classList.toggle('is-open', s > .9);
    };
    const measure = () => {
      root.classList.remove('has-pp-morph'); clear();
      fullH = card.offsetHeight;
      root.classList.add('has-pp-morph');
      pp.style.height = fullH + 'px';
      const top = window.scrollY;
      const ppTop = pp.getBoundingClientRect().top + top;
      const hr = (hero.querySelector('.hero__stage') || hero).getBoundingClientRect();
      const bandTop = hr.top + top + hr.height - 24 - BAND;
      const cr = card.getBoundingClientRect();
      insL = Math.max(0, hr.left + 24 - cr.left); insR = Math.max(0, cr.right - (hr.right - 24));
      dy0 = bandTop - ppTop;
      // the strip lands when the partners section reaches the top of the window
      endScroll = Math.max(1, sec.getBoundingClientRect().top + top);
    };
    const frame = () => { raf = 0; apply(clamp(window.scrollY / endScroll, 0, 1)); };
    const onScroll = () => { if (active && !raf) raf = requestAnimationFrame(frame); };

    // Snap: between the banner and the partners section there is no resting midway. One nudge down
    // carries the page (and the strip) all the way to the section; one nudge up from there returns to the banner.
    const smooth = window.NX.smooth;
    let snapping = false, settle = 0, lastY = window.scrollY, dir = 0;
    const snapTo = y => {
      if (snapping) return;
      snapping = true;
      smooth.to(y, { duration: 1100, done: () => { snapping = false; lastY = window.scrollY; } });
    };
    smooth.intercept = (dy, y) => {
      if (!active) return false;
      if (snapping) return true;
      const S = endScroll;
      if (dy > 0 && y < S - 1) { snapTo(S); return true; }
      if (dy < 0 && y > 1 && y <= S + 1) { snapTo(0); return true; }
      if (dy < 0 && y > S + 1 && y + dy < S) return S; // coming back up, the page stops at the section first
      return false;
    };
    // keys, the scrollbar and touch: when the page comes to rest inside the gap, finish the move
    window.addEventListener('scroll', () => {
      if (!active) return;
      const y = window.scrollY;
      if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y; }
      clearTimeout(settle);
      if (snapping) return;
      settle = setTimeout(() => {
        const y2 = window.scrollY;
        if (!snapping && !smooth.busy() && y2 > 1 && y2 < endScroll - 1) snapTo(dir >= 0 ? endScroll : 0);
      }, 140);
    }, { passive: true });

    const sync = () => {
      if (wide.matches && motionOK) {
        active = true; measure(); apply(clamp(window.scrollY / endScroll, 0, 1));
      } else {
        active = false; root.classList.remove('has-pp-morph'); clear();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', sync);
    window.addEventListener('load', sync);
    wide.addEventListener('change', sync);
    sync();
  })();

  /* ---------- Phones: the active step carries its own photo, right under its heading ---------- */
  const phone = window.matchMedia('(max-width: 767px)');
  const inStep = (visual, items) => {
    const home = visual.parentNode, next = visual.nextElementSibling;
    let cur = 0;
    const place = () => {
      if (phone.matches) { const btn = items[cur] && items[cur].querySelector('button'); if (btn && btn.nextElementSibling !== visual) btn.after(visual); }
      else if (visual.parentNode !== home) home.insertBefore(visual, next);
    };
    phone.addEventListener('change', place);
    return i => { cur = i; place(); };
  };

  /* ---------- Autoplay steps: shared by the engineering stage and the industries list ---------- */
  // A hairline under the active item fills over --dur; when it ends the next item opens.
  // Hover or focus pauses it; a click hands control to the visitor.
  const autoSteps = ({ scope, items, onSelect }) => {
    let idx = 0, visible = false, manual = false;
    const set = (i, fromUser) => {
      idx = i;
      items.forEach((it, j) => {
        const on = j === i;
        it.classList.toggle('is-active', on);
        const b = it.querySelector('button'); if (b) b.setAttribute('aria-expanded', String(on));
      });
      onSelect(i, fromUser);
    };
    items.forEach((it, i) => {
      it.querySelector('button').addEventListener('click', () => { manual = true; scope.classList.add('is-static'); if (i !== idx) set(i, true); });
      const bar = it.querySelector('.wwd__bar i, .plat__bar i');
      if (bar) bar.addEventListener('animationend', () => { if (!manual && visible) set((idx + 1) % items.length); });
    });
    if (!motionOK) { scope.classList.add('is-static'); set(0); return; }
    scope.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') scope.classList.add('is-paused'); });
    scope.addEventListener('pointerleave', () => scope.classList.remove('is-paused'));
    scope.addEventListener('focusin', () => scope.classList.add('is-paused'));
    scope.addEventListener('focusout', e => { if (!scope.contains(e.relatedTarget)) scope.classList.remove('is-paused'); });
    scope.classList.add('is-paused');
    watchVisible(scope, v => { visible = v; scope.classList.toggle('is-paused', !v); });
    set(0);
  };

  /* ---------- Engineering stage ---------- */
  (() => {
    const stage = document.getElementById('wwd');
    const steps = [...stage.querySelectorAll('.wwd__step')];
    const imgs = [...stage.querySelectorAll('.wwd__media img')];
    const title = stage.querySelector('.wwd__title'), titleText = title.querySelector('span');
    const now = stage.querySelector('.wwd__now');
    const placeW = inStep(stage.querySelector('.wwd__visual'), steps);
    let first = true;
    autoSteps({
      scope: stage, items: steps,
      onSelect: i => {
        placeW(i);
        imgs.forEach((im, j) => im.classList.toggle('is-on', j === i));
        now.textContent = String(i + 1).padStart(2, '0');
        if (first || !motionOK) { titleText.textContent = steps[i].dataset.title; first = false; return; }
        title.classList.add('is-swapping');
        setTimeout(() => { titleText.textContent = steps[i].dataset.title; title.classList.remove('is-swapping'); }, 260);
      },
    });
  })();

  /* ---------- Industries: a staggered card accordion ---------- */
  (() => {
    const IND = [
      { name: 'Cement industry', img: 'industry-cement.jpg', id: 'ind-cement', desc: 'Lubrication solutions for bearings, gears and conveyors, selected around the operating demands of cement production.', uses: ['Kilns', 'Mills', 'Material handling'], partners: 'Woerner' },
      { name: 'Automotive industry', img: 'industry-automotive.jpg', id: 'ind-automotive', desc: 'Customised lubrication systems for manufacturing equipment and moving components across automotive production.', uses: ['Presses', 'Assembly lines', 'Conveyors'], partners: 'Woerner, Intza, MWM' },
      { name: 'Steel mills', img: 'ind-steel-grinding.jpg', id: 'ind-steel', desc: 'Distribution systems for rolling mills and steel plant machinery, including combined dual-line and progressive configurations.', uses: ['Stamping', 'Forming', 'Forging'], partners: 'Woerner, Intza, MWM' },
      { name: 'Paper machines', img: 'industry-paper.jpg', id: 'ind-paper', desc: 'Oil and grease lubrication systems tailored to paper-machine components and continuous production requirements.', uses: ['Wet sections', 'Dryers', 'Gearboxes'], partners: 'Woerner' },
      { name: 'Wind – Power & Railways', img: 'industry-wind-railways.jpg', id: 'ind-wind', desc: 'Lubrication solutions for wind turbines and railway systems, helping reduce friction, minimise wear and support reliable operation.', uses: ['Wind energy', 'Power generation', 'Rotating equipment'], partners: 'Woerner, WinSoCon' },
      { name: 'Mining industry', img: 'industry-mining.jpg', id: 'ind-mining', desc: 'Specific lubrication for mining equipment, with systems selected around demanding operating conditions.', uses: ['Heavy equipment', 'Bearings', 'Conveyors'], partners: 'Woerner, Intza' },
      { name: 'Material handling', img: 'ind-conveyor.jpg', id: 'ind-material-handling', desc: 'Single-line and oil-air lubrication solutions for machine components, including high-speed spindle bearings.', uses: ['CNC machines', 'Guides', 'Cutting tools'], partners: 'Woerner, Intza' },
      { name: 'Hydraulic presses', img: 'industry-hydraulic-presses.jpg', id: 'ind-hydraulic-presses', desc: 'Lubrication solutions for hydraulic presses, helping reduce friction and wear for smooth, reliable operation.', uses: ['Metal forming', 'Stamping', 'Deep drawing', 'Forging'], partners: 'Woerner, Intza' },
      { name: 'Waste treatment & chemical', img: 'ind-waste-chemical.jpg', id: 'ind-waste-chemical', desc: 'Lubrication systems for pumps, mixers, conveyors and process equipment in waste treatment and chemical plants, built for continuous, demanding duty.', uses: ['Pumps', 'Mixers', 'Process equipment'], partners: 'Woerner' },
      { name: 'Wire & cables', img: 'ind-wire-cable.jpg', id: 'ind-wire-cable', desc: 'Reliable lubrication for drawing, stranding and extrusion machinery, keeping high-speed wire and cable production running smoothly.', uses: ['Drawing', 'Stranding', 'Extrusion'], partners: 'Woerner, Sachsenröder' },
    ];
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const row = document.getElementById('ind-acc');
    if (!row) return;
    row.innerHTML = IND.map((d, i) => `<li class="ind-card">
        <img class="ind-card__img" src="/assets/img/${d.img}" alt="" loading="lazy" decoding="async">
        <span class="ind-card__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <button class="ind-card__hit" type="button" aria-expanded="false" aria-controls="ind-p-${i}" aria-labelledby="ind-n-${i}"></button>
        <span class="ind-card__tag" aria-hidden="true">${esc(d.name)}</span>
        <div class="ind-card__body" id="ind-p-${i}">
          <h3 class="ind-card__name" id="ind-n-${i}">${esc(d.name)}</h3>
          <p class="ind-card__desc">${esc(d.desc)}</p>
        </div>
        <a class="ind-card__go" href="/industries#${d.id}" aria-label="Explore lubrication for ${esc(d.name)}"><img src="/assets/icons/arrow-up-right-ink.svg" alt=""></a>
      </li>`).join('');
    const cards = [...row.children];
    const hits = cards.map(c => c.querySelector('.ind-card__hit'));
    const phoneQ = window.matchMedia('(max-width: 767px)'), fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let selected = 0, shown = -1;
    const show = i => {
      if (i === shown) return;
      shown = i;
      cards.forEach((c, j) => {
        const on = j === i;
        c.classList.toggle('is-active', on);
        c.style.setProperty('--dir', j < i ? -1 : j > i ? 1 : 0);
        hits[j].setAttribute('aria-expanded', String(on));
      });
    };
    // every photo is sized to the open card, so a closed card shows a slice of the same frame
    const size = () => {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 10;
      const w = row.clientWidth;
      // the open card grows to half the row: it takes as many shares as all the closed cards together
      const n = IND.length;
      row.style.setProperty('--g', n - 1);
      row.style.setProperty('--aw', Math.round(phoneQ.matches ? w : (w - gap * (n - 1)) / 2) + 'px');
    };
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(row); else window.addEventListener('resize', size);
    size(); show(0);

    // Hover intent: only real pointer movement opens a card (cards sliding under a still pointer never do),
    // after a short dwell, and not while the last opening is still settling under the pointer.
    let lastX = -1, lastY = -1, pend = 0, pendI = -1, at = 0, atX = 0, atY = 0;
    row.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !fine.matches || phoneQ.matches) return;
      if (e.clientX === lastX && e.clientY === lastY) return;
      lastX = e.clientX; lastY = e.clientY;
      const card = e.target.closest('.ind-card'); if (!card) return;
      const i = cards.indexOf(card);
      if (i === shown) { clearTimeout(pend); pendI = -1; return; }
      if (performance.now() - at < 420 && Math.hypot(lastX - atX, lastY - atY) < 24) return;
      if (i === pendI) return;
      clearTimeout(pend); pendI = i;
      pend = setTimeout(() => { pendI = -1; at = performance.now(); atX = lastX; atY = lastY; show(i); }, 70);
    });
    row.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(pend); pendI = -1; show(selected); });
    hits.forEach((h, i) => {
      h.addEventListener('click', () => { selected = i; show(i); });
      h.addEventListener('focus', () => { if (h.matches(':focus-visible')) show(i); });
      h.addEventListener('keydown', e => {
        const k = e.key, last = hits.length - 1;
        const to = k === 'ArrowRight' || k === 'ArrowDown' ? Math.min(i + 1, last) : k === 'ArrowLeft' || k === 'ArrowUp' ? Math.max(i - 1, 0) : k === 'Home' ? 0 : k === 'End' ? last : -1;
        if (to < 0) return;
        e.preventDefault(); hits[to].focus();
        if (phoneQ.matches) { selected = to; show(to); }
      });
    });
    row.addEventListener('focusout', e => { if (!row.contains(e.relatedTarget)) show(selected); });
    // tablets: keep the open card in view when the row scrolls sideways
    const wrap = row.parentElement;
    row.addEventListener('transitionend', e => {
      if (e.propertyName !== 'flex-grow' || !e.target.classList.contains('is-active') || wrap.scrollWidth <= wrap.clientWidth + 2) return;
      const cr = e.target.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      if (cr.left < wr.left || cr.right > wr.right) wrap.scrollBy({ left: cr.left + cr.width / 2 - (wr.left + wr.width / 2), behavior: motionOK ? 'smooth' : 'auto' });
    });
  })();

  /* ---------- Clients: two rows drifting in opposite directions ---------- */
  (() => {
    const clients = [
      ['client-01.png', 'UltraTech Cement', 0, 0, 100, 100, 'cover'], ['client-02.png', 'JSW', 0, 0, 100, 100, 'cover'],
      ['client-03.png', 'Jindal Steel', 0, 0, 100, 100, 'cover'], ['client-adani.png', 'Adani', 0, 0, 100, 100, 'cover'],
      ['client-05.png', 'Mahindra', 6.7, -8.6, 87, 117.2, 'cover'], ['client-06.png', 'Magna', .2, 22.3, 99.7, 55.8, 'cover'],
      ['client-07.png', 'Tata', 15, -.5, 74.3, 100.5, 'cover'], ['client-08.jpg', 'Shree Cement Limited', 15.5, 14.6, 68.5, 71.4, 'fill'],
      ['client-09.png', 'West Coast Paper Mills Ltd.', 0, 34.3, 99.7, 32.1, 'cover'], ['client-itc.png', 'ITC Limited', 0, 0, 100, 100, 'cover'],
      ['client-11.png', 'SAIL', 0, 0, 100, 100, 'cover'], ['client-12.jpg', 'ISGEC', 18.1, 9.5, 64.7, 82.2, 'cover'],
      ['client-13.jpg', 'Hindalco', 0, 0, 100, 100, 'cover'], ['client-14.png', 'Jaypee Group', 14.6, -.2, 70.3, 96.3, 'cover'],
      ['client-15.png', 'TNPL', 9.4, 13.3, 78.1, 72.6, 'cover'], ['client-16.jpg', 'Larsen & Toubro', 0, 0, 100, 100, 'cover'],
      ['client-17.jpg', 'MHPS', .2, 15.7, 99.8, 68.5, 'cover'], ['client-amns.png', 'AM/NS India', 0, 0, 100, 100, 'cover'],
      ['client-19.jpg', 'Chettinad Cement', 0, 0, 100, 100, 'cover'], ['client-20.jpg', 'KHD Humboldt Wedag', 0, 0, 100, 100, 'cover'],
      ['client-21.jpg', 'India Cements', 29.1, 0, 41.7, 100, 'cover'],
    ];
    const tile = ([f, alt, x, y, w, h, fit], dup) => `<div class="client"${dup ? ' aria-hidden="true"' : ''}><img src="/assets/img/${f}" alt="${dup ? '' : alt.replace(/&/g, '&amp;')}" loading="lazy" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;object-fit:${fit}"></div>`;
    const rows = [clients.slice(0, 11), clients.slice(11)];
    document.getElementById('clients-marquee').innerHTML = rows.map((r, i) =>
      `<div class="marquee__row${i ? ' marquee__row--rev' : ''}" style="--t:${i ? 62 : 70}s">${r.map(c => tile(c)).join('')}${r.map(c => tile(c, true)).join('')}</div>`).join('');
  })();

  /* ---------- Banner carousel ---------- */
  document.querySelectorAll('[data-carousel]').forEach(car => {
    const track = car.querySelector('.banner__track');
    // Events that have ended since the last build drop out; with none left, the carousel goes.
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    [...track.children].forEach(s => { if (s.dataset.hideAfter && today > s.dataset.hideAfter) s.remove(); });
    const slides = [...track.children];
    const note0 = car.nextElementSibling;
    if (!slides.length) { if (note0 && note0.classList.contains('banner__note')) note0.remove(); car.remove(); return; }
    slides.forEach((s, j) => s.setAttribute('aria-label', `${j + 1} of ${slides.length}`));
    const prev = car.querySelector('[data-prev]'), next = car.querySelector('[data-next]');
    prev.hidden = next.hidden = slides.length < 2;
    let i = 0, timer = 0;
    const go = n => {
      i = (n + slides.length) % slides.length;
      track.style.transform = `translateX(${-i * 100}%)`;
      slides.forEach((s, j) => s.setAttribute('aria-hidden', String(j !== i)));
      const note = car.nextElementSibling; if (note && note.classList.contains('banner__note')) note.textContent = slides[i].dataset.note || '';
    };
    const auto = () => { clearInterval(timer); if (motionOK) timer = setInterval(() => go(i + 1), 9000); };
    prev.addEventListener('click', () => { go(i - 1); auto(); });
    next.addEventListener('click', () => { go(i + 1); auto(); });
    car.addEventListener('pointerenter', () => clearInterval(timer));
    car.addEventListener('pointerleave', auto);
    go(0); auto();
  });
})();
