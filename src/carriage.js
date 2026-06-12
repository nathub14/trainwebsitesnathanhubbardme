import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  woodTextures, velvetTexture, carpetTexture, plasterTexture,
  posterTexture, ticketTexture, postcardTexture, routeMapTexture,
} from './textures.js';
import { SUN_DIR } from './scenery.js';

// ---- layout constants (shared with the camera rig) ----
export const HALF_W = 1.42;          // inner wall x
export const CEIL = 2.5;
export const Z_FRONT = 0;
export const Z_REAR = -20;
export const BAY_PITCH = 2.5;
export const BAYS = 8;               // bay centres: -1.25 - 2.5k
export const SILL = 0.95;
export const HEAD = 2.0;
export const WIN_W = 1.6;

export const bayZ = (k) => -BAY_PITCH / 2 - BAY_PITCH * k;

export function buildCarriage(scene) {
  const g = new THREE.Group();
  scene.add(g);

  // ---------- materials ----------
  const wood = woodTextures({ hue: 21, sat: 36, light: 21 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: wood.map, roughnessMap: wood.rough, roughness: 0.55, envMapIntensity: 0.3,
  });
  // long-wall variant: tighter grain repeat so 20m of wall doesn't stretch one tile
  const wallMap = wood.map.clone(); wallMap.repeat.set(9, 1);
  const wallRough = wood.rough.clone(); wallRough.repeat.set(9, 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap, roughnessMap: wallRough, roughness: 0.55, envMapIntensity: 0.3,
    bumpMap: wallMap, bumpScale: 0.6,
  });
  const woodDarkTex = woodTextures({ hue: 18, sat: 34, light: 14 });
  const woodDarkMat = new THREE.MeshStandardMaterial({
    map: woodDarkTex.map, roughnessMap: woodDarkTex.rough, roughness: 0.5, envMapIntensity: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b48c4a', metalness: 1, roughness: 0.32, envMapIntensity: 1.2,
  });
  const velvetMat = new THREE.MeshPhysicalMaterial({
    map: velvetTexture('#1f3727'), roughness: 0.94,
    sheen: 0.5, sheenColor: new THREE.Color('#41684f'), sheenRoughness: 0.7,
    envMapIntensity: 0.05,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTexture('#c4b698'), roughness: 1, envMapIntensity: 0.12,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTexture(), roughness: 1, envMapIntensity: 0.05,
  });

  const LEN = Z_FRONT - Z_REAR;
  const ZC = (Z_FRONT + Z_REAR) / 2;
  const interactives = [];

  // rounded window frame: outer rounded rect minus inner rounded rect, thin extrude
  const roundedRect = (w, h, r) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  };
  const winH = HEAD - SILL;
  const frameShape = roundedRect(WIN_W + 0.1, winH + 0.1, 0.1);
  frameShape.holes.push(new THREE.Path(roundedRect(WIN_W - 0.06, winH - 0.06, 0.07).getPoints(12)));
  const windowFrameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.05, bevelEnabled: false });
  const windowFrameMat = new THREE.MeshStandardMaterial({
    color: '#473828', metalness: 0.15, roughness: 0.5, envMapIntensity: 0.4,
  });
  const glassGeo = new THREE.PlaneGeometry(WIN_W, winH);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.04,
    transparent: true, opacity: 0.045, envMapIntensity: 0.7, side: THREE.DoubleSide,
    depthWrite: false,
  });

  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const add = (mesh, x, y, z, { cast = false, receive = true } = {}) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    g.add(mesh);
    return mesh;
  };

  // ---------- floor ----------
  const floorWood = woodTextures({ hue: 24, sat: 32, light: 17 });
  floorWood.map.repeat.set(2, 10);
  floorWood.rough.repeat.set(2, 10);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorWood.map, roughnessMap: floorWood.rough, roughness: 0.6, envMapIntensity: 0.35,
  });
  add(box(HALF_W * 2 + 0.2, 0.1, LEN, floorMat), 0, -0.05, ZC);
  const carpet = add(box(1.06, 0.012, LEN - 0.4, carpetMat), 0, 0.006, ZC);
  carpet.receiveShadow = true;

  // ---------- side walls ----------
  for (const side of [1, -1]) {
    const wx = side * (HALF_W + 0.05);
    // dado below sill
    add(box(0.1, SILL, LEN, wallMat), wx, SILL / 2, ZC, { cast: true });
    // header above windows
    add(box(0.1, 0.35, LEN, wallMat), wx, HEAD + 0.175, ZC, { cast: true });
    // pillars between windows
    for (let k = 0; k <= BAYS; k++) {
      const pz = -BAY_PITCH * k;
      const pw = k === 0 || k === BAYS ? 0.9 : BAY_PITCH - WIN_W;
      add(box(0.12, HEAD - SILL, pw, woodMat), wx, (SILL + HEAD) / 2, pz, { cast: true });
    }
    // dado panelling: chair rail + vertical stiles every half bay
    add(box(0.04, 0.05, LEN, woodDarkMat), side * (HALF_W + 0.015), SILL - 0.13, ZC, { cast: true });
    add(box(0.04, 0.04, LEN, woodDarkMat), side * (HALF_W + 0.015), 0.12, ZC, { cast: true });
    for (let k = 0; k <= BAYS * 2; k++) {
      const sz = -k * (BAY_PITCH / 2);
      add(box(0.035, SILL - 0.32, 0.07, woodDarkMat), side * (HALF_W + 0.02), (SILL - 0.1) / 2 + 0.05, sz, { cast: true });
    }
    // window sills (small ledge)
    add(box(0.16, 0.05, LEN, woodDarkMat), side * (HALF_W - 0.0), SILL - 0.02, ZC, { cast: true });
    // rounded window frames + glass
    for (let k = 0; k < BAYS; k++) {
      const zc = bayZ(k);
      const frame = new THREE.Mesh(windowFrameGeo, windowFrameMat);
      frame.rotation.y = side * Math.PI / 2;
      frame.position.set(side * (HALF_W + 0.03), (SILL + HEAD) / 2, zc);
      frame.castShadow = true;
      g.add(frame);
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.rotation.y = side * Math.PI / 2;
      glass.position.set(side * (HALF_W + 0.05), (SILL + HEAD) / 2, zc);
      g.add(glass);
    }
    // luggage rack rails
    for (const off of [0.2, 0.4]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, LEN - 0.6, 8), brassMat);
      rail.rotation.x = Math.PI / 2;
      add(rail, side * (HALF_W - off), 2.18, ZC, { cast: false, receive: false });
    }
  }

  // ---------- ceiling: one smooth barrel cove ----------
  {
    // arc chord 2.94m, rise ~0.36m -> radius from sagitta formula
    const chord = HALF_W * 2 + 0.1, rise = 0.36;
    const R = (chord * chord / 4 + rise * rise) / (2 * rise);
    const half = Math.asin((chord / 2) / R);
    const cove = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, LEN, 48, 1, true, Math.PI - half, half * 2),
      plasterMat
    );
    cove.rotation.x = Math.PI / 2; // axis along z; arc sits over the top of the section
    cove.position.set(0, HEAD + 0.35 + rise - R, ZC);
    cove.material.side = THREE.BackSide;
    cove.receiveShadow = true;
    g.add(cove);
    // brass cornice strips to seat the cove on the walls
    for (const side of [1, -1]) {
      const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, LEN, 8), brassMat);
      strip.rotation.x = Math.PI / 2;
      add(strip, side * (HALF_W + 0.01), HEAD + 0.35, ZC, { receive: false });
    }
  }

  // ---------- end walls + doors ----------
  for (const [ez, face] of [[Z_FRONT + 0.06, -1], [Z_REAR - 0.06, 1]]) {
    add(box(HALF_W * 2 + 0.3, CEIL + 0.3, 0.12, woodDarkMat), 0, (CEIL + 0.3) / 2 - 0.1, ez, { cast: true });
    // door slab
    const door = add(box(0.85, 1.95, 0.05, woodMat), 0, 0.975, ez + face * 0.09, { cast: true });
    // door window: warm glow from the next carriage
    add(box(0.5, 0.6, 0.06, new THREE.MeshStandardMaterial({
      color: '#1a130b', emissive: '#ff9d4a', emissiveIntensity: 1.5, roughness: 0.4,
    })), 0, 1.45, ez + face * 0.12);
    // handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), brassMat);
    handle.rotation.z = Math.PI / 2;
    add(handle, 0.32, 1.0, ez + face * 0.13, { receive: false });
  }

  // ---------- seating bays ----------
  const capRailGeo = new RoundedBoxGeometry(0.94, 0.05, 0.08, 2, 0.02);
  // two cushions per bench, slightly proud, so the seat reads upholstered
  const seatCushionGeo = new RoundedBoxGeometry(0.44, 0.16, 0.6, 4, 0.06);
  const backCushionGeo = new RoundedBoxGeometry(0.44, 0.93, 0.17, 4, 0.06);
  const armrestGeo = new RoundedBoxGeometry(0.09, 0.07, 0.5, 2, 0.03);
  const plinthGeo = new THREE.BoxGeometry(0.9, 0.36, 0.58);
  const tableTopGeo = new RoundedBoxGeometry(0.8, 0.045, 0.68, 2, 0.02);
  const runnerGeo = new RoundedBoxGeometry(0.62, 0.008, 0.52, 2, 0.004);
  const linenMat = new THREE.MeshStandardMaterial({
    color: '#d3c9ae', roughness: 0.97, envMapIntensity: 0.12,
  });

  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: '#f6e3bd', emissive: '#ffb866', emissiveIntensity: 1.9, roughness: 0.8, envMapIntensity: 0.2,
  });

  const lampPositions = [];

  for (let k = 0; k < BAYS; k++) {
    const zc = bayZ(k);
    for (const side of [1, -1]) {
      const sx = side * 0.96;
      // two facing benches (the rear shade-side nook keeps only the far one,
      // so the postcard table stays open to the camera)
      for (const dir of [1, -1]) {
        if (k === 7 && side === -1 && dir === 1) continue;
        const benchZ = zc + dir * 0.93;
        // window + aisle cushions, seat and back
        for (const cx of [-0.235, 0.235]) {
          const seat = new THREE.Mesh(seatCushionGeo, velvetMat);
          add(seat, sx + cx, 0.45, benchZ, { cast: true });
          const back = new THREE.Mesh(backCushionGeo, velvetMat);
          back.rotation.x = dir * 0.1;
          add(back, sx + cx, 0.92, benchZ + dir * 0.26, { cast: true });
        }
        // wooden cap rail along the top of the backrest catches the light
        const cap = new THREE.Mesh(capRailGeo, woodDarkMat);
        cap.rotation.x = dir * 0.1;
        add(cap, sx, 1.40, benchZ + dir * 0.31, { cast: true, receive: false });
        const plinth = new THREE.Mesh(plinthGeo, woodDarkMat);
        add(plinth, sx, 0.18, benchZ, { cast: true });
        // aisle-end armrest with a brass nose
        const arm = new THREE.Mesh(armrestGeo, woodDarkMat);
        add(arm, sx - side * 0.5, 0.66, benchZ, { cast: true });
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), brassMat);
        add(nose, sx - side * 0.5, 0.66, benchZ + dir * 0.26, { receive: false });
        // armrest post
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.62, 8), woodDarkMat);
        add(post, sx - side * 0.5, 0.32, benchZ + dir * 0.2, { cast: true });
      }
      // table with a pressed linen runner
      const table = new THREE.Mesh(tableTopGeo, woodDarkMat);
      add(table, side * 1.0, 0.72, zc, { cast: true });
      const runner = new THREE.Mesh(runnerGeo, linenMat);
      add(runner, side * 1.02, 0.746, zc);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.7, 10), woodDarkMat);
      add(leg, side * 1.1, 0.36, zc, { cast: true });
      // table lamp by the window
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.17, 8), brassMat);
      add(stem, side * 1.26, 0.825, zc, { receive: false });
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.13, 12, 1, true), lampShadeMat);
      add(shade, side * 1.26, 0.97, zc, { receive: false });
      lampPositions.push(new THREE.Vector3(side * 1.26, 1.02, zc));
    }
  }

  // ---------- interior practicals ----------
  // the light lives in the lamps themselves: warm pools on every table
  const lights = [];
  for (const lp of lampPositions) {
    const pl = new THREE.PointLight('#ffc98c', 1.1, 2.9, 2);
    pl.position.copy(lp);
    g.add(pl);
    lights.push(pl);
  }
  // opal dome lights along the vault centre line: sparkle + even fill
  const domeMat = new THREE.MeshStandardMaterial({
    color: '#f3e6c8', emissive: '#ffd9a4', emissiveIntensity: 2.4, roughness: 0.6, envMapIntensity: 0.1,
  });
  const domeGeo = new THREE.SphereGeometry(0.085, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const collarGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.025, 18);
  for (let k = 0; k <= BAYS; k++) {
    const dz = k === BAYS ? Z_REAR + 0.6 : bayZ(k) - BAY_PITCH / 2; // between bays + one by the rear door
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.rotation.x = Math.PI; // hang downward
    dome.position.set(0, 2.69, dz); // vault apex is ~2.71
    g.add(dome);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(0, 2.7, dz);
    g.add(collar);
    const fill = new THREE.PointLight('#ffd9b0', 0.5, 5.0, 2);
    fill.position.set(0, 2.45, dz);
    g.add(fill);
    lights.push(fill);
  }
  // warm fill so shadows stay readable
  const hemi = new THREE.HemisphereLight('#e8d2ae', '#4a3826', 0.34);
  scene.add(hemi);

  // real lamp light at the two story tables (hero ticket, rear postcard)
  for (const [side, k] of [[1, 1], [-1, 7]]) {
    const lamp = new THREE.PointLight('#ffbe78', 1.5, 2.6, 2);
    lamp.position.set(side * 1.18, 1.12, bayZ(k));
    g.add(lamp);
    lights.push(lamp);
  }

  // soft warm glow at each end so the vestibules aren't black voids
  for (const [ez, inten] of [[Z_FRONT - 0.5, 2.6], [Z_REAR + 0.5, 0.5]]) {
    const end = new THREE.PointLight('#ffb46a', inten, 4.4, 2);
    end.position.set(0, 1.9, ez);
    g.add(end);
    lights.push(end);
  }

  // ---------- posters (the gallery) ----------
  const posters = [
    { side: -1, k: 3, title: 'Halftone', subtitle: 'editorial engine', peak: '#42536b', accent: '#b5563e' },
    { side: 1, k: 4, title: 'Waypoint', subtitle: 'travel journal', peak: '#4b5a48', accent: '#a8682f' },
    { side: -1, k: 5, title: 'The Line', subtitle: 'you are here', peak: '#5b4a5e', accent: '#8c3b33' },
  ];
  for (const p of posters) {
    const pz = -BAY_PITCH * (p.k + 1); // pillar after bay k
    const px = p.side * (HALF_W - 0.015);
    const t = posterTexture(p);
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.84),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, envMapIntensity: 0.2 })
    );
    poster.rotation.y = -p.side * Math.PI / 2;
    add(poster, p.side * (HALF_W - 0.035), 1.5, pz);
    interactives.push({ mesh: poster, action: 'work' });
    // brass frame: four thin bars around the poster
    const frameG = new THREE.Group();
    const fw = 0.62, fh = 0.9, bar = 0.025, fd = 0.02;
    for (const [bw, bh, ox, oy] of [
      [fw, bar, 0, fh / 2 - bar / 2], [fw, bar, 0, -fh / 2 + bar / 2],
      [bar, fh, fw / 2 - bar / 2, 0], [bar, fh, -fw / 2 + bar / 2, 0],
    ]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, fd), brassMat);
      b.position.set(ox, oy, 0);
      b.castShadow = true;
      frameG.add(b);
    }
    frameG.rotation.y = -p.side * Math.PI / 2;
    frameG.position.set(p.side * (HALF_W - 0.025), 1.5, pz);
    g.add(frameG);
    // picture light: brass tube above + a warm spot washing the print
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), brassMat);
    tube.rotation.x = Math.PI / 2;
    add(tube, p.side * (HALF_W - 0.07), 2.02, pz, { receive: false });
    const spot = new THREE.SpotLight('#ffd2a0', 1.15, 1.8, 0.62, 0.9, 1.6);
    spot.position.set(p.side * (HALF_W - 0.12), 2.0, pz);
    spot.target.position.set(p.side * HALF_W, 1.28, pz);
    g.add(spot);
    g.add(spot.target);
  }

  // ---------- hero ticket on the first sun-side table ----------
  const ticket = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.16),
    new THREE.MeshStandardMaterial({ map: ticketTexture(), roughness: 0.9, side: THREE.DoubleSide })
  );
  // clipped to the window pillar at eye level, like a posted reservation
  ticket.rotation.y = -Math.PI / 2;
  ticket.rotation.z = 0.05;
  add(ticket, HALF_W - 0.045, 1.42, -BAY_PITCH);
  interactives.push({ mesh: ticket, action: 'about' });
  // brass clip holding it
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.04), brassMat);
  add(clip, HALF_W - 0.055, 1.52, -BAY_PITCH, { receive: false });

  // ---------- postcard on the rear shade-side table ----------
  const postcard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.18),
    new THREE.MeshStandardMaterial({ map: postcardTexture(), roughness: 0.9 })
  );
  postcard.rotation.x = -Math.PI / 2;
  postcard.rotation.z = -0.5;
  add(postcard, -0.94, 0.748, bayZ(7) + 0.08);
  interactives.push({ mesh: postcard, action: 'mail' });
  // a pen resting beside it
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.14, 8), brassMat);
  pen.rotation.set(Math.PI / 2, 0, 0.9);
  add(pen, -0.82, 0.752, bayZ(7) - 0.12, { receive: false });

  // ---------- route map panel on the rear wall ----------
  const routePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.43),
    new THREE.MeshStandardMaterial({
      map: routeMapTexture(), roughness: 0.6,
      emissive: '#3a2f1d', emissiveMap: routeMapTexture(), emissiveIntensity: 0.55,
      envMapIntensity: 0.3,
    })
  );
  add(routePanel, 0, 1.62, Z_REAR + 0.14, { receive: false });
  const routeFrame = new THREE.Mesh(new THREE.BoxGeometry(1.23, 0.51, 0.025), brassMat);
  add(routeFrame, 0, 1.62, Z_REAR + 0.12, { receive: false });

  // ---------- light shafts from the sun-side windows ----------
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color('#ffd9a0') }, opacity: { value: 0.13 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalW, vViewW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vViewW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalW, vViewW;
      uniform vec3 color; uniform float opacity;
      void main() {
        // brightest at the window (uv.x = 0), dissolving into the carriage
        float a = pow(1.0 - vUv.x, 1.7);
        a *= smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        // vanish when seen edge-on so the quad never reads as a sheet
        a *= pow(abs(dot(normalize(vNormalW), normalize(vViewW))), 1.4);
        gl_FragColor = vec4(color, a * opacity);
      }
    `,
  });
  const shafts = [];
  // direction the sunlight travels as it enters the +x windows
  const lightDir = SUN_DIR.clone().multiplyScalar(-1);
  const widthAxis = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3().crossVectors(lightDir, widthAxis).normalize();
  const basis = new THREE.Matrix4().makeBasis(lightDir, widthAxis, normal);
  const SHAFT_LEN = 2.4;
  for (let k = 0; k < BAYS; k++) {
    const zc = bayZ(k);
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(SHAFT_LEN, WIN_W * 0.92), shaftMat);
    shaft.quaternion.setFromRotationMatrix(basis);
    shaft.position.set(HALF_W, 1.45, zc).addScaledVector(lightDir, SHAFT_LEN / 2);
    g.add(shaft);
    shafts.push(shaft);
  }

  return { group: g, lights, hemi, lampPositions, shaftMat, interactives };
}
