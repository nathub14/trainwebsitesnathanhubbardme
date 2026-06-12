import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './textures.js';

// The world outside the windows. The carriage is static; the world slides past.
// Sun side is +x (screen right when looking down the carriage).

export const TRAIN_SPEED = 26; // m/s

// toward the sun: ahead-right, high enough that rays rake across seats and aisle
export const SUN_DIR = new THREE.Vector3(0.85, 0.62, -0.14).normalize();

export function buildSky(scene) {
  const geo = new THREE.SphereGeometry(900, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sunDir: { value: SUN_DIR.clone() },
      warmHorizon: { value: new THREE.Color('#ffc168') },
      coolHorizon: { value: new THREE.Color('#93a2b5') },
      mid: { value: new THREE.Color('#c4a486') },
      zenith: { value: new THREE.Color('#46627f') },
      sunCore: { value: new THREE.Color('#fff3d8') },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 sunDir, warmHorizon, coolHorizon, mid, zenith, sunCore;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        // horizon is golden toward the sun, dusty blue away from it
        vec2 d2 = normalize(vDir.xz);
        vec2 s2 = normalize(sunDir.xz);
        float az = dot(d2, s2) * 0.5 + 0.5;
        vec3 horizon = mix(coolHorizon, warmHorizon, pow(az, 1.6));
        // the warm band climbs higher on the sun side of the sky
        vec3 midC = mix(mid, warmHorizon * 0.92, pow(az, 2.0) * 0.65);
        vec3 col = mix(horizon, midC, smoothstep(0.0, 0.22 + 0.1 * az, h));
        col = mix(col, zenith, smoothstep(0.10, 0.5, h));
        float s = clamp(dot(vDir, sunDir), 0.0, 1.0);
        // wide warm glow + hot core
        col += sunCore * pow(s, 18.0) * 0.5;
        col += sunCore * pow(s, 180.0) * 2.4;
        col += sunCore * pow(s, 1200.0) * 6.0;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.position.y = -40;
  scene.add(sky);
  return sky;
}

export function buildSun(scene) {
  const sun = new THREE.DirectionalLight('#ffd398', 4.6);
  sun.position.copy(SUN_DIR).multiplyScalar(60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -16;
  sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 8;
  sun.shadow.camera.bottom = -8;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  // keep the shadow frustum centred on the camera as it walks the carriage
  return {
    light: sun,
    update(cameraZ) {
      sun.target.position.set(0, 1.2, cameraZ - 4);
      sun.position.copy(SUN_DIR).multiplyScalar(60).add(sun.target.position);
    },
  };
}

/* ---------- mountain ridges (vertex-coloured ribbons) ---------- */
function makeRidge({ dist, base, height, length, period, color, snowLine, snowColor, seed }) {
  const segs = Math.floor(length / 12);
  const pos = [];
  const col = [];
  const idx = [];
  const r = rng(seed);
  // harmonic set, periodic over `period` so the ribbon can wrap seamlessly
  const harm = [];
  const nH = 7;
  for (let i = 0; i < nH; i++) {
    harm.push({
      k: (i + 1) * (length / period),
      amp: height / Math.pow(i + 1, 0.9) * (0.55 + r() * 0.5),
      ph: r() * Math.PI * 2,
    });
  }
  const ridgeY = (z) => {
    let y = 0;
    for (const h of harm) y += Math.sin((z / length) * Math.PI * 2 * h.k + h.ph) * h.amp;
    return base + Math.abs(y) * 0.7 + y * 0.3;
  };

  const c = new THREE.Color(color);
  const sc = new THREE.Color(snowColor);
  const cBase = c.clone().multiplyScalar(0.55); // valleys read darker than crests
  for (let i = 0; i <= segs; i++) {
    const z = -length / 2 + (i / segs) * length;
    const y = ridgeY(z);
    pos.push(0, y, z, 0, -60, z);
    const t = THREE.MathUtils.smoothstep(y, snowLine, snowLine + height * 0.35);
    const jitter = 0.92 + r() * 0.16;
    const top = c.clone().lerp(sc, t).multiplyScalar(jitter);
    col.push(top.r, top.g, top.b, cBase.r, cBase.g, cBase.b);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.x = dist;
  return mesh;
}

export function buildScenery(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const movers = [];

  // --- far peaks: static, both sides ---
  for (const side of [1, -1]) {
    const far = makeRidge({
      dist: side * 750, base: 60, height: 150, length: 2600, period: 2600,
      color: '#8e8baa', snowLine: 120, snowColor: '#e8e3e6', seed: side > 0 ? 5 : 11,
    });
    group.add(far);
    const far2 = makeRidge({
      dist: side * 480, base: 30, height: 95, length: 2600, period: 2600,
      color: '#6f7390', snowLine: 80, snowColor: '#ddd8da', seed: side > 0 ? 21 : 31,
    });
    group.add(far2);
  }

  // --- mid hills: slow drift, periodic wrap; shade-side crests catch the sun ---
  for (const side of [1, -1]) {
    const mid = makeRidge({
      dist: side * 160, base: 4, height: 38, length: 3000, period: 600,
      color: side < 0 ? '#48553e' : '#3d4a3a',
      snowLine: side < 0 ? 34 : 999, snowColor: side < 0 ? '#6f7752' : '#fff',
      seed: side > 0 ? 43 : 57,
    });
    group.add(mid);
    movers.push({ obj: mid, factor: 0.18, wrap: 600 });
  }

  // --- embankment ground, UV-scrolled ---
  const groundTex = makeGroundTexture();
  for (const side of [1, -1]) {
    const t = groundTex.clone();
    t.needsUpdate = true;
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 1400, 1, 64),
      new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: 0.25 })
    );
    g.rotation.x = -Math.PI / 2;
    g.rotation.z = Math.PI / 2; // plane length along z
    g.position.set(side * 37, -1.6, -10);
    g.receiveShadow = false;
    group.add(g);
    movers.push({ tex: t, repeatsPerMeter: 35 / 1400 });
  }

  // --- pines: instanced, full-speed wrap; three stacked tiers read as fir ---
  const tier1 = new THREE.ConeGeometry(1.9, 3.4, 7); tier1.translate(0, 1.8, 0);
  const tier2 = new THREE.ConeGeometry(1.45, 3.0, 7); tier2.translate(0, 3.6, 0);
  const tier3 = new THREE.ConeGeometry(0.95, 2.6, 7); tier3.translate(0, 5.3, 0);
  const trunk = new THREE.CylinderGeometry(0.16, 0.2, 1.4, 5); trunk.translate(0, 0.7, 0);
  const pineGeo = mergeGeometries([tier1, tier2, tier3, trunk]);
  const pineMat = new THREE.MeshStandardMaterial({ color: '#15211a', roughness: 1, envMapIntensity: 0.25 });
  const COUNT = 240;
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, COUNT);
  const r = rng(77);
  const pineData = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < COUNT; i++) {
    // sparser and farther on the sun side so the light and the view get through
    const side = i % 4 === 0 ? 1 : -1;
    const px = side * (side > 0 ? 48 + r() * 45 : 18 + r() * 60);
    const pz = -450 + r() * 900;
    const s = side > 0 ? 0.5 + r() * 0.9 : 0.7 + r() * 1.4;
    pineData.push({ px, pz, s, ry: r() * Math.PI });
    m4.compose(
      new THREE.Vector3(px, -1.4, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * Math.PI, 0)),
      new THREE.Vector3(s, s, s)
    );
    pines.setMatrixAt(i, m4);
  }
  group.add(pines);
  movers.push({ pines, pineData });

  // --- ballast shoulder right under the windows ---
  const ballastTex = makeBallastTexture();
  for (const side of [1, -1]) {
    const t = ballastTex.clone();
    t.needsUpdate = true;
    const b = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1200),
      new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: 0.3 })
    );
    b.rotation.x = -Math.PI / 2;
    b.rotation.z = 0; // length along z via plane height
    b.position.set(side * 3.4, -1.05, -10);
    group.add(b);
    movers.push({ tex: t, repeatsPerMeter: 300 / 1200 });
  }

  // --- near scrub hedges: fast foreground interest in the lower window ---
  const scrubGeo = new THREE.SphereGeometry(1, 7, 5);
  scrubGeo.scale(1.6, 0.65, 1.1);
  const scrubMat = new THREE.MeshStandardMaterial({ color: '#1c2618', roughness: 1, envMapIntensity: 0.3 });
  const NS = 110;
  const scrub = new THREE.InstancedMesh(scrubGeo, scrubMat, NS);
  const scrubData = [];
  for (let i = 0; i < NS; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const px = side * (6.5 + r() * 5);
    const pz = -450 + r() * 900;
    const s = 0.5 + r() * 1.1;
    scrubData.push({ px, pz, s, ry: r() * Math.PI });
    m4.compose(
      new THREE.Vector3(px, -1.5, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * Math.PI, 0)),
      new THREE.Vector3(s, s, s)
    );
    scrub.setMatrixAt(i, m4);
  }
  group.add(scrub);
  movers.push({ pines: scrub, pineData: scrubData, yBase: -1.5 });

  // --- lineside fence posts ---
  const fenceGeo = new THREE.BoxGeometry(0.08, 1.1, 0.1);
  fenceGeo.translate(0, 0.55, 0);
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#383028', roughness: 1, envMapIntensity: 0.2 });
  const NF = 80;
  const fence = new THREE.InstancedMesh(fenceGeo, fenceMat, NF);
  const fenceData = [];
  for (let i = 0; i < NF; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const pz = -450 + (i >> 1) * 22.5 + r() * 3;
    fenceData.push({ px: side * 5.4, pz });
    m4.makeTranslation(side * 5.4, -1.5, pz);
    fence.setMatrixAt(i, m4);
  }
  group.add(fence);
  movers.push({ poles: fence, poleData: fenceData, yBase: -1.5 });

  // --- catenary poles: strong speed cue near track ---
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 7, 6);
  poleGeo.translate(0, 3.5, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.9, envMapIntensity: 0.25 });
  const NP = 30;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, NP);
  const poleData = [];
  for (let i = 0; i < NP; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const pz = -450 + i * 30;
    poleData.push({ px: side * 4.6, pz });
    m4.makeTranslation(side * 4.6, -1.4, pz);
    poles.setMatrixAt(i, m4);
  }
  group.add(poles);
  movers.push({ poles, poleData });

  function update(dt) {
    const d = TRAIN_SPEED * dt;
    for (const m of movers) {
      if (m.obj) {
        m.obj.position.z += d * m.factor;
        if (m.obj.position.z > m.wrap) m.obj.position.z -= m.wrap;
      } else if (m.tex) {
        m.tex.offset.y -= d * m.repeatsPerMeter;
      } else if (m.pines) {
        const yB = m.yBase ?? -1.4;
        for (let i = 0; i < m.pineData.length; i++) {
          const p = m.pineData[i];
          p.pz += d;
          if (p.pz > 450) p.pz -= 900;
          m4.compose(
            new THREE.Vector3(p.px, yB, p.pz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.ry, 0)),
            new THREE.Vector3(p.s, p.s, p.s)
          );
          m.pines.setMatrixAt(i, m4);
        }
        m.pines.instanceMatrix.needsUpdate = true;
      } else if (m.poles) {
        const yB = m.yBase ?? -1.4;
        for (let i = 0; i < m.poleData.length; i++) {
          const p = m.poleData[i];
          p.pz += d;
          if (p.pz > 450) p.pz -= 900;
          m4.makeTranslation(p.px, yB, p.pz);
          m.poles.setMatrixAt(i, m4);
        }
        m.poles.instanceMatrix.needsUpdate = true;
      }
    }
  }

  return { group, update };
}

function makeBallastTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  const r = rng(17);
  x.fillStyle = '#2e2a24';
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1500; i++) {
    const g = 30 + r() * 52;
    x.fillStyle = `rgb(${g},${g * 0.95},${g * 0.85})`;
    x.fillRect(r() * 128, r() * 128, 1 + r() * 2.4, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 300);
  return t;
}

function makeGroundTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const r = rng(3);
  x.fillStyle = '#262415';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const g = 26 + r() * 38;
    x.fillStyle = `rgba(${g + 10},${g + 4},${g * 0.65},${0.25 + r() * 0.4})`;
    x.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3);
  }
  // scrubby grass tufts
  for (let i = 0; i < 240; i++) {
    const g = 40 + r() * 36;
    x.fillStyle = `rgba(${g * 0.7},${g},${g * 0.45},${0.3 + r() * 0.3})`;
    x.beginPath();
    x.ellipse(r() * 256, r() * 256, 2 + r() * 7, 1 + r() * 4, r() * 3, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 120);
  return t;
}
