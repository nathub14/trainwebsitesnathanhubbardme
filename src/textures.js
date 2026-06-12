import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

// Seeded PRNG so renders are stable between reloads.
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------------- walnut panelling ---------------- */
export function woodTextures({ hue = 22, sat = 38, light = 22, contrast = 1 } = {}) {
  const W = 1024, H = 1024;
  const [c, x] = canvas(W, H);
  const r = rng(41);

  x.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
  x.fillRect(0, 0, W, H);

  // broad tonal bands (planks of slightly different cut)
  for (let i = 0; i < 7; i++) {
    const bx = (i / 7) * W;
    x.fillStyle = `hsla(${hue + r() * 8 - 4}, ${sat}%, ${light + (r() * 7 - 3.5) * contrast}%, 0.55)`;
    x.fillRect(bx, 0, W / 7 + 1, H);
  }

  // grain streaks
  for (let i = 0; i < 900; i++) {
    const gx = r() * W;
    const len = 80 + r() * 700;
    const gy = r() * H;
    const lum = light + (r() * 22 - 11) * contrast;
    x.strokeStyle = `hsla(${hue + r() * 10 - 5}, ${sat + r() * 10 - 5}%, ${lum}%, ${0.05 + r() * 0.1})`;
    x.lineWidth = 0.6 + r() * 2.2;
    x.beginPath();
    const wob = 3 + r() * 9;
    x.moveTo(gx, gy);
    for (let yy = 0; yy < len; yy += 14) {
      x.lineTo(gx + Math.sin((gy + yy) * 0.02 + i) * wob, gy + yy);
    }
    x.stroke();
  }

  // occasional dark figure lines
  for (let i = 0; i < 60; i++) {
    const gx = r() * W, gy = r() * H, len = 200 + r() * 600;
    x.strokeStyle = `hsla(${hue}, ${sat + 10}%, ${light - 12}%, ${0.12 + r() * 0.12})`;
    x.lineWidth = 0.5 + r();
    x.beginPath();
    x.moveTo(gx, gy);
    for (let yy = 0; yy < len; yy += 10) {
      x.lineTo(gx + Math.sin((gy + yy) * 0.013 + i * 2) * 6, gy + yy);
    }
    x.stroke();
  }

  const map = tex(c);

  // roughness: varnished wood — low-ish with streaky variation
  const [rc, rx] = canvas(512, 512);
  const rr = rng(99);
  rx.fillStyle = '#6e6e6e';
  rx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) {
    const v = 90 + rr() * 70;
    rx.strokeStyle = `rgba(${v},${v},${v},${0.1 + rr() * 0.15})`;
    rx.lineWidth = 1 + rr() * 3;
    const gx = rr() * 512, gy = rr() * 512;
    rx.beginPath(); rx.moveTo(gx, gy); rx.lineTo(gx + rr() * 8 - 4, gy + 60 + rr() * 200); rx.stroke();
  }
  const rough = tex(rc, { srgb: false });

  return { map, rough };
}

/* ---------------- velvet upholstery ---------------- */
export function velvetTexture(base = '#274635') {
  const [c, x] = canvas(512, 512);
  const r = rng(7);
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  const img = x.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 22;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  return tex(c, { repeat: [2, 2] });
}

/* ---------------- carpet runner ---------------- */
export function carpetTexture() {
  const W = 512, H = 1024;
  const [c, x] = canvas(W, H);
  const r = rng(13);
  x.fillStyle = '#3a1a1c';
  x.fillRect(0, 0, W, H);
  // weave noise
  const img = x.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 30;
    d[i] += n; d[i + 1] += n * 0.8; d[i + 2] += n * 0.8;
  }
  x.putImageData(img, 0, 0);
  // border lines along runner
  x.fillStyle = 'rgba(176,138,80,0.5)';
  x.fillRect(26, 0, 5, H);
  x.fillRect(W - 31, 0, 5, H);
  x.fillStyle = 'rgba(176,138,80,0.28)';
  x.fillRect(44, 0, 2, H);
  x.fillRect(W - 46, 0, 2, H);
  // diamond motif column
  x.fillStyle = 'rgba(150,60,52,0.22)';
  for (let yy = 40; yy < H; yy += 110) {
    x.save();
    x.translate(W / 2, yy);
    x.rotate(Math.PI / 4);
    x.fillRect(-16, -16, 32, 32);
    x.restore();
  }
  return tex(c, { repeat: [1, 6] });
}

/* ---------------- painted ceiling ---------------- */
export function plasterTexture(base = '#d8cdb4') {
  const [c, x] = canvas(256, 256);
  const r = rng(23);
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  const img = x.getImageData(0, 0, 256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 9;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  return tex(c, { repeat: [4, 4] });
}

/* ---------------- vintage destination poster ---------------- */
export function posterTexture({ title, subtitle, sky = ['#f2c478', '#7e9bb4'], peak = '#42536b', accent = '#b5563e' }) {
  const W = 512, H = 768;
  const [c, x] = canvas(W, H);
  const r = rng(title.length * 31);

  // paper
  x.fillStyle = '#e7dcc3';
  x.fillRect(0, 0, W, H);

  // image plate area
  const px = 42, py = 64, pw = W - 84, ph = 470;
  const g = x.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, sky[1]);
  g.addColorStop(1, sky[0]);
  x.fillStyle = g;
  x.fillRect(px, py, pw, ph);

  // sun
  x.fillStyle = 'rgba(248, 226, 178, 0.95)';
  x.beginPath();
  x.arc(px + pw * 0.68, py + ph * 0.3, 36, 0, Math.PI * 2);
  x.fill();

  // mountain layers (flat, screenprint style)
  const layer = (yBase, amp, color) => {
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(px, py + ph);
    x.lineTo(px, yBase + amp);
    let up = true;
    for (let xx = px; xx <= px + pw; xx += pw / (4 + Math.floor(r() * 3))) {
      x.lineTo(xx + (r() * 40 - 20), yBase + (up ? -amp : amp * 0.4) * (0.6 + r() * 0.8));
      up = !up;
    }
    x.lineTo(px + pw, py + ph);
    x.closePath();
    x.fill();
  };
  layer(py + ph * 0.52, 110, peak);
  layer(py + ph * 0.68, 80, shade(peak, -18));
  layer(py + ph * 0.85, 50, shade(peak, -34));

  // snow caps: simple light triangles over first ridge
  x.fillStyle = 'rgba(240,238,228,0.85)';
  for (let i = 0; i < 3; i++) {
    const sx = px + pw * (0.18 + i * 0.28) + r() * 24;
    const sy = py + ph * 0.45 - r() * 50;
    x.beginPath();
    x.moveTo(sx, sy);
    x.lineTo(sx - 26, sy + 38);
    x.lineTo(sx + 26, sy + 38);
    x.closePath();
    x.fill();
  }

  // accent band
  x.fillStyle = accent;
  x.fillRect(px, py + ph - 26, pw, 26);

  // type
  x.fillStyle = '#2c2417';
  x.textAlign = 'center';
  x.font = '600 64px Cormorant Garamond, serif';
  x.fillText(title.toUpperCase(), W / 2, py + ph + 84);
  x.font = '300 22px Jost, sans-serif';
  x.fillStyle = '#6b5d43';
  const sub = subtitle.toUpperCase().split('').join(' ');
  x.fillText(sub, W / 2, py + ph + 124);

  // thin frame rule
  x.strokeStyle = '#8d7a55';
  x.lineWidth = 2;
  x.strokeRect(px - 8, py - 8, pw + 16, ph + 16);

  // paper grain
  const img = x.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 10;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);

  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

/* ---------------- route map panel ---------------- */
export function routeMapTexture() {
  const W = 1024, H = 384;
  const [c, x] = canvas(W, H);
  x.fillStyle = '#16130e';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(201,165,102,0.8)';
  x.lineWidth = 3;
  x.strokeRect(14, 14, W - 28, H - 28);

  x.fillStyle = '#c9a566';
  x.textAlign = 'center';
  x.font = '500 34px Jost, sans-serif';
  x.fillText('T H E   A L P I N E   L I N E', W / 2, 84);

  // the line
  x.strokeStyle = '#c9a566';
  x.lineWidth = 4;
  x.beginPath(); x.moveTo(140, 210); x.lineTo(W - 140, 210); x.stroke();

  const stops = ['VALLEY', 'GALLERY', 'THE PASS'];
  stops.forEach((s, i) => {
    const sx = 140 + (i / (stops.length - 1)) * (W - 280);
    x.beginPath();
    x.arc(sx, 210, 12, 0, Math.PI * 2);
    x.fillStyle = i === 2 ? '#c9a566' : '#16130e';
    x.fill();
    x.lineWidth = 3;
    x.stroke();
    x.fillStyle = '#d8c39a';
    x.font = '300 24px Jost, sans-serif';
    x.fillText(s, sx, 280);
  });
  x.fillStyle = '#8a744f';
  x.font = 'italic 500 24px Cormorant Garamond, serif';
  x.fillText('you are nearly there', W / 2, 336);

  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------------- postcard ---------------- */
export function postcardTexture() {
  const W = 512, H = 352;
  const [c, x] = canvas(W, H);
  x.fillStyle = '#ede4cd';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(140,118,80,0.7)';
  x.lineWidth = 2;
  x.strokeRect(8, 8, W - 16, H - 16);

  // divider + stamp
  x.beginPath(); x.moveTo(W / 2, 30); x.lineTo(W / 2, H - 30);
  x.strokeStyle = 'rgba(140,118,80,0.55)'; x.stroke();
  x.strokeStyle = '#a3552f';
  x.strokeRect(W - 96, 28, 64, 76);
  x.fillStyle = '#c9a566';
  x.fillRect(W - 90, 34, 52, 64);
  x.fillStyle = '#7a4a2e';
  x.beginPath();
  x.moveTo(W - 86, 90); x.lineTo(W - 64, 52); x.lineTo(W - 50, 74);
  x.lineTo(W - 44, 62) ; x.lineTo(W - 40, 90);
  x.closePath(); x.fill();

  // address lines
  x.strokeStyle = 'rgba(90,76,52,0.6)';
  for (let i = 0; i < 3; i++) {
    x.beginPath();
    x.moveTo(W / 2 + 24, 160 + i * 44);
    x.lineTo(W - 36, 160 + i * 44);
    x.stroke();
  }

  // handwriting on the left
  x.fillStyle = '#41566b';
  x.font = 'italic 500 26px Cormorant Garamond, serif';
  x.fillText('Greetings from', 36, 80);
  x.font = 'italic 600 38px Cormorant Garamond, serif';
  x.fillText('the Alpine Line', 36, 122);
  x.font = 'italic 500 21px Cormorant Garamond, serif';
  x.fillStyle = '#5b6e80';
  x.fillText('— wish you were aboard.', 36, 170);
  x.fillText('n.', 36, 290);

  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------------- train ticket ---------------- */
export function ticketTexture() {
  const W = 512, H = 256;
  const [c, x] = canvas(W, H);
  x.fillStyle = '#ede3c9';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#b89d68';
  x.lineWidth = 3;
  x.strokeRect(10, 10, W - 20, H - 20);
  x.strokeStyle = 'rgba(184,157,104,0.6)';
  x.lineWidth = 1;
  x.strokeRect(16, 16, W - 32, H - 32);

  x.fillStyle = '#7a2f28';
  x.font = '500 22px Jost, sans-serif';
  x.textAlign = 'center';
  x.fillText('T H E   A L P I N E   L I N E', W / 2, 52);

  x.fillStyle = '#2c2417';
  x.font = '600 44px Cormorant Garamond, serif';
  x.fillText('Nathan Hubbard', W / 2, 116);

  x.font = '300 17px Jost, sans-serif';
  x.fillStyle = '#5d4f37';
  x.fillText('CARRIAGE 7  ·  SEAT 14A  ·  ONE WAY', W / 2, 156);
  x.fillText('VALLEY  —  PASS  —  BEYOND', W / 2, 186);

  // punched hole
  x.fillStyle = '#1a140d';
  x.beginPath();
  x.arc(40, H / 2, 9, 0, Math.PI * 2);
  x.fill();

  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
