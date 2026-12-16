// Point clouds the particle system morphs between. Each returns Float32Array(n * 3).
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

function fib(i, n) {
  const y = 1 - (i / (n - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const t = i * 2.399963229728653;
  return [Math.cos(t) * r, y, Math.sin(t) * r];
}

export function scatter(n) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = fib(Math.floor(Math.random() * n), n);
    const r = rand(7, 14);
    a.set([x * r, y * r, z * r], i * 3);
  }
  return a;
}

// A dense core with a thin outer shell.
export function core(n) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = fib(i, n);
    const shell = i % 5 === 0;
    const r = shell ? rand(2.5, 2.6) : 1.9 + Math.pow(Math.random(), 3) * 0.25;
    a.set([x * r, y * r, z * r], i * 3);
  }
  return a;
}

// A planet with a tilted ring: reach across Asia and Africa.
export function planet(n) {
  const a = new Float32Array(n * 3);
  const tilt = 0.42;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const sphereN = Math.floor(n * 0.62);
  for (let i = 0; i < n; i++) {
    if (i < sphereN) {
      const [x, y, z] = fib(i, sphereN);
      const lat = Math.asin(y);
      // latitude bands make it read as a planet, not a ball
      const band = Math.abs(Math.sin(lat * 9)) < 0.18 ? 1.02 : 1;
      const r = 1.65 * band;
      a.set([x * r, y * r, z * r], i * 3);
    } else {
      const t = Math.random() * TAU;
      const r = 2.3 + Math.pow(Math.random(), 1.6) * 1.2;
      const x = Math.cos(t) * r, z = Math.sin(t) * r, y = rand(-0.03, 0.03);
      a.set([x, y * c - z * s, y * s + z * c], i * 3);
    }
  }
  return a;
}

// Two strands with rungs: a career as a double helix.
export function helix(n) {
  const a = new Float32Array(n * 3);
  const len = 7.2, rad = 0.95, turns = 3.2;
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const ang = u * turns * TAU;
    const x = (u - 0.5) * len;
    let y, z;
    if (i % 6 === 0) {
      // rung between the strands
      const k = Math.random() * 2 - 1;
      y = Math.cos(ang) * rad * k;
      z = Math.sin(ang) * rad * k;
    } else {
      const side = i % 2 ? 0 : Math.PI;
      const j = rand(-0.05, 0.05);
      y = Math.cos(ang + side) * (rad + j);
      z = Math.sin(ang + side) * (rad + j);
    }
    // tilt the whole helix
    const t = -0.45;
    a.set([x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), z], i * 3);
  }
  return a;
}

// A rolling data surface.
export function terrain(n) {
  const a = new Float32Array(n * 3);
  const side = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const gx = (i % side) / (side - 1) - 0.5;
    const gz = Math.floor(i / side) / (side - 1) - 0.5;
    const x = gx * 7, z = gz * 7;
    const y = 0.45 * Math.sin(x * 1.1) * Math.cos(z * 0.9) + 0.25 * Math.sin(Math.hypot(x, z) * 2.2) - 0.2;
    // tilt toward the viewer
    const t = 0.55;
    a.set([x, y * Math.cos(t) - z * Math.sin(t), y * Math.sin(t) + z * Math.cos(t)], i * 3);
  }
  return a;
}

// A wireframe cube lattice: the stack.
export function lattice(n) {
  const a = new Float32Array(n * 3);
  const cells = 4, size = 3.1;
  for (let i = 0; i < n; i++) {
    const axis = i % 3;
    const p = [0, 0, 0];
    p[axis] = Math.random() - 0.5;
    p[(axis + 1) % 3] = Math.floor(Math.random() * (cells + 1)) / cells - 0.5;
    p[(axis + 2) % 3] = Math.floor(Math.random() * (cells + 1)) / cells - 0.5;
    const x = p[0] * size, y = p[1] * size, z = p[2] * size;
    const ry = 0.6, rx = 0.45;
    const x1 = x * Math.cos(ry) + z * Math.sin(ry);
    const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
    a.set([x1, y * Math.cos(rx) - z1 * Math.sin(rx), y * Math.sin(rx) + z1 * Math.cos(rx)], i * 3);
  }
  return a;
}

// Concentric rings shaped like a sound spectrum.
export function waveform(n) {
  const a = new Float32Array(n * 3);
  const rings = 28;
  for (let i = 0; i < n; i++) {
    const j = i % rings;
    const t = Math.random() * TAU;
    const r = 0.9 + j * 0.075 + 0.28 * Math.sin(t * 6 + j * 0.35) * Math.sin(t * 2 + j * 0.15) * (j / rings + 0.3);
    const z = (j - rings / 2) * 0.025 + rand(-0.02, 0.02);
    const tilt = 0.35;
    const x = Math.cos(t) * r, y = Math.sin(t) * r;
    a.set([x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)], i * 3);
  }
  return a;
}

// Text sampled from a canvas.
export function text(n, word, font) {
  const W = 1400, H = 360;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 300;
  g.font = `800 ${size}px ${font}`;
  if ('fontStretch' in g) g.fontStretch = 'ultra-expanded';
  while (g.measureText(word).width > W * 0.94 && size > 40) {
    size -= 10;
    g.font = `800 ${size}px ${font}`;
    if ('fontStretch' in g) g.fontStretch = 'ultra-expanded';
  }
  g.fillText(word, W / 2, H / 2);
  const data = g.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 3) {
    for (let x = 0; x < W; x += 3) {
      if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y);
    }
  }
  const a = new Float32Array(n * 3);
  const count = pts.length / 2;
  const scale = 7.4 / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * count) * 2;
    a.set([(pts[k] - W / 2) * scale + rand(-0.01, 0.01), -(pts[k + 1] - H / 2) * scale, rand(-0.12, 0.12)], i * 3);
  }
  return a;
}

// Sample points from anything drawn on a 2D canvas. draw(g, W, H) paints in white.
export function drawn(n, draw, width = 7.4, W = 900, H = 600, depth = 0.12) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  draw(g, W, H);
  const data = g.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y);
    }
  }
  const a = new Float32Array(n * 3);
  const count = pts.length / 2;
  if (!count) return a;
  const scale = width / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * count) * 2;
    a.set([(pts[k] - W / 2) * scale + rand(-0.008, 0.008), -(pts[k + 1] - H / 2) * scale, rand(-depth, depth)], i * 3);
  }
  return a;
}

// A word in the display face, scaled to a given width.
export function word(n, text, font, width = 5.2) {
  return drawn(n, (g, W, H) => {
    let size = 260;
    const set = () => {
      g.font = `800 ${size}px ${font}`;
      if ('fontStretch' in g) g.fontStretch = 'expanded';
    };
    set();
    while (g.measureText(text).width > W * 0.94 && size > 30) { size -= 8; set(); }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, W / 2, H / 2);
  }, width, 1200, 360);
}

// Object detection: three tracked boxes with labels and a crosshair.
export function detection(n) {
  return drawn(n, (g, W, H) => {
    g.lineWidth = 7;
    const box = (x, y, w, h, label) => {
      const t = 34;
      g.beginPath();
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        g.moveTo(cx + sx * t, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * t);
      });
      g.stroke();
      g.lineWidth = 2; g.strokeRect(x, y, w, h); g.lineWidth = 7;
      g.font = '700 30px monospace';
      g.fillText(label, x + 6, y - 14);
    };
    box(70, 150, 270, 360, 'person 0.97');
    box(400, 250, 230, 170, 'car 0.91');
    box(680, 110, 160, 200, 'dog 0.88');
    g.lineWidth = 3;
    g.beginPath(); g.arc(515, 335, 26, 0, TAU); g.moveTo(475, 335); g.lineTo(555, 335); g.moveTo(515, 295); g.lineTo(515, 375); g.stroke();
  }, 5.4);
}

// Streaming: a screen with a play button and a buffering bar.
export function player(n) {
  return drawn(n, (g, W, H) => {
    g.lineWidth = 9;
    g.beginPath(); g.roundRect(90, 70, 720, 420, 26); g.stroke();
    g.beginPath(); g.moveTo(390, 190); g.lineTo(560, 280); g.lineTo(390, 370); g.closePath(); g.fill();
    g.fillRect(150, 440, 380, 10);
    g.lineWidth = 3; g.strokeRect(150, 440, 600, 10);
    g.beginPath(); g.arc(530, 445, 16, 0, TAU); g.fill();
  }, 5.2);
}

// A spiral galaxy.
export function galaxy(n) {
  const a = new Float32Array(n * 3);
  const arms = 3;
  for (let i = 0; i < n; i++) {
    const r = Math.pow(Math.random(), 1.6) * 3;
    const arm = (i % arms) * (TAU / arms);
    const th = arm + r * 1.9 + rand(-0.35, 0.35) / (0.4 + r);
    const y = rand(-0.12, 0.12) * (1.3 - r / 3);
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    // tilt toward the viewer
    const tilt = 1.05;
    a.set([x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)], i * 3);
  }
  return a;
}

// ---------- the journey: a path that rises through each stop ----------
export const JOURNEY_STOPS = [
  [-0.7, -2.55, 0.35], [1.05, -1.7, -0.35], [-1.15, -0.85, 0.45], [0.95, 0.0, -0.45],
  [-0.85, 0.85, 0.35], [1.0, 1.7, -0.25], [0.05, 2.55, 0.3],
];

// Centripetal-ish Catmull-Rom through the stops; u in [0, 1].
export function journeyPoint(u, out = [0, 0, 0]) {
  const P = JOURNEY_STOPS, segs = P.length - 1;
  const f = Math.min(Math.max(u, 0), 1) * segs;
  const i = Math.min(Math.floor(f), segs - 1);
  const t = f - i;
  const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, segs)];
  const t2 = t * t, t3 = t2 * t;
  for (let k = 0; k < 3; k++) {
    out[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
  }
  return out;
}

export function journey(n) {
  const a = new Float32Array(n * 3);
  const P = JOURNEY_STOPS;
  const q = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    if (r < 0.52) {
      // the road itself: a thin glowing tube
      journeyPoint(Math.random(), q);
      const ang = Math.random() * TAU, rad = Math.pow(Math.random(), 2) * 0.07;
      a.set([q[0] + Math.cos(ang) * rad, q[1] + Math.sin(ang) * rad * 0.6, q[2] + Math.sin(ang) * rad], i * 3);
    } else if (r < 0.84) {
      // a marker at every stop: a ring and a bright core
      const s = P[i % P.length];
      const ang = Math.random() * TAU;
      if (Math.random() < 0.7) {
        const rad = 0.3 + rand(-0.012, 0.012);
        a.set([s[0] + Math.cos(ang) * rad, s[1] + Math.sin(ang) * rad, s[2] + rand(-0.01, 0.01)], i * 3);
      } else {
        const rad = Math.pow(Math.random(), 2) * 0.09;
        const [x, y, z] = fib(Math.floor(Math.random() * 400), 400);
        a.set([s[0] + x * rad, s[1] + y * rad, s[2] + z * rad], i * 3);
      }
    } else {
      // dust drifting around the route
      journeyPoint(Math.random(), q);
      const [x, y, z] = fib(Math.floor(Math.random() * 999), 999);
      const rad = 0.25 + Math.random() * 1.1;
      a.set([q[0] + x * rad, q[1] + y * rad * 0.5, q[2] + z * rad], i * 3);
    }
  }
  return a;
}

// ---------- open source: a network of nodes and links ----------
export function network(n) {
  const a = new Float32Array(n * 3);
  const nodes = [];
  const M = 46;
  for (let i = 0; i < M; i++) {
    const [x, y, z] = fib(i, M);
    const r = 1.2 + Math.random() * 1.4;
    nodes.push([x * r * 1.25, y * r * 0.95, z * r]);
  }
  const edges = [];
  nodes.forEach((p, i) => {
    const near = nodes.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
      .filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 2);
    near.forEach(([j]) => { if (i < j || !edges.some(([x, y]) => x === j && y === i)) edges.push([i, j]); });
  });
  for (let i = 0; i < n; i++) {
    if (i % 3 === 0) {
      const p = nodes[i % M];
      const big = i % M < 8 ? 0.16 : 0.08;
      const [x, y, z] = fib(Math.floor(Math.random() * 300), 300);
      const rad = Math.pow(Math.random(), 0.7) * big;
      a.set([p[0] + x * rad, p[1] + y * rad, p[2] + z * rad], i * 3);
    } else {
      const [s, e] = edges[i % edges.length];
      const t = Math.random();
      const p = nodes[s], q = nodes[e];
      a.set([p[0] + (q[0] - p[0]) * t + rand(-0.01, 0.01), p[1] + (q[1] - p[1]) * t + rand(-0.01, 0.01), p[2] + (q[2] - p[2]) * t], i * 3);
    }
  }
  return a;
}
