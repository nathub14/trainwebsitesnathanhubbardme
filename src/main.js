import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, Effect,
  BloomEffect, VignetteEffect, NoiseEffect, ChromaticAberrationEffect,
  ToneMappingEffect, ToneMappingMode, SMAAEffect, BlendFunction,
} from 'postprocessing';

// linear pre-tonemap exposure — one knob for the whole frame
class ExposureEffect extends Effect {
  constructor(exposure = 1) {
    super('ExposureEffect',
      'uniform float uExposure;' +
      'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {' +
      '  outputColor = vec4(inputColor.rgb * uExposure, inputColor.a);' +
      '}',
      { uniforms: new Map([['uExposure', new THREE.Uniform(exposure)]]) });
  }
}
import { buildCarriage } from './carriage.js';
import { buildSky, buildSun, buildScenery } from './scenery.js';

/* ---------------- renderer / scene ---------------- */
const renderer = new THREE.WebGLRenderer({
  antialias: false, stencil: false, depth: true, powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.classList.add('webgl');
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#ddc4a4', 160, 1500);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.05, 1200);

// faint warm bounce that follows the camera so near surfaces never go pure black
const bounce = new THREE.PointLight('#e8c9a0', 0.5, 3.2, 2);
scene.add(bounce);

// ambient light comes from our own dusk sky, not a studio HDRI
const pmrem = new THREE.PMREMGenerator(renderer);
{
  const envScene = new THREE.Scene();
  buildSky(envScene);
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(500, 500, 1, 24),
    new THREE.MeshBasicMaterial({ color: '#241c12' })
  );
  ground.position.y = -2;
  envScene.add(ground);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
}

/* ---------------- world ---------------- */
buildSky(scene);
const sun = buildSun(scene);
const scenery = buildScenery(scene);

// canvas textures (posters, ticket, postcard) need the display faces loaded
await Promise.race([
  Promise.all([
    document.fonts.load('600 64px "Cormorant Garamond"'),
    document.fonts.load('italic 600 38px "Cormorant Garamond"'),
    document.fonts.load('300 22px "Jost"'),
  ]),
  new Promise((r) => setTimeout(r, 1800)),
]);
const carriage = buildCarriage(scene);

// ?light=sun | lamps — isolate light sources while tuning
const lightMode = new URLSearchParams(location.search).get('light');
if (lightMode === 'sun') {
  carriage.lights.forEach((l) => (l.intensity = 0));
  carriage.hemi.intensity = 0;
  scene.environment = null;
} else if (lightMode === 'lamps') {
  sun.light.intensity = 0;
  carriage.hemi.intensity = 0;
  scene.environment = null;
}

/* ---------------- post ---------------- */
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, camera));
const bloom = new BloomEffect({
  mipmapBlur: true, intensity: 0.85, luminanceThreshold: 1.0, luminanceSmoothing: 0.25, radius: 0.72,
});
const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
const vignette = new VignetteEffect({ darkness: 0.52, offset: 0.26 });
const ca = new ChromaticAberrationEffect({
  offset: new THREE.Vector2(0.0006, 0.0003), radialModulation: true, modulationOffset: 0.5,
});
const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
noise.blendMode.opacity.value = 0.08;
const exposure = new ExposureEffect(1.45);
composer.addPass(new EffectPass(camera, new SMAAEffect(), bloom));
const finalPass = new EffectPass(camera, ca, exposure, tone, vignette, noise);
finalPass.dithering = true;
composer.addPass(finalPass);

// ?fx=raw (no composer, renderer ACES) | nobloom | nonoise — post isolation while tuning
const fxMode = new URLSearchParams(location.search).get('fx');
if (fxMode === 'nobloom') bloom.intensity = 0;
if (fxMode === 'nonoise') noise.blendMode.opacity.value = 0;
if (fxMode === 'raw') renderer.toneMapping = THREE.ACESFilmicToneMapping;

/* ---------------- camera rig: scroll -> walk the aisle ---------------- */
const PATH = { zStart: -0.55, zEnd: -16.55, y: 1.5, x: -0.13 };

// (progress, yaw, pitch) — positive yaw looks toward +x (the sun side)
const LOOK_KEYS = [
  [0.00, 0.07, -0.03],
  [0.06, 0.22, -0.04],   // glance right toward the posted ticket
  [0.12, 0.34, -0.05],

  [0.28, -0.04, -0.01],
  [0.44, -0.42, 0.04],   // poster, shade side
  [0.58, 0.40, 0.04],    // poster, sun side
  [0.74, 0.02, -0.02],
  [0.90, -0.36, -0.09],  // settle on the postcard bay: table low, window above
  [1.00, -0.44, -0.13],
];

function lookAtProgress(p) {
  let i = 0;
  while (i < LOOK_KEYS.length - 2 && LOOK_KEYS[i + 1][0] < p) i++;
  const a = LOOK_KEYS[i], b = LOOK_KEYS[i + 1];
  const t = THREE.MathUtils.smoothstep((p - a[0]) / Math.max(1e-5, b[0] - a[0]), 0, 1);
  return [THREE.MathUtils.lerp(a[1], b[1], t), THREE.MathUtils.lerp(a[2], b[2], t)];
}

let scrollProgress = 0;
let smoothProgress = 0;

function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  scrollProgress = max > 0 ? window.scrollY / max : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

/* mouse parallax */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
});

/* props respond to the pointer: glow on hover, act on click */
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let hovered = null;
window.addEventListener('pointermove', (e) => {
  pointerNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
});
function updateHover() {
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(carriage.interactives.map((i) => i.mesh), false);
  const hit = hits.length ? carriage.interactives.find((i) => i.mesh === hits[0].object) : null;
  if (hovered !== hit) {
    if (hovered) hovered.mesh.material.emissive.set(0x000000);
    hovered = hit;
    if (hovered) {
      hovered.mesh.material.emissive.set(0x33240f);
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = '';
    }
  }
}
window.addEventListener('click', () => {
  if (!hovered) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (hovered.action === 'work') window.scrollTo({ top: 0.46 * max, behavior: 'smooth' });
  if (hovered.action === 'about') window.scrollTo({ top: 0, behavior: 'smooth' });
  if (hovered.action === 'mail') window.location.href = 'mailto:hubbard_nathan@outlook.com';
});

/* ---------------- overlay sync ---------------- */
const stops = [...document.querySelectorAll('.stop')].map((el) => {
  const [a, b] = el.dataset.range.split(',').map(Number);
  return { el, a, b };
});
const navLinks = [...document.querySelectorAll('.route a')];
navLinks.forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const p = Number(link.dataset.target);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: p * max, behavior: 'smooth' });
  });
});

const trainDot = document.getElementById('train-dot');
const routeEl = document.querySelector('.route');

function updateOverlay(p) {
  // little brass train sliding along the route diagram
  const dots = routeEl.querySelectorAll('a .dot');
  if (dots.length >= 2) {
    const first = dots[0].getBoundingClientRect();
    const last = dots[dots.length - 1].getBoundingClientRect();
    const route = routeEl.getBoundingClientRect();
    const x = first.left - route.left + (last.left - first.left) * p;
    trainDot.style.left = `${x - 1}px`;
  }
  for (const s of stops) {
    const fadeIn = s.a <= 0 ? 1 : THREE.MathUtils.smoothstep(p, s.a, s.a + 0.05);
    const fadeOut = s.b >= 1 ? 1 : 1 - THREE.MathUtils.smoothstep(p, s.b - 0.05, s.b);
    const alpha = Math.min(fadeIn, fadeOut);
    s.el.style.opacity = alpha.toFixed(3);
    s.el.style.visibility = alpha > 0.01 ? 'visible' : 'hidden';
    s.el.style.transform = `translateY(calc(-50% + ${(1 - alpha) * 18}px))`;
  }
  let best = 0, bestD = 1e9;
  navLinks.forEach((l, i) => {
    const d = Math.abs(Number(l.dataset.target) - p);
    if (d < bestD) { bestD = d; best = i; }
  });
  navLinks.forEach((l, i) => l.classList.toggle('live', i === best));
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let rendered = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  smoothProgress += (scrollProgress - smoothProgress) * Math.min(1, dt * 4.5);
  const p = smoothProgress;

  const camZ = THREE.MathUtils.lerp(PATH.zStart, PATH.zEnd, p);

  // carriage sway: multi-frequency, very small
  const sw = reducedMotion ? 0 : 1;
  const swayX = sw * (Math.sin(t * 0.7) * 0.013 + Math.sin(t * 1.93) * 0.006);
  const swayY = sw * (Math.sin(t * 2.41) * 0.0045 + Math.sin(t * 3.67) * 0.002);
  const roll = sw * (Math.sin(t * 0.55) * 0.0045 + Math.sin(t * 1.31) * 0.0018);

  mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 5);
  mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 5);

  const [yaw0, pitch0] = lookAtProgress(p);
  const yaw = yaw0 + mouse.sx * 0.10;
  const pitch = pitch0 - mouse.sy * 0.06;

  camera.position.set(PATH.x + swayX, PATH.y + swayY, camZ);
  const dir = new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch)
  );
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(camera.position.clone().add(dir));

  bounce.position.set(camera.position.x, camera.position.y - 0.2, camera.position.z);
  updateHover();
  // trackside trees graze the sun: slow shimmer with occasional dips
  sun.light.intensity = 4.6 * (0.95
    + 0.035 * Math.sin(t * 2.1) * Math.sin(t * 0.83)
    + 0.015 * Math.sin(t * 6.7));
  sun.update(camZ);
  scenery.update(reducedMotion ? dt * 0.25 : dt);
  updateOverlay(p);

  if (fxMode === 'raw') renderer.render(scene, camera);
  else composer.render(dt);

  // lift the veil once the scene has actually drawn a few frames
  if (++rendered === 3) {
    document.getElementById('veil').classList.add('gone');
    document.body.classList.add('ready');
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

frame();
