// Bezaklar: har mavzuning manzarasi (SVG), qirov (canvas) va uchib yuruvchi zarralar.

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Suzani guli: ichma-ich halqalar va barglar. */
export function rosette(cx, cy, r, [a, b, c, d], petals = 12) {
  const ring = (n, dist, rx, ry, fill, turn = 0) =>
    Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${(cy - dist).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" transform="rotate(${((i + turn) * 360) / n} ${cx} ${cy})"/>`).join('');
  return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-width="${r * 0.035}" stroke-dasharray="${r * 0.07} ${r * 0.05}"/>
${ring(petals, r * 0.72, r * 0.15, r * 0.2, a)}${ring(petals, r * 0.74, r * 0.06, r * 0.11, c)}<circle cx="${cx}" cy="${cy}" r="${r * 0.5}" fill="${b}"/>${ring(8, r * 0.33, r * 0.09, r * 0.14, c, 0.5)}<circle cx="${cx}" cy="${cy}" r="${r * 0.2}" fill="${a}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.09}" fill="${d}"/></g>`;
}

const stars = (n, seed, h = 420, fill = '#fff') => {
  const r = rnd(seed);
  return Array.from({ length: n }, () => `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(0.4 + r() * 1.1).toFixed(1)}" fill="${fill}" opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`).join('');
};
const fir = (x, y, s, dark, mid) => {
  const tier = (w, top, h) => `M${x} ${y - top * s} C${x + w * 0.3 * s} ${y - (top - h * 0.55) * s} ${x + w * 0.7 * s} ${y - (top - h * 0.85) * s} ${x + w * s} ${y - (top - h) * s} Q${x} ${y - (top - h - 9) * s} ${x - w * s} ${y - (top - h) * s} C${x - w * 0.7 * s} ${y - (top - h * 0.85) * s} ${x - w * 0.3 * s} ${y - (top - h * 0.55) * s} ${x} ${y - top * s}Z`;
  return `<rect x="${x - 5 * s}" y="${y - 22 * s}" width="${10 * s}" height="${24 * s}" fill="#3a2418"/>${[[62, 95, 78], [50, 135, 72], [37, 172, 62], [24, 205, 52]].map(([w, t, h], i) => `<path d="${tier(w, t, h)}" fill="${i % 2 ? mid : dark}"/>`).join('')}`;
};
const lights = (x, y, s, seed) => {
  const r = rnd(seed);
  const c = ['#ffd98a', '#ff8a70', '#ffe9c2', '#8fd6c8'];
  return Array.from({ length: 17 }, (_, i) => {
    const k = r();
    return `<circle class="tw" style="animation-delay:${(-r() * 3).toFixed(1)}s" cx="${(x + (r() * 2 - 1) * (12 + 40 * k) * s).toFixed(0)}" cy="${(y - (190 - 160 * k) * s).toFixed(0)}" r="${2.4 * s}" fill="${c[i % 4]}"/>`;
  }).join('');
};
/** Eski shahar: gumbazlar va minora, derazalarida chiroq. */
const town = (body, snow, lit) => `
<path fill="${body}" d="M0 800V640h34v-26c0-26 14-34 25-48 11 14 25 22 25 48v26h22v-74h70v74h14V430h-5v-12h6c0-20 6-30 12-30v-14h4v14c6 0 12 10 12 30h6v12h-5v210h26v-20c0-34 20-44 34-64 14 20 34 30 34 64v20h22v-40h64v240z"/>
<g fill="${snow}"><path d="M34 616c0-28 14-36 25-50 11 14 25 22 25 50-9-9-16-3-25-9-9 6-16 0-25 9z"/><path d="M274 622c0-36 20-46 34-66 14 20 34 30 34 66-12-11-22-4-34-11-12 7-22 0-34 11z"/><path d="M184 418c2-20 8-30 14-30h4c6 0 12 10 14 30-10-6-22-6-32 0zM106 566c22-9 48-9 70 0v5h-70zM336 600c20-9 44-9 64 0v5h-64z"/></g>
<g fill="${lit}"><path class="tw" d="M130 640v-26a11 13 0 0 1 22 0v26z"/><path class="tw" style="animation-delay:-1.2s" d="M52 640v-14a7 8 0 0 1 14 0v14zM300 640v-16a8 9 0 0 1 16 0v16z"/><path d="M196 452h8v13h-8zM196 500h8v13h-8zM196 548h8v13h-8zM356 630h12v18h-12zM378 630h12v18h-12z" opacity=".8"/></g>`;
const snowHill = (a, b) => `<path d="M0 655c70-26 130 14 205 2s130-30 195-6v149H0z" fill="${a}"/><path d="M0 706c90-22 160 20 240 6s110-24 160-14v102H0z" fill="${b}"/>`;

const rocket = (x, y, r, c) => `<g class="tw" style="animation-delay:${-x / 60}s" stroke="${c}" stroke-width="2.2" stroke-linecap="round" transform="translate(${x} ${y})">${Array.from({ length: 18 }, (_, i) => `<path transform="rotate(${i * 20})" d="M0 ${-r * 0.3}V${-r * (i % 2 ? 0.68 : 0.86)}M0 ${-r * (i % 2 ? 0.8 : 0.99)}v-.1"/>`).join('')}</g>`;

const SCENES = {
  tun: () => `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#0b1633"/><stop offset=".55" stop-color="#27406f"/><stop offset=".8" stop-color="#6c7fa8"/></linearGradient></defs>
<rect width="400" height="800" fill="url(#g)"/>${stars(90, 7)}<path d="M322 86a34 34 0 1 0 26 52 30 30 0 0 1-26-52z" fill="#fdf3d6"/>${town('#16244a', '#dfe8f7', '#ffc56b')}${snowHill('#b9c8e2', '#e9f0fb')}`,
  archa: () => `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#04211c"/><stop offset=".6" stop-color="#0f4a3c"/><stop offset="1" stop-color="#2b7460"/></linearGradient></defs>
<rect width="400" height="800" fill="url(#g)"/>${stars(50, 21, 360, '#ffeec4')}${fir(40, 690, 1.5, '#0a3a30', '#0d4a3c')}${fir(365, 700, 1.8, '#0a3a30', '#0d4a3c')}${fir(200, 720, 2.35, '#0c5140', '#137058')}${lights(200, 720, 2.35, 5)}${lights(365, 700, 1.8, 9)}${lights(40, 690, 1.5, 13)}<path d="m200 208 6 16 17 1-13 11 4 17-14-9-14 9 4-17-13-11 17-1z" fill="#ffd77a"/>${snowHill('#a9cdbf', '#e6f3ec')}`,
  qizil: () => {
    const p = ['#c22a34', '#f0b13c', '#f8e7cd', '#17696a'];
    const q = ['#17696a', '#c22a34', '#f8e7cd', '#f0b13c'];
    const vine = (d) => `<path d="${d}" fill="none" stroke="#17696a" stroke-width="5" stroke-linecap="round"/>`;
    return `<rect width="400" height="800" fill="#6d0f1f"/>${vine('M-10 210C90 250 60 340 20 420S70 600 130 640')}${vine('M410 120C300 190 350 300 390 380s-40 170-120 260')}
${rosette(30, 105, 95, p)}${rosette(372, 250, 78, q)}${rosette(6, 420, 62, q, 10)}${rosette(396, 500, 58, p, 10)}${rosette(70, 700, 120, p)}${rosette(330, 730, 105, q)}${rosette(205, 640, 40, p, 10)}<rect width="400" height="800" fill="#4a0815" opacity=".2"/>`;
  },
  oltin: () => `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#140a26"/><stop offset=".65" stop-color="#3a1a4a"/><stop offset="1" stop-color="#7b3553"/></linearGradient></defs>
<rect width="400" height="800" fill="url(#g)"/>${stars(60, 33, 380, '#ffe3a8')}${town('#1d0f2f', '#5a3364', '#ffc861')}<path d="M0 655c70-20 130 12 205 2s130-24 195-6v149H0z" fill="#1a0c2a"/>${rocket(110, 170, 78, '#ffd77a')}${rocket(296, 110, 58, '#ff9f8a')}${rocket(306, 300, 66, '#fff0c4')}${rocket(70, 372, 44, '#ff9f8a')}`,
  muz: () => {
    const star = (x, y, r, o) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="${r / 22}" stroke-linecap="round" opacity="${o}">${[0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a})" d="M0 0V${-r}M0 ${-r * 0.45}l${r * 0.2} ${-r * 0.2}M0 ${-r * 0.45}l${-r * 0.2} ${-r * 0.2}M0 ${-r * 0.7}l${r * 0.16} ${-r * 0.16}M0 ${-r * 0.7}l${-r * 0.16} ${-r * 0.16}" fill="none"/>`).join('')}</g>`;
    return `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#9cc6dd"/><stop offset=".6" stop-color="#cfe6ee"/><stop offset="1" stop-color="#f4fafb"/></linearGradient></defs><rect width="400" height="800" fill="url(#g)"/>${star(70, 120, 74, 0.9)}${star(330, 210, 104, 0.75)}${star(48, 430, 56, 0.7)}${star(372, 520, 62, 0.8)}${star(190, 60, 30, 0.8)}${fir(60, 720, 1.2, '#7fb0c4', '#93c0d1')}${fir(345, 726, 1.5, '#7fb0c4', '#93c0d1')}${snowHill('#dceef4', '#ffffff')}`;
  },
  bayram: () => {
    const ball = (x, y, r, c, l) => `<g class="sway" style="animation-delay:${-x / 40}s"><path d="M${x} ${y + r * 1.18}q${r * 0.3} ${l / 3} 0 ${l / 2}t0 ${l / 2}" fill="none" stroke="#fff" stroke-opacity=".5"/><path d="M${x - r * 0.12} ${y + r * 1.26}l${r * 0.12} ${-r * 0.12} ${r * 0.12} ${r * 0.12}z" fill="${c}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.17}" fill="${c}"/><ellipse cx="${x - r * 0.35}" cy="${y - r * 0.45}" rx="${r * 0.17}" ry="${r * 0.3}" fill="#fff" opacity=".45" transform="rotate(24 ${x - r * 0.35} ${y - r * 0.45})"/></g>`;
    return `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#223a78"/><stop offset=".55" stop-color="#8a5a9e"/><stop offset="1" stop-color="#f3a07c"/></linearGradient></defs><rect width="400" height="800" fill="url(#g)"/>${stars(40, 3, 300)}${ball(60, 150, 44, '#f4c04e', 260)}${ball(344, 110, 38, '#e8596b', 300)}${ball(372, 300, 50, '#48b7ae', 240)}${ball(22, 370, 36, '#e8596b', 240)}${ball(300, 480, 26, '#f7dfae', 200)}${ball(96, 520, 28, '#7fc4ea', 180)}`;
  },
};

export const scene = (theme) => `<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${(SCENES[theme] ?? SCENES.tun)().replace('id="g"', `id="g-${theme}"`).replace('url(#g)', `url(#g-${theme})`)}</svg>`;

/** Shisha ustidagi narsa: ko'pincha qirov, salyutda oltin kukuni, sharlarda qand upasi. */
export const COAT = {
  tun: { base: ['#dce9f5', '#a9c3dd'], vein: '#ffffff', word: 'qirovni' },
  archa: { base: ['#dcefe9', '#a4c9bf'], vein: '#ffffff', word: 'qirovni' },
  qizil: { base: ['#f4e4df', '#d9b3ae'], vein: '#ffffff', word: 'qirovni' },
  oltin: { base: ['#f2d083', '#b98a35'], vein: '#fff3cf', word: 'oltin kukunni' },
  muz: { base: ['#eef7fa', '#b9d7e4'], vein: '#ffffff', word: 'qirovni' },
  bayram: { base: ['#fdeef0', '#f0bfc9'], vein: '#ffffff', word: 'qand upani' },
};

/** Qirov naqshi: chetlardan o'sib kirgan qirqquloq barglari. */
export function drawFrost(g, w, h, theme) {
  const { base, vein } = COAT[theme] ?? COAT.tun;
  const r = rnd(97);
  const fill = g.createLinearGradient(0, 0, w * 0.4, h);
  fill.addColorStop(0, base[0]);
  fill.addColorStop(1, base[1]);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  const unit = Math.min(w, h) / 400;
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.4 ? 'rgba(255,255,255,.20)' : 'rgba(40,70,110,.05)';
    const s = (0.6 + r() * 2.2) * unit;
    g.fillRect(r() * w, r() * h, s, s);
  }
  g.strokeStyle = vein;
  g.lineCap = 'round';
  const fern = (x, y, a, len, depth) => {
    const steps = Math.max(3, Math.round(len / (9 * unit)));
    let px = x, py = y;
    for (let i = 1; i <= steps; i++) {
      a += (r() - 0.5) * 0.14;
      const nx = px + Math.cos(a) * (len / steps), ny = py + Math.sin(a) * (len / steps);
      g.globalAlpha = 0.28 + 0.5 * (1 - i / steps);
      g.lineWidth = Math.max(0.5, (depth * 1.05 * (1 - i / steps) + 0.4) * unit);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      if (depth > 0) for (const side of [-1, 1]) fern(nx, ny, a + side * (0.75 + r() * 0.2), len * 0.36 * (1 - (i / steps) * 0.75), depth - 1);
      px = nx; py = ny;
    }
  };
  for (let i = 0; i < 15; i++) {
    const edge = i % 4, k = r();
    const [x, y, a] = [[k * w, 0, 1.57], [w, k * h, 3.14], [k * w, h, -1.57], [0, k * h, 0]][edge];
    fern(x, y, a + (r() - 0.5) * 0.9, (110 + r() * 150) * unit, 2);
  }
  g.globalAlpha = 1;
}

/* ---------- Zarralar ---------- */
const COLORS = { tun: ['#fff'], archa: ['#fff', '#ffe9b8'], qizil: ['#f8e7cd', '#f0b13c'], oltin: ['#ffd77a', '#fff0c4'], muz: ['#fff'], bayram: ['#f4c04e', '#e8596b', '#48b7ae', '#fff', '#7fc4ea'] };

export function particles(canvas, theme) {
  const g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors = COLORS[theme] ?? COLORS.tun;
  let w = 0, h = 0, raf = 0, sparks = [], last = 0;
  const flakes = Array.from({ length: calm ? 0 : 58 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, p: Math.random() * 6.3, c: colors[(Math.random() * colors.length) | 0] }));
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
  };
  const draw = (t) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(50, t - last) / 16.7;
    last = t;
    g.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += (0.0009 + f.z * 0.0013) * dt * (theme === 'oltin' ? 0.4 : 1);
      if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
      const x = f.x * w + Math.sin(t / 1700 + f.p) * 14 * f.z, y = f.y * h;
      g.globalAlpha = theme === 'oltin' ? 0.3 + 0.6 * Math.abs(Math.sin(t / 700 + f.p)) : 0.35 + f.z * 0.55;
      g.fillStyle = f.c;
      if (theme === 'bayram') {
        g.save(); g.translate(x, y); g.rotate(t / 900 + f.p); g.scale(1, Math.cos(t / 420 + f.p)); g.fillRect(-3 * f.z, -4.5 * f.z, 6 * f.z, 9 * f.z); g.restore();
      } else {
        g.beginPath(); g.arc(x, y, (theme === 'oltin' ? 1.1 : 2.5) * f.z, 0, 6.3); g.fill();
      }
    }
    sparks = sparks.filter((s) => s.life > 0);
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.975 ** dt; s.vy = s.vy * 0.975 ** dt + 0.045 * dt; s.life -= 0.0125 * dt;
      g.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
      g.strokeStyle = s.c; g.lineWidth = 2.1; g.lineCap = 'round';
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 2.6, s.y - s.vy * 2.6); g.stroke();
    }
    g.globalAlpha = 1;
  };
  size();
  addEventListener('resize', size);
  raf = requestAnimationFrame(draw);
  return {
    burst(x, y, n = 64) {
      if (calm) n = 14;
      const set = theme === 'muz' ? ['#2f7fa6', '#fff', '#77b9d6'] : ['#ffd77a', '#fff4d6', ...colors, '#ff8f6b'];
      const c = set[(Math.random() * set.length) | 0];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + Math.random() * 0.12, v = 2.2 + Math.random() * 3.6;
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7 + Math.random() * 0.5, c: Math.random() < 0.3 ? '#fff4d6' : c });
      }
    },
    stop() { cancelAnimationFrame(raf); removeEventListener('resize', size); },
  };
}
