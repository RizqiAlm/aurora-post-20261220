// AURORA POST — the polar night mail run.
// A little red ski-plane carries letters up a moonlit fjord under the aurora:
// thread the gold rings, drop parcels on village greens, squeeze the narrow
// gorge, ride out the snow squall and put her down on the ice strip before
// the fuel lamp dies. Chase view and lit cockpit, keyboard + mouse, all
// drawn with canvas vector art and synthesized sound. No network, no assets.

import { PostAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = 1280;
const H = 800;

// ---------- deterministic random (same fjord every visit) ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261220);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- the fjord ----------
// The channel meanders; snowy walls rise on both sides. Everything the
// renderer and the collision check need comes from these two functions.
function channelCenter(z) {
  return Math.sin(z * 0.0016) * 150 + Math.sin(z * 0.00047 + 1.7) * 230;
}
function channelHalf(z) {
  // The gorge at z 5200-6400 pinches the water to a ribbon.
  const gorge = Math.exp(-Math.pow((z - 5800) / 620, 2));
  return 210 - gorge * 128 + Math.sin(z * 0.0021) * 26;
}
function terrainHeight(x, z) {
  const d = Math.abs(x - channelCenter(z));
  const half = channelHalf(z);
  if (d < half) return -2; // black water
  const t = (d - half) / 340;
  const ridge = Math.sin(z * 0.004 + Math.sin(x * 0.002) * 2.1) * 26
    + Math.sin(z * 0.013 + x * 0.006) * 11;
  return Math.pow(Math.min(t, 1.6), 1.7) * 235 + ridge * Math.min(t, 1) - 4;
}

// Villages hug the shore: clusters of lamp-lit cabins at fixed stations.
const VILLAGES = [
  { name: 'Havna', z: 1150, side: -1 },
  { name: 'Bjorg', z: 2650, side: 1 },
  { name: 'Kaldvik', z: 4300, side: -1 },
  { name: 'Nordlys', z: 7150, side: 1 },
  { name: 'Isbre', z: 9050, side: -1 },
];
const cabins = [];
for (const v of VILLAGES) {
  const cx = channelCenter(v.z) + v.side * (channelHalf(v.z) + 46);
  for (let i = 0; i < 15; i++) {
    const x = cx + (rng() - 0.5) * 190 + v.side * rng() * 60;
    const z = v.z + (rng() - 0.5) * 420;
    cabins.push({ x, z, y: Math.max(terrainHeight(x, z), 0), s: 0.75 + rng() * 0.8, warm: rng() });
  }
}
// Pines scattered on the lower slopes.
const pines = [];
for (let i = 0; i < 420; i++) {
  const z = rng() * 10800 - 300;
  const side = rng() < 0.5 ? -1 : 1;
  const x = channelCenter(z) + side * (channelHalf(z) + 14 + rng() * 300);
  const y = terrainHeight(x, z);
  if (y > 2 && y < 150) pines.push({ x, y, z, s: 0.7 + rng() * 1.1 });
}
const stars = [];
for (let i = 0; i < 340; i++) {
  stars.push({ x: rng() * W, y: rng() * H * 0.52, r: 0.6 + rng() * 1.5, tw: rng() * 6.28 });
}

// The ice strip at the head of the fjord, ringed with flare pots.
const STRIP = { z: 10150, len: 620, half: 26 };
STRIP.x = channelCenter(STRIP.z);

// ---------- missions ----------
const MISSIONS = [
  { kind: 'rings', title: 'First Light over Havna', brief: 'Thread 3 gold rings above the water', count: 3, z0: 700 },
  { kind: 'drop', title: 'Parcels for Bjorg', brief: 'Drop the mail sack on the village green (SPACE)', village: 1 },
  { kind: 'rings', title: 'The Kaldvik Climb', brief: 'Thread 4 rings, each one higher', count: 4, z0: 3500, climb: true },
  { kind: 'gorge', title: 'Through the Gorge', brief: 'Stay low and centred where the fjord pinches', z0: 5150, z1: 6450 },
  { kind: 'drop', title: 'Medicine for Nordlys', brief: 'One careful drop beside the lamps', village: 3 },
  { kind: 'storm', title: 'Snow Squall', brief: 'Ride the gusts to the next ring', count: 2, z0: 7600, wind: 1 },
  { kind: 'rings', title: 'Aurora Gates', brief: 'Thread 4 rings under the green fire', count: 4, z0: 8450 },
  { kind: 'land', title: 'Down on the Ice', brief: 'Land on the flare-lit strip at Isbre', },
];

function buildTargets(m) {
  const targets = [];
  if (m.kind === 'rings' || m.kind === 'storm') {
    for (let i = 0; i < m.count; i++) {
      const z = m.z0 + i * 430;
      targets.push({
        type: 'ring', z,
        x: channelCenter(z) + Math.sin(i * 2.3 + m.z0 * 0.01) * 62,
        y: m.climb ? 62 + i * 34 : 78 + Math.sin(i * 1.7) * 26,
        r: 21, done: false,
      });
    }
  } else if (m.kind === 'drop') {
    const v = VILLAGES[m.village];
    targets.push({
      type: 'drop', z: v.z,
      x: channelCenter(v.z) + v.side * (channelHalf(v.z) + 40),
      y: 0, r: 58, done: false,
    });
  } else if (m.kind === 'gorge') {
    targets.push({ type: 'gate', z: m.z1, x: channelCenter(m.z1), y: 55, r: 90, done: false });
  } else if (m.kind === 'land') {
    targets.push({ type: 'strip', z: STRIP.z, x: STRIP.x, y: 0, r: 60, done: false });
  }
  return targets;
}

// ---------- state ----------
const audio = new PostAudio();
const S = {
  mode: 'menu', // menu | fly | pause | done | crash
  view: 'chase', // chase | cockpit
  t: 0,
  mission: 0,
  targets: [],
  score: 0,
  parcels: 0,
  fuel: 100,
  msg: '',
  msgT: 0,
  shake: 0,
  snow: [],
  puffs: [],
  parcel: null,
  grade: '',
};
const plane = {
  x: channelCenter(0), y: 84, z: -60,
  heading: 0, pitch: 0, roll: 0,
  speed: 46, throttle: 0.62, vy: 0,
};
for (let i = 0; i < 240; i++) {
  S.snow.push({ x: rng() * W, y: rng() * H, s: 0.6 + rng() * 2.2, drift: rng() * 6.28 });
}

function startMission(i) {
  S.mission = i;
  S.targets = buildTargets(MISSIONS[i]);
  const m = MISSIONS[i];
  const zStart = m.kind === 'drop' ? VILLAGES[m.village].z - 1150
    : m.kind === 'land' ? 9250
    : (m.z0 || 700) - 650;
  plane.z = zStart;
  plane.x = channelCenter(zStart);
  plane.y = m.kind === 'land' ? 96 : 84;
  plane.heading = 0; plane.pitch = 0; plane.roll = 0;
  plane.speed = 48; plane.throttle = 0.64; plane.vy = 0;
  S.parcel = null;
  S.msg = `${i + 1}. ${m.title} — ${m.brief}`;
  S.msgT = 5.2;
}
function startRun() {
  S.score = 0; S.parcels = 0; S.fuel = 100; S.grade = '';
  S.mode = 'fly';
  startMission(0);
}
function nextTarget() {
  return S.targets.find((t) => !t.done) || null;
}
function completeMission(bonus) {
  S.score += 400 + bonus;
  audio.fanfare();
  if (S.mission >= MISSIONS.length - 1) {
    S.mode = 'done';
    const total = S.score + Math.round(S.fuel) * 4;
    S.grade = total > 5200 ? 'S — Postmaster of the North'
      : total > 4300 ? 'A — Aurora Ace'
      : total > 3300 ? 'B — Steady Hand'
      : 'C — The mail got through';
    S.score = total;
  } else {
    startMission(S.mission + 1);
  }
}

// ---------- input ----------
const keys = {};
let mouseSteer = null;
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  audio.ensure();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (S.mode === 'menu' && (k === 'enter' || k === ' ')) startRun();
  else if ((S.mode === 'done' || S.mode === 'crash') && k === 'r') startRun();
  else if (k === 'p' || k === 'escape') {
    if (S.mode === 'fly') S.mode = 'pause';
    else if (S.mode === 'pause') S.mode = 'fly';
  } else if (k === 'c' && S.mode === 'fly') {
    S.view = S.view === 'chase' ? 'cockpit' : 'chase';
  } else if (k === 'm') {
    S.msg = audio.toggleMute() ? 'Sound off' : 'Sound on';
    S.msgT = 1.6;
  } else if (k === ' ' && S.mode === 'fly') dropParcel();
  else if (k === 'r' && S.mode === 'fly') startMission(S.mission);
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouseSteer = {
    x: ((e.clientX - r.left) / r.width) * 2 - 1,
    y: ((e.clientY - r.top) / r.height) * 2 - 1,
  };
});
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (S.mode === 'menu') startRun();
  else if (S.mode === 'fly') dropParcel();
});
canvas.addEventListener('pointerleave', () => { mouseSteer = null; });

function dropParcel() {
  const m = MISSIONS[S.mission];
  if (m.kind !== 'drop' || S.parcel) return;
  S.parcel = {
    x: plane.x, y: plane.y - 3, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.55,
    vz: Math.cos(plane.heading) * plane.speed * 0.55,
    vy: 0, chute: 0,
  };
  audio.drop();
  S.msg = 'Mail away…';
  S.msgT = 1.8;
}

// ---------- flight model (arcade, forgiving, readable) ----------
function update(dt) {
  S.t += dt;
  if (S.msgT > 0) S.msgT -= dt;
  S.shake = Math.max(0, S.shake - dt * 2.4);
  if (S.mode !== 'fly') {
    audio.setFlight(0, 0, false);
    return;
  }
  const m = MISSIONS[S.mission];

  // Controls: arrows / WASD pitch+roll, W/S throttle is Shift/Ctrl too,
  // mouse nudges the nose toward the pointer when it is over the canvas.
  let pitchIn = 0, rollIn = 0;
  if (keys['arrowup'] || keys['w']) pitchIn -= 1;
  if (keys['arrowdown'] || keys['s']) pitchIn += 1;
  if (keys['arrowleft'] || keys['a']) rollIn -= 1;
  if (keys['arrowright'] || keys['d']) rollIn += 1;
  if (mouseSteer && Math.abs(mouseSteer.x) > 0.08) rollIn += mouseSteer.x * 0.9;
  if (mouseSteer && Math.abs(mouseSteer.y) > 0.12) pitchIn += mouseSteer.y * 0.7;
  if (keys['shift']) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys['control']) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);

  plane.roll = lerp(plane.roll, clamp(rollIn, -1, 1) * 0.92, 1 - Math.pow(0.0018, dt));
  plane.pitch = lerp(plane.pitch, clamp(pitchIn, -1, 1) * 0.42, 1 - Math.pow(0.004, dt));
  plane.heading += plane.roll * dt * 0.62;

  // Speed: throttle pushes, climbing bleeds, diving feeds.
  const targetSpeed = 16 + plane.throttle * 58 - plane.pitch * 26;
  plane.speed = lerp(plane.speed, clamp(targetSpeed, 12, 86), 1 - Math.pow(0.12, dt));
  const stalled = plane.speed < 27;
  if (stalled) {
    plane.vy -= dt * 26;
    if (Math.floor(S.t * 2.4) !== Math.floor((S.t - dt) * 2.4)) audio.stallWarn();
  } else {
    plane.vy = lerp(plane.vy, plane.pitch * plane.speed * 0.52, 1 - Math.pow(0.01, dt));
  }

  // Snow-squall gusts shove the little plane sideways and up/down.
  let gustX = 0, gustY = 0;
  if (m.wind) {
    gustX = Math.sin(S.t * 1.7) * 9 + Math.sin(S.t * 4.3) * 4.5;
    gustY = Math.sin(S.t * 2.6 + 1.2) * 6.5;
    S.shake = Math.max(S.shake, 0.24);
  }
  plane.x += (Math.sin(plane.heading) * plane.speed + gustX) * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += (plane.vy + gustY) * dt;
  plane.y = clamp(plane.y, 2, 320);
  S.fuel = Math.max(0, S.fuel - dt * (0.32 + plane.throttle * 0.5));

  // Exhaust puffs trail behind the cowling.
  if (rng() < 0.75) {
    S.puffs.push({ x: plane.x, y: plane.y - 1.5, z: plane.z - 6, life: 0, s: 1 + rng() });
  }
  for (const p of S.puffs) { p.life += dt; p.y += dt * 2.2; p.s += dt * 2.6; }
  S.puffs = S.puffs.filter((p) => p.life < 1.15);

  updateParcel(dt);
  checkTargets(dt);
  checkGround();
  audio.setFlight(plane.throttle, plane.speed / 86, true);
}

function updateParcel(dt) {
  const p = S.parcel;
  if (!p) return;
  p.chute = Math.min(1, p.chute + dt * 1.6);
  p.vy = Math.max(p.vy - dt * 30, -13 - (1 - p.chute) * 22);
  p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
  p.vx *= Math.pow(0.35, dt); p.vz *= Math.pow(0.35, dt);
  const ground = Math.max(terrainHeight(p.x, p.z), 0);
  if (p.y <= ground + 1) {
    const t = nextTarget();
    const d = t ? Math.hypot(p.x - t.x, p.z - t.z) : 999;
    S.parcel = null;
    if (t && d < t.r) {
      t.done = true;
      S.parcels += 1;
      const pts = Math.round(320 * (1 - d / t.r)) + 180;
      S.msg = d < 16 ? `Bullseye on the green! +${pts}` : `Delivered, ${Math.round(d)} m out. +${pts}`;
      S.msgT = 3;
      audio.thud(true);
      completeMission(pts);
    } else {
      S.msg = 'Splash — the sack is in the fjord. Press R to retry the leg.';
      S.msgT = 3.4;
      audio.thud(false);
    }
  }
}

function checkTargets(dt) {
  const t = nextTarget();
  if (!t) return;
  const m = MISSIONS[S.mission];
  if (t.type === 'ring') {
    const dz = plane.z - t.z;
    if (Math.abs(dz) < plane.speed * dt * 0.75 + 1.2) {
      const d = Math.hypot(plane.x - t.x, plane.y - t.y);
      if (d < t.r) {
        t.done = true;
        const pts = 150 + Math.round(120 * (1 - d / t.r));
        S.score += pts;
        S.msg = `Through the ring! +${pts}`;
        S.msgT = 2.2;
        audio.ring();
        if (!nextTarget()) completeMission(120);
      } else if (dz > 0) {
        S.msg = 'Missed the ring — circle back or press R.';
        S.msgT = 2.6;
      }
    }
  } else if (t.type === 'gate') {
    if (plane.z > t.z) {
      t.done = true;
      S.msg = 'Out of the gorge, wings still on!';
      S.msgT = 2.6;
      completeMission(200);
    }
  } else if (m.kind === 'gorge' && plane.z > m.z0 && plane.y > 118) {
    S.msg = 'Too high — the gorge run is flown under the rim.';
    S.msgT = 0.4;
  }
}

function checkGround() {
  const ground = terrainHeight(plane.x, plane.z);
  const m = MISSIONS[S.mission];
  const onStrip = m.kind === 'land'
    && Math.abs(plane.x - STRIP.x) < STRIP.half
    && plane.z > STRIP.z - STRIP.len / 2 && plane.z < STRIP.z + STRIP.len / 2;
  if (onStrip && plane.y <= 4.5) {
    if (plane.vy > -13 && plane.speed < 62) {
      plane.y = 3.2;
      audio.thud(true);
      S.msg = 'Skis on ice. The mail is home.';
      completeMission(Math.round(S.fuel) * 2 + (plane.speed < 42 ? 220 : 90));
    } else {
      crash('You slammed the ice too hard.');
    }
    return;
  }
  if (plane.y <= Math.max(ground, 0) + 2.4) {
    if (ground < 0 && plane.speed < 34 && plane.vy > -9) {
      crash('You ditched in the black water. The letters got wet.');
    } else if (ground < 0) {
      crash('You hit the fjord at speed.');
    } else {
      crash('You flew into the mountainside.');
    }
  }
  if (S.fuel <= 0 && plane.y > 30) {
    S.msg = 'Fuel lamp dead — glide her down somewhere soft.';
    S.msgT = 0.4;
    plane.throttle = 0;
  } else if (S.fuel > 0 && S.fuel < 12 && S.msgT <= 0) {
    S.msg = 'Fuel is nearly gone — fly direct.';
    S.msgT = 1.2;
  }
}
function crash(why) {
  S.mode = 'crash';
  S.msg = why;
  S.shake = 1;
  audio.thud(false);
  audio.setFlight(0, 0, false);
}

// ---------- renderer ----------
const FOCAL = 720;
function camera() {
  const back = S.view === 'cockpit' ? 0 : 30;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + (S.view === 'cockpit' ? 3.4 : 8.5),
    z: plane.z - Math.cos(plane.heading) * back,
  };
}
function project(cam, x, y, z) {
  // Rotate into heading space, then perspective-divide.
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(-plane.heading), cos = Math.cos(-plane.heading);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (rz < 4) return null;
  const horizon = H * 0.46 + plane.pitch * 190;
  return {
    x: W / 2 + (rx * FOCAL) / rz,
    y: horizon - ((y - cam.y) * FOCAL) / rz,
    z: rz,
    s: FOCAL / rz,
  };
}

function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#03061c');
  g.addColorStop(0.45, '#0a1a3e');
  g.addColorStop(0.8, '#173a5e');
  g.addColorStop(1, '#1d4a63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  for (const st of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(S.t * 0.7 + st.tw));
    ctx.fillStyle = `rgba(220,238,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, 6.29);
    ctx.fill();
  }
  // Moon with a halo, high right.
  const mx = W * 0.82, my = H * 0.14;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 130);
  halo.addColorStop(0, 'rgba(235,244,255,0.5)');
  halo.addColorStop(1, 'rgba(235,244,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 130, my - 130, 260, 260);
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath(); ctx.arc(mx, my, 27, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(190,205,230,0.55)';
  ctx.beginPath(); ctx.arc(mx - 9, my - 5, 6, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 8, my + 10, 4.5, 0, 6.29); ctx.fill();

  drawAurora();
}

function drawAurora() {
  // Three breathing ribbons: green body, teal fringe, violet hem.
  const bands = [
    { base: 96, amp: 52, col: '64,255,170', a: 0.30, w: 118, ph: 0 },
    { base: 138, amp: 64, col: '46,220,220', a: 0.20, w: 150, ph: 1.7 },
    { base: 66, amp: 40, col: '168,110,255', a: 0.16, w: 86, ph: 3.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bands) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const lift = layer * 16;
      for (let x = -40; x <= W + 40; x += 32) {
        const y = b.base + lift
          + Math.sin(x * 0.0028 + S.t * 0.22 + b.ph) * b.amp
          + Math.sin(x * 0.0075 - S.t * 0.13 + b.ph * 2) * 18;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 32) {
        const y = b.base + lift + b.w
          + Math.sin(x * 0.0028 + S.t * 0.22 + b.ph) * b.amp
          + Math.sin(x * 0.009 + S.t * 0.31 + b.ph) * 30;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, b.base - 40, 0, b.base + b.w + 90);
      grad.addColorStop(0, `rgba(${b.col},0)`);
      grad.addColorStop(0.35, `rgba(${b.col},${(b.a / (layer + 1)).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${b.col},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // Vertical rays shimmering inside the curtain.
    ctx.strokeStyle = `rgba(${b.col},0.055)`;
    ctx.lineWidth = 7;
    for (let x = 30; x < W; x += 46) {
      const top = b.base + Math.sin(x * 0.0028 + S.t * 0.22 + b.ph) * b.amp;
      const len = b.w * (0.7 + 0.3 * Math.sin(x * 0.02 + S.t * 0.9 + b.ph));
      ctx.beginPath();
      ctx.moveTo(x, top + 6);
      ctx.lineTo(x + Math.sin(S.t * 0.4 + x) * 7, top + len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function terrainColor(h, zDist) {
  const fog = clamp(zDist / 2600, 0, 1);
  let r, g, b;
  if (h < 0) { r = 8; g = 30; b = 52; }                    // black water
  else if (h < 9) { r = 158; g = 188; b = 219; }          // shore snow
  else if (h < 60) { r = 126; g = 160; b = 199; }         // lower slopes
  else if (h < 140) { r = 92; g = 128; b = 178; }         // blue shadow snow
  else { r = 176; g = 205; b = 236; }                     // moonlit peaks
  r = lerp(r, 26, fog * 0.72); g = lerp(g, 52, fog * 0.72); b = lerp(b, 86, fog * 0.72);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawTerrain(cam) {
  const stepZ = 90, rows = 30, cols = 25, spanX = 1500;
  const zBase = Math.floor((cam.z - 60) / stepZ) * stepZ;
  const grid = [];
  for (let rI = 0; rI <= rows; rI++) {
    const z = zBase + rI * stepZ;
    const row = [];
    for (let cI = 0; cI <= cols; cI++) {
      const x = channelCenter(z) + (cI / cols - 0.5) * spanX;
      row.push({ x, y: terrainHeight(x, z), z });
    }
    grid.push(row);
  }
  for (let rI = rows - 1; rI >= 0; rI--) {
    for (let cI = 0; cI < cols; cI++) {
      const a = grid[rI][cI], b = grid[rI][cI + 1];
      const c = grid[rI + 1][cI + 1], d = grid[rI + 1][cI];
      const pa = project(cam, a.x, a.y, a.z), pb = project(cam, b.x, b.y, b.z);
      const pc = project(cam, c.x, c.y, c.z), pd = project(cam, d.x, d.y, d.z);
      if (!pa || !pb || !pc || !pd) continue;
      const hAvg = (a.y + b.y + c.y + d.y) / 4;
      ctx.fillStyle = terrainColor(hAvg, pa.z);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
      ctx.lineTo(pc.x, pc.y); ctx.lineTo(pd.x, pd.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Moon glitter path on the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const z = cam.z + 120 + i * 52;
    const x = channelCenter(z) + Math.sin(i * 12.9 + Math.floor(S.t * 2)) * 60;
    const p = project(cam, x, 0, z);
    if (!p) continue;
    ctx.fillStyle = `rgba(190,225,255,${(0.20 * (1 - i / 46)).toFixed(3)})`;
    ctx.fillRect(p.x - 14 * p.s, p.y, 28 * p.s, Math.max(1, 1.6 * p.s));
  }
  ctx.restore();
}

function drawPinesAndCabins(cam) {
  const items = [];
  for (const p of pines) if (p.z > cam.z && p.z < cam.z + 2400) items.push({ ...p, kind: 'pine' });
  for (const c of cabins) if (c.z > cam.z && c.z < cam.z + 2600) items.push({ ...c, kind: 'cabin' });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    const p = project(cam, it.x, it.y, it.z);
    if (!p || p.x < -80 || p.x > W + 80) continue;
    if (it.kind === 'pine') {
      const hgt = 15 * it.s * p.s;
      if (hgt < 2) continue;
      ctx.fillStyle = 'rgba(16,44,52,0.92)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - hgt);
      ctx.lineTo(p.x - hgt * 0.30, p.y);
      ctx.lineTo(p.x + hgt * 0.30, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(220,238,250,0.5)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - hgt);
      ctx.lineTo(p.x - hgt * 0.13, p.y - hgt * 0.55);
      ctx.lineTo(p.x + hgt * 0.13, p.y - hgt * 0.55);
      ctx.closePath(); ctx.fill();
    } else {
      const wdt = 17 * it.s * p.s, hgt = 10 * it.s * p.s;
      if (wdt < 2) continue;
      // Warm halo first: the village must read as a string of lamps.
      const glow = ctx.createRadialGradient(p.x, p.y - hgt * 0.5, 1, p.x, p.y - hgt * 0.5, wdt * 2.6);
      glow.addColorStop(0, 'rgba(255,186,84,0.34)');
      glow.addColorStop(1, 'rgba(255,186,84,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - wdt * 2.6, p.y - hgt * 3.1, wdt * 5.2, wdt * 5.2);
      ctx.fillStyle = '#2c1e24';
      ctx.fillRect(p.x - wdt / 2, p.y - hgt, wdt, hgt);
      ctx.fillStyle = '#e8f1fa';
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.62, p.y - hgt);
      ctx.lineTo(p.x, p.y - hgt * 1.55);
      ctx.lineTo(p.x + wdt * 0.62, p.y - hgt);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = it.warm > 0.4 ? '#ffca6a' : '#ffd98f';
      const win = Math.max(1.4, wdt * 0.17);
      ctx.fillRect(p.x - wdt * 0.30, p.y - hgt * 0.72, win, win);
      ctx.fillRect(p.x + wdt * 0.14, p.y - hgt * 0.72, win, win);
    }
  }
}

function drawStrip(cam) {
  const z0 = STRIP.z - STRIP.len / 2, z1 = STRIP.z + STRIP.len / 2;
  const corners = [
    [STRIP.x - STRIP.half, z0], [STRIP.x + STRIP.half, z0],
    [STRIP.x + STRIP.half, z1], [STRIP.x - STRIP.half, z1],
  ].map(([x, z]) => project(cam, x, 0.6, z));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = 'rgba(214,233,248,0.92)';
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Centreline dashes.
  ctx.fillStyle = 'rgba(70,110,150,0.8)';
  for (let z = z0 + 26; z < z1 - 20; z += 52) {
    const a = project(cam, STRIP.x - 1.6, 0.8, z);
    const b = project(cam, STRIP.x + 1.6, 0.8, z + 26);
    if (a && b) ctx.fillRect(a.x, b.y, Math.max(1.5, b.x - a.x), Math.max(1.5, a.y - b.y));
  }
  // Flare pots down both edges, flames guttering in the wind.
  for (let z = z0; z <= z1; z += 62) {
    for (const side of [-1, 1]) {
      const p = project(cam, STRIP.x + side * (STRIP.half + 3), 1.5, z);
      if (!p) continue;
      const r = clamp(3.4 * p.s, 1.6, 9);
      const glow = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r * 4.2);
      glow.addColorStop(0, 'rgba(255,160,60,0.55)');
      glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - r * 4.2, p.y - r * 4.2, r * 8.4, r * 8.4);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 6.29); ctx.fill();
    }
  }
}

function drawTargets(cam) {
  for (const t of S.targets) {
    if (t.type === 'ring' || t.type === 'gate') {
      const p = project(cam, t.x, t.y, t.z);
      if (!p) continue;
      const r = t.r * p.s;
      const isNext = t === nextTarget();
      const pulse = 1 + Math.sin(S.t * 3.2) * 0.045;
      ctx.save();
      if (isNext) {
        ctx.shadowColor = 'rgba(255,196,64,0.95)';
        ctx.shadowBlur = 26;
      }
      ctx.strokeStyle = t.done ? 'rgba(120,255,190,0.55)'
        : isNext ? '#ffc93c' : 'rgba(255,201,60,0.45)';
      ctx.lineWidth = clamp(2.6 * p.s, 2, 13);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * pulse, r * pulse * 0.94, 0, 0, 6.29);
      ctx.stroke();
      ctx.strokeStyle = t.done ? 'rgba(120,255,190,0.3)' : 'rgba(255,240,190,0.75)';
      ctx.lineWidth = clamp(0.9 * p.s, 1, 4);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * pulse * 0.88, r * pulse * 0.83, 0, 0, 6.29);
      ctx.stroke();
      ctx.restore();
      // Lanterns on the ring rim.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283 + S.t * 0.25;
        ctx.fillStyle = t.done ? '#7dffbe' : '#ffe9a8';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse * 0.94,
          clamp(1.5 * p.s, 1.2, 5), 0, 6.29);
        ctx.fill();
      }
    } else if (t.type === 'drop') {
      const p = project(cam, t.x, 1, t.z);
      if (!p) continue;
      const r = t.r * p.s;
      ctx.save();
      ctx.strokeStyle = t.done ? 'rgba(120,255,190,0.7)' : '#ffd166';
      ctx.lineWidth = clamp(1.8 * p.s, 2, 8);
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, 6.29);
      ctx.stroke();
      ctx.setLineDash([]);
      // A lamp post at the centre of the green.
      ctx.strokeStyle = '#1c2436';
      ctx.lineWidth = clamp(0.8 * p.s, 1.5, 5);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 26 * p.s); ctx.stroke();
      const glow = ctx.createRadialGradient(p.x, p.y - 28 * p.s, 1, p.x, p.y - 28 * p.s, 30 * p.s);
      glow.addColorStop(0, 'rgba(255,205,110,0.85)');
      glow.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 30 * p.s, p.y - 58 * p.s, 60 * p.s, 60 * p.s);
      ctx.restore();
    }
  }
  // Falling parcel with its little parachute.
  if (S.parcel) {
    const p = project(cam, S.parcel.x, S.parcel.y, S.parcel.z);
    if (p) {
      const s = clamp(p.s, 0.4, 3);
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 14 * s, 13 * s * S.parcel.chute + 2, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,230,220,0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 12 * s, p.y - 14 * s); ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + 12 * s, p.y - 14 * s); ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = '#a9743f';
      ctx.fillRect(p.x - 5 * s, p.y, 10 * s, 8 * s);
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(p.x - 5 * s, p.y + 3 * s, 10 * s, 2 * s);
    }
  }
}

function drawPlaneChase() {
  // The little red mail plane, seen from behind-above, banking with roll.
  const cx = W / 2, cy = H * 0.60 + Math.sin(S.t * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.85);
  const bob = 1 + Math.sin(S.t * 7) * 0.004;
  ctx.scale(bob, bob);

  // Exhaust puffs already in world space are drawn before this; here the airframe.
  // Main wing (high wing, slight dihedral).
  ctx.fillStyle = '#c22e2e';
  ctx.beginPath();
  ctx.moveTo(-172, -34); ctx.lineTo(-30, -52); ctx.lineTo(30, -52); ctx.lineTo(172, -34);
  ctx.lineTo(166, -18); ctx.lineTo(28, -34); ctx.lineTo(-28, -34); ctx.lineTo(-166, -18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(-172, -36, 34, 7);
  ctx.fillRect(138, -36, 34, 7);
  // Wing struts.
  ctx.strokeStyle = '#7c1d1d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-96, -30); ctx.lineTo(-26, 22);
  ctx.moveTo(96, -30); ctx.lineTo(26, 22);
  ctx.stroke();
  // Fuselage.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#8f1f1f');
  body.addColorStop(0.5, '#d63a30');
  body.addColorStop(1, '#8f1f1f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, -46);
  ctx.quadraticCurveTo(-36, 6, -20, 44);
  ctx.quadraticCurveTo(-12, 74, 0, 84);
  ctx.quadraticCurveTo(12, 74, 20, 44);
  ctx.quadraticCurveTo(36, 6, 30, -46);
  ctx.quadraticCurveTo(0, -60, -30, -46);
  ctx.closePath(); ctx.fill();
  // Cream cheatline + mail roundel.
  ctx.fillStyle = '#f3e9d2';
  ctx.fillRect(-31, 8, 62, 9);
  ctx.fillStyle = '#173a5e';
  ctx.beginPath(); ctx.arc(0, 34, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 39);
  // Cabin glass with the pilot's silhouette and a warm lamp.
  ctx.fillStyle = '#bfe6f5';
  ctx.beginPath();
  ctx.moveTo(-24, -44);
  ctx.quadraticCurveTo(0, -58, 24, -44);
  ctx.lineTo(20, -16); ctx.lineTo(-20, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(20,34,54,0.85)';
  ctx.beginPath(); ctx.arc(0, -30, 9, 0, 6.29); ctx.fill();
  ctx.fillRect(-8, -24, 16, 10);
  ctx.fillStyle = 'rgba(255,205,110,0.5)';
  ctx.beginPath(); ctx.arc(13, -22, 5, 0, 6.29); ctx.fill();
  // Tailplane + fin.
  ctx.fillStyle = '#c22e2e';
  ctx.beginPath();
  ctx.moveTo(-74, 66); ctx.lineTo(74, 66); ctx.lineTo(66, 80); ctx.lineTo(-66, 80);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.moveTo(-7, 44); ctx.lineTo(7, 44); ctx.lineTo(5, 86); ctx.lineTo(-5, 86);
  ctx.closePath(); ctx.fill();
  // Skis on their legs.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, 40); ctx.lineTo(-34, 78);
  ctx.moveTo(20, 40); ctx.lineTo(34, 78);
  ctx.stroke();
  ctx.fillStyle = '#565e6e';
  ctx.fillRect(-52, 78, 38, 6);
  ctx.fillRect(14, 78, 38, 6);
  // Propeller blur disc ahead of the cowling.
  ctx.fillStyle = 'rgba(220,232,245,0.16)';
  ctx.beginPath(); ctx.ellipse(0, -52, 58, 13, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -52, 58, 13, 0, 0, 6.29); ctx.stroke();
  // Navigation lights: red left, green right, white tail strobe.
  const blink = Math.sin(S.t * 5.2) > 0.55;
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath(); ctx.arc(-170, -27, 5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3dff8e';
  ctx.beginPath(); ctx.arc(170, -27, 5, 0, 6.29); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 86, 4.5, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawPuffs(cam) {
  for (const p of S.puffs) {
    const pr = project(cam, p.x, p.y, p.z);
    if (!pr) continue;
    ctx.fillStyle = `rgba(205,220,238,${(0.20 * (1 - p.life / 1.15)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, p.s * pr.s * 2.4, 0, 6.29);
    ctx.fill();
  }
}

function drawSnow() {
  const m = MISSIONS[S.mission];
  const density = m && m.wind ? 1 : 0.45;
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  for (const flake of S.snow) {
    if (flake.s / 2.8 > density) continue;
    const x = (flake.x + S.t * (14 + flake.s * 22) + Math.sin(S.t + flake.drift) * 16) % W;
    const y = (flake.y + S.t * (26 + flake.s * 40)) % H;
    ctx.beginPath();
    ctx.arc(x, y, flake.s, 0, 6.29);
    ctx.fill();
  }
}

// ---------- HUD ----------
function tape(x, y, wdt, hgt, value, label, unit, step, fmt) {
  ctx.fillStyle = 'rgba(6,18,36,0.62)';
  ctx.strokeStyle = 'rgba(110,220,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 9); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 22, wdt - 6, hgt - 46); ctx.clip();
  ctx.fillStyle = 'rgba(160,225,255,0.9)';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    const yy = y + hgt / 2 - (v - value) * (hgt / (step * 7));
    ctx.fillRect(x + wdt / 2 - 13, yy, 26, 1.6);
    ctx.fillText(fmt(v), x + wdt / 2, yy - 5);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + hgt / 2 - 8); ctx.lineTo(x + 13, y + hgt / 2); ctx.lineTo(x + 2, y + hgt / 2 + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfeeff';
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + wdt / 2, y + 16);
  ctx.font = '800 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${fmt(Math.round(value))} ${unit}`, x + wdt / 2, y + hgt - 8);
}

function drawHUD(cam) {
  const alt = Math.max(0, plane.y * 3);
  const spd = plane.speed * 3.1;
  tape(26, H * 0.30, 96, 300, alt, 'ALTITUDE', 'm', 50, (v) => `${v}`);
  tape(W - 122, H * 0.30, 96, 300, spd, 'AIRSPEED', 'km/h', 20, (v) => `${v}`);

  // Heading compass strip across the top.
  const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = 'rgba(6,18,36,0.62)';
  ctx.strokeStyle = 'rgba(110,220,255,0.55)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 230, 18, 460, 44, 10); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.rect(W / 2 - 222, 20, 444, 40); ctx.clip();
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -90; d <= 90; d += 15) {
    const deg = ((Math.round((hdg + d) / 15) * 15) % 360 + 360) % 360;
    const xx = W / 2 + (deg - hdg > 180 ? deg - hdg - 360 : deg - hdg < -180 ? deg - hdg + 360 : deg - hdg) * 2.4;
    ctx.fillStyle = names[deg] ? '#ffd166' : 'rgba(180,230,255,0.85)';
    ctx.fillText(names[deg] || `${deg}`, xx, 46);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 64); ctx.lineTo(W / 2 + 8, 64); ctx.lineTo(W / 2, 76);
  ctx.closePath(); ctx.fill();

  // Mission card, score, fuel.
  const m = MISSIONS[S.mission];
  ctx.fillStyle = 'rgba(6,18,36,0.66)';
  ctx.strokeStyle = 'rgba(255,209,102,0.6)';
  ctx.beginPath(); ctx.roundRect(26, 18, 348, 92, 12); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 19px Georgia, serif';
  ctx.fillText(`Leg ${S.mission + 1}/8 · ${m.title}`, 44, 48);
  ctx.fillStyle = '#dcefff';
  ctx.font = '500 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(m.brief, 44, 72);
  const done = S.targets.filter((t) => t.done).length;
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Targets ${done}/${S.targets.length}   Score ${S.score}`, 44, 96);

  ctx.fillStyle = 'rgba(6,18,36,0.66)';
  ctx.strokeStyle = 'rgba(110,220,255,0.55)';
  ctx.beginPath(); ctx.roundRect(W - 250, 18, 224, 66, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#cfeeff';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('FUEL', W - 232, 42);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(W - 232, 52, 188, 13);
  ctx.fillStyle = S.fuel < 22 ? '#ff5d5d' : '#ffb347';
  ctx.fillRect(W - 232, 52, 188 * (S.fuel / 100), 13);
  ctx.fillStyle = '#cfeeff';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`THROTTLE ${Math.round(plane.throttle * 100)}%  ·  SHIFT/CTRL`, W - 232, 80);

  // Target marker + off-screen arrow.
  const t = nextTarget();
  if (t) {
    const p = project(cam, t.x, t.type === 'drop' ? 26 : t.y, t.z);
    const dist = Math.max(0, Math.round(Math.hypot(plane.x - t.x, plane.z - t.z)));
    if (p && p.x > 60 && p.x < W - 60 && p.y > 90 && p.y < H - 60) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30); ctx.lineTo(p.x + 11, p.y - 16); ctx.lineTo(p.x - 11, p.y - 16);
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${dist} m`, p.x, p.y - 40);
    } else {
      const ang = Math.atan2(t.x - plane.x, t.z - plane.z) - plane.heading;
      const ax = W / 2 + Math.sin(ang) * 330;
      const ay = H * 0.42 - Math.cos(ang) * 190;
      ctx.save();
      ctx.translate(clamp(ax, 90, W - 90), clamp(ay, 110, H - 130));
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '800 16px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${dist} m`, clamp(ax, 90, W - 90), clamp(ay, 110, H - 130) + 38);
    }
  }

  if (plane.speed < 27 && S.mode === 'fly') {
    ctx.fillStyle = Math.sin(S.t * 9) > 0 ? '#ff5d5d' : 'rgba(255,93,93,0.35)';
    ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN', W / 2, H * 0.24);
  }
  if (S.msgT > 0 && S.msg) {
    ctx.fillStyle = 'rgba(6,18,36,0.72)';
    const wdt = ctx.measureText(S.msg).width;
    ctx.font = '700 21px "Segoe UI", Arial, sans-serif';
    const tw = ctx.measureText(S.msg).width + 52;
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, H - 92, tw, 46, 12); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.fillText(S.msg, W / 2, H - 62);
    void wdt;
  }
  ctx.fillStyle = 'rgba(200,230,255,0.75)';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Arrows/WASD fly · mouse steers · SPACE drop · C cockpit · P pause · R retry · M mute', 26, H - 18);
}

function drawCockpit() {
  // Windshield frame, glareshield and a lit instrument panel.
  ctx.fillStyle = '#141a26';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.52);
  ctx.quadraticCurveTo(W * 0.22, H * 0.66, W * 0.5, H * 0.68);
  ctx.quadraticCurveTo(W * 0.78, H * 0.66, W, H * 0.52);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d2536';
  ctx.fillRect(0, 0, 54, H);
  ctx.fillRect(W - 54, 0, 54, H);
  ctx.fillRect(0, 0, W, 40);
  ctx.fillRect(W / 2 - 13, 0, 26, H * 0.30);
  // Red nose cowling ahead.
  ctx.fillStyle = '#b02a28';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 120, H * 0.68);
  ctx.quadraticCurveTo(W / 2, H * 0.56, W / 2 + 120, H * 0.68);
  ctx.lineTo(W / 2 + 90, H * 0.74); ctx.lineTo(W / 2 - 90, H * 0.74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(220,232,245,0.15)';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.60, 105, 20, 0, 0, 6.29); ctx.fill();

  const gauges = [
    { x: W * 0.30, label: 'ALT m', val: Math.max(0, plane.y * 3), max: 960 },
    { x: W * 0.42, label: 'SPEED', val: plane.speed * 3.1, max: 270 },
    { x: W * 0.58, label: 'RPM', val: plane.throttle * 2400, max: 2400 },
    { x: W * 0.70, label: 'FUEL', val: S.fuel, max: 100 },
  ];
  for (const gdef of gauges) {
    const gx = gdef.x, gy = H * 0.845, r = 62;
    ctx.fillStyle = '#0a101d';
    ctx.strokeStyle = '#8a6a35';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, 6.29); ctx.fill(); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(220,240,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * (r - 12), gy + Math.sin(a) * (r - 12));
      ctx.lineTo(gx + Math.cos(a) * (r - 4), gy + Math.sin(a) * (r - 4));
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(gdef.val / gdef.max, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * (r - 16), gy + Math.sin(na) * (r - 16));
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(gdef.label, gx, gy + 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${Math.round(gdef.val)}`, gx, gy + 54);
  }
  // Artificial horizon in the middle.
  const hx = W / 2, hy = H * 0.845, hr = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.29); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-plane.roll);
  ctx.fillStyle = '#2a5d8f';
  ctx.fillRect(-hr, -hr + plane.pitch * 90, hr * 2, hr);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(-hr, plane.pitch * 90, hr * 2, hr);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-hr, plane.pitch * 90 - 2, hr * 2, 4);
  ctx.restore();
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 8);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy);
  ctx.stroke();
  // Yoke.
  ctx.strokeStyle = '#0a0e16';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(W / 2, H * 1.02, 118, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // A paper route chart clipped to the panel, and the mail sack beside it.
  ctx.fillStyle = '#efe3c2';
  ctx.fillRect(W * 0.115, H * 0.745, 118, 128);
  ctx.strokeStyle = '#b39b62';
  ctx.strokeRect(W * 0.115, H * 0.745, 118, 128);
  ctx.strokeStyle = '#4a7ca8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const zz = i / 20 * 10200;
    const xx = W * 0.115 + 59 + channelCenter(zz) * 0.055;
    const yy = H * 0.745 + 118 - i * 5.6;
    if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#c22e2e';
  for (const v of VILLAGES) {
    ctx.beginPath();
    ctx.arc(W * 0.115 + 59 + channelCenter(v.z) * 0.055, H * 0.745 + 118 - (v.z / 10200) * 112, 3.4, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = '#6b5636';
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('FJORD ROUTE', W * 0.115 + 59, H * 0.745 + 16);
}

// ---------- overlays ----------
function panel(x, y, wdt, hgt) {
  ctx.fillStyle = 'rgba(5,14,32,0.82)';
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 18); ctx.fill(); ctx.stroke();
}
function drawMenu() {
  panel(W / 2 - 360, 128, 720, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 74px Georgia, serif';
  ctx.fillText('AURORA POST', W / 2, 232);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'italic 600 23px Georgia, serif';
  ctx.fillText('the polar night mail run', W / 2, 272);
  ctx.fillStyle = '#dcefff';
  ctx.font = '500 18px "Segoe UI", Arial, sans-serif';
  const lines = [
    'Eight legs up a moonlit fjord in a little red ski-plane:',
    'thread the gold rings, drop parcels on village greens,',
    'squeeze the gorge, ride the snow squall, and land on the ice.',
    '',
    'Arrows / WASD — pitch & roll      SHIFT / CTRL — throttle',
    'Mouse — steer      SPACE — drop parcel      C — cockpit',
    'P — pause      R — retry leg      M — mute',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 322 + i * 30));
  const pulse = 0.72 + Math.sin(S.t * 3.4) * 0.28;
  ctx.fillStyle = `rgba(255,209,102,${pulse.toFixed(2)})`;
  ctx.font = '900 27px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, 566);
}
function drawPause() {
  panel(W / 2 - 240, H / 2 - 110, 480, 220);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 34);
  ctx.fillStyle = '#dcefff';
  ctx.font = '500 19px "Segoe UI", Arial, sans-serif';
  ctx.fillText('The aurora waits. Press P to fly on.', W / 2, H / 2 + 14);
  ctx.fillText('C cockpit · R retry leg · M mute', W / 2, H / 2 + 50);
}
function drawEnd() {
  panel(W / 2 - 380, 150, 760, 430);
  ctx.textAlign = 'center';
  if (S.mode === 'done') {
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 56px Georgia, serif';
    ctx.fillText('MAIL DELIVERED', W / 2, 238);
    ctx.fillStyle = '#9fe8ff';
    ctx.font = 'italic 600 24px Georgia, serif';
    ctx.fillText('Every letter home before the long night ends.', W / 2, 282);
    ctx.fillStyle = '#dcefff';
    ctx.font = '600 23px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Final score  ${S.score}`, W / 2, 348);
    ctx.fillText(`Parcels delivered  ${S.parcels}      Fuel left  ${Math.round(S.fuel)}%`, W / 2, 392);
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 30px Georgia, serif';
    ctx.fillText(S.grade, W / 2, 452);
  } else {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('DOWN IN THE FJORD', W / 2, 238);
    ctx.fillStyle = '#dcefff';
    ctx.font = '500 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(S.msg, W / 2, 292);
    ctx.fillText(`Leg ${S.mission + 1} of 8 · Score ${S.score}`, W / 2, 348);
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 528);
}
function drawRouteMap() {
  // Full-screen chart used by the fourth screenshot and the M-key… no, the
  // chart lives on the panel; this is the post-flight route recap.
  ctx.fillStyle = 'rgba(4,10,26,0.88)';
  ctx.fillRect(0, 0, W, H);
  panel(150, 56, W - 300, H - 112);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText('THE FJORD ROUTE', W / 2, 122);
  ctx.strokeStyle = 'rgba(120,200,240,0.35)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const zz = i / 60 * 10400;
    const xx = W / 2 + channelCenter(zz) * 0.62;
    const yy = H - 130 - (zz / 10400) * (H - 300);
    if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const zz = i / 60 * 10400;
    const xx = W / 2 + channelCenter(zz) * 0.62;
    const yy = H - 130 - (zz / 10400) * (H - 300);
    if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 19px Georgia, serif';
  for (const v of VILLAGES) {
    const xx = W / 2 + channelCenter(v.z) * 0.62;
    const yy = H - 130 - (v.z / 10400) * (H - 300);
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath(); ctx.arc(xx, yy, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = v.side < 0 ? 'right' : 'left';
    ctx.fillText(v.name, xx + v.side * 18, yy + 6);
  }
  const sx = W / 2 + channelCenter(STRIP.z) * 0.62;
  const sy = H - 130 - (STRIP.z / 10400) * (H - 300);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - 4, sy - 16, 8, 32);
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'left';
  ctx.fillText('Ice strip', sx + 16, sy + 6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fe8ff';
  ctx.font = 'italic 600 20px Georgia, serif';
  ctx.fillText('Havna to Isbre, under the green fire', W / 2, H - 84);
}

// ---------- frame ----------
function render() {
  ctx.save();
  if (S.shake > 0.01) {
    ctx.translate((rng() - 0.5) * S.shake * 14, (rng() - 0.5) * S.shake * 10);
  }
  const cam = camera();
  drawSky();
  drawTerrain(cam);
  drawStrip(cam);
  drawPinesAndCabins(cam);
  drawTargets(cam);
  drawPuffs(cam);
  if (S.view === 'chase' && S.mode !== 'crash') drawPlaneChase();
  if (S.view === 'cockpit') drawCockpit();
  drawSnow();
  ctx.restore();
  if (S.mode === 'fly' || S.mode === 'pause') drawHUD(cam);
  if (S.mode === 'menu') { drawHUD(cam); drawMenu(); }
  if (S.mode === 'pause') drawPause();
  if (S.mode === 'done' || S.mode === 'crash') drawEnd();
  if (S.showMap) drawRouteMap();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|cockpit|landing|map) ----------
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  S.t = 7.3;
  if (shot === 'cover') {
    S.mode = 'fly'; S.view = 'chase';
    startMission(0);
    plane.z = 838; plane.x = channelCenter(838) - 10; plane.y = 74;
    plane.roll = 0.34; plane.pitch = 0.06; plane.speed = 57; plane.throttle = 0.74;
    S.msg = ''; S.msgT = 0;
  } else if (shot === 'cockpit') {
    S.mode = 'fly'; S.view = 'cockpit';
    startMission(2);
    plane.z = 3980; plane.x = channelCenter(3980) + 10; plane.y = 118;
    plane.roll = -0.22; plane.pitch = 0.10; plane.speed = 61; plane.throttle = 0.8;
    S.msg = ''; S.msgT = 0;
  } else if (shot === 'landing') {
    S.mode = 'fly'; S.view = 'chase';
    startMission(7);
    plane.z = STRIP.z - 560; plane.x = STRIP.x + 6; plane.y = 30;
    plane.roll = 0.05; plane.pitch = -0.10; plane.speed = 39; plane.throttle = 0.34;
    S.msg = ''; S.msgT = 0;
  } else if (shot === 'map') {
    S.mode = 'fly'; S.view = 'chase';
    startMission(4);
    plane.z = 6400; plane.x = channelCenter(6400); plane.y = 92;
    S.showMap = true;
    S.msg = ''; S.msgT = 0;
  }
  render();
} else {
  startMission(0);
  S.mode = 'menu';
  requestAnimationFrame(frame);
}
