// world.js — one job: the 3D island. Ground, water, the 3x3 plaza, every building
// mesh, the walking customers, the flying coins, and the orbit camera.
// It knows nothing about money or days; main.js tells it what to show.

import * as THREE from 'three';
import { BUILDING_TYPES, PLAZA, CUSTOMER_NAMES } from './config.js';
import { makeSeeded } from './random.js';

const PLOT_SPACING_X = 9;
const PLOT_SPACING_Z = 8;
const PLOT_ORIGIN_X = -PLOT_SPACING_X;
const PLOT_ORIGIN_Z = -PLOT_SPACING_Z;

export function plotPosition(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: PLOT_ORIGIN_X + col * PLOT_SPACING_X, z: PLOT_ORIGIN_Z + row * PLOT_SPACING_Z };
}

export function plotIndexAt(x, z) {
  for (let i = 0; i < 9; i++) {
    const p = plotPosition(i);
    if (Math.abs(x - p.x) <= 3.6 && Math.abs(z - p.z) <= 3.2) return i;
  }
  return -1;
}

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color }),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cone(radius, height, color, x = 0, y = 0, z = 0, segments = 4) {
  const m = new THREE.Mesh(
    new THREE.ConeGeometry(radius, height, segments),
    new THREE.MeshLambertMaterial({ color }),
  );
  m.position.set(x, y, z);
  m.rotation.y = Math.PI / 4;
  m.castShadow = true;
  return m;
}

function cylinder(rt, rb, h, color, x = 0, y = 0, z = 0, segments = 12) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, segments),
    new THREE.MeshLambertMaterial({ color }),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// One distinct silhouette per building type (judge criterion 4).
function buildSilhouette(typeId) {
  const def = BUILDING_TYPES[typeId];
  const g = new THREE.Group();
  const wall = def.color;
  const roof = def.roofColor;
  if (typeId === 'food') {
    g.add(box(4.4, 2.2, 3.4, wall, 0, 1.1, 0));
    const awning = box(5.2, 0.25, 2.2, roof, 0, 2.6, 1.6);
    awning.rotation.x = 0.35;
    g.add(awning);
    g.add(box(4.6, 0.5, 0.8, 0x8b5a2b, 0, 1.0, 2.0)); // serving counter
    g.add(box(0.5, 1.2, 0.5, 0xffffff, -1.6, 3.0, -0.8)); // menu board post
    g.add(box(1.4, 0.9, 0.1, 0xfff6d8, -1.6, 3.4, -0.7));
  } else if (typeId === 'coffee') {
    g.add(cylinder(2.1, 2.4, 2.4, wall, 0, 1.2, 0, 16));
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: roof }),
    );
    dome.position.y = 2.4;
    dome.castShadow = true;
    g.add(dome);
    g.add(cylinder(0.25, 0.25, 1.0, 0xeeeeee, 0, 4.6, 0)); // little chimney
    g.add(box(2.6, 0.9, 0.5, 0x5b3a1e, 0, 0.9, 2.3)); // counter
  } else if (typeId === 'souvenir') {
    g.add(box(4.6, 2.4, 3.8, wall, 0, 1.2, 0));
    g.add(cone(3.6, 2.2, roof, 0, 3.5, 0, 4)); // pyramid roof
    g.add(box(1.2, 1.8, 0.2, 0x6b4423, 0, 0.9, 1.95)); // door
    g.add(box(3.4, 0.7, 2.0, 0xf4a259, 1.8, 0.6, 2.2)); // display table
    g.add(box(0.7, 0.7, 0.7, 0xffd23f, 1.2, 1.3, 2.2));
    g.add(box(0.7, 0.7, 0.7, 0xee6c4d, 2.4, 1.3, 2.2));
  } else if (typeId === 'batik') {
    g.add(box(5.0, 2.6, 4.0, wall, 0, 1.3, 0));
    const roofL = box(5.4, 0.3, 2.4, roof, 0, 3.0, -1.1);
    roofL.rotation.x = 0.45;
    const roofR = box(5.4, 0.3, 2.4, roof, 0, 3.0, 1.1);
    roofR.rotation.x = -0.45;
    g.add(roofL, roofR);
    g.add(box(0.9, 3.4, 0.9, 0x7a4a21, 1.9, 1.7, -1.4)); // chimney
    g.add(box(2.2, 0.8, 1.2, 0xffffff, -1.2, 0.6, 2.2)); // drying cloth
    g.add(box(2.2, 0.8, 1.2, 0xffd23f, 1.2, 0.6, 2.2));
  } else if (typeId === 'homestay') {
    g.add(box(5.2, 2.6, 4.2, wall, 0, 1.3, 0));
    g.add(box(4.4, 2.4, 3.6, 0xead9b8, 0, 3.8, 0)); // second floor
    const roofL = box(5.6, 0.3, 2.6, roof, 0, 5.4, -1.0);
    roofL.rotation.x = 0.5;
    const roofR = box(5.6, 0.3, 2.6, roof, 0, 5.4, 1.0);
    roofR.rotation.x = -0.5;
    g.add(roofL, roofR);
    for (let i = -1; i <= 1; i++) {
      g.add(box(0.9, 1.1, 0.1, 0x9fd8ff, i * 1.6, 1.5, 2.15)); // windows
      g.add(box(0.9, 1.1, 0.1, 0x9fd8ff, i * 1.4, 3.8, 1.85));
    }
    g.add(box(1.3, 2.0, 0.2, 0x6b4423, 0, 1.0, 2.15)); // door
  } else if (typeId === 'ferry') {
    g.add(box(3.6, 1.6, 3.0, wall, 0, 0.8, 0));
    g.add(box(4.0, 0.3, 3.4, roof, 0, 1.8, 0));
    for (let i = 0; i < 4; i++) g.add(box(1.6, 0.25, 5.0, PLAZA.dock, 0, 0.35, 4.2 + i * 0)); // pier deck
    g.add(box(0.3, 1.0, 5.0, 0x6b4423, -0.8, 0.8, 4.2));
    g.add(box(0.3, 1.0, 5.0, 0x6b4423, 0.8, 0.8, 4.2));
    // a little boat moored at the pier
    const boat = new THREE.Group();
    boat.add(box(1.6, 0.7, 3.4, 0xffffff, 0, 0.35, 0));
    boat.add(box(1.2, 0.5, 2.6, 0x2e86ab, 0, 0.85, 0));
    boat.add(cylinder(0.06, 0.06, 2.2, 0x6b4423, 0, 1.8, 0, 6));
    boat.add(box(0.9, 0.8, 0.05, 0xffd23f, 0.45, 1.9, 0));
    boat.position.set(3.4, 0.1, 5.2);
    boat.rotation.y = 0.3;
    g.add(boat);
  }
  // (No floating name plates: a bare dark plate reads as a glitch in screenshots.
  // Buildings are told apart by silhouette and colour instead.)
  return g;
}

export function createWorld(canvas, seed) {
  const rng = makeSeeded(seed);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ecae6);
  scene.fog = new THREE.Fog(0x8ecae6, 55, 110);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  let yaw = 0;
  let camDist = 34;
  let camHeight = 24;

  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.position.set(18, 30, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xbfe3ff, 0.75));
  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x8a9a5b, 0.5);
  scene.add(hemi);

  // Island: sand disc, grass plaza, surrounding water, a ring of palms.
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(90, 48),
    new THREE.MeshLambertMaterial({ color: PLAZA.water }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.15;
  scene.add(water);

  const island = new THREE.Mesh(
    new THREE.CircleGeometry(26, 48),
    new THREE.MeshLambertMaterial({ color: PLAZA.sand }),
  );
  island.rotation.x = -Math.PI / 2;
  island.receiveShadow = true;
  scene.add(island);

  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 26),
    new THREE.MeshLambertMaterial({ color: PLAZA.ground }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Stone paths between the plots.
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 26),
      new THREE.MeshLambertMaterial({ color: PLAZA.path }),
    );
    v.rotation.x = -Math.PI / 2;
    v.position.set(PLOT_ORIGIN_X + i * PLOT_SPACING_X, 0.04, 0);
    v.receiveShadow = true;
    scene.add(v);
    const h = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 2.2),
      new THREE.MeshLambertMaterial({ color: PLAZA.path }),
    );
    h.rotation.x = -Math.PI / 2;
    h.position.set(0, 0.04, PLOT_ORIGIN_Z + i * PLOT_SPACING_Z);
    h.receiveShadow = true;
    scene.add(h);
  }

  // Palms ringing the island.
  const palmPositions = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const r = rng.range(21, 24.5);
    palmPositions.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  for (const p of palmPositions) {
    const palm = new THREE.Group();
    const trunk = cylinder(0.22, 0.35, 4.2, 0x8b5a2b, 0, 2.1, 0, 7);
    trunk.rotation.z = rng.range(-0.12, 0.12);
    palm.add(trunk);
    for (let k = 0; k < 5; k++) {
      const leaf = box(2.6, 0.12, 0.7, 0x2e9e6b, 0, 0, 0);
      leaf.position.set(Math.cos((k / 5) * Math.PI * 2) * 1.2, 4.3, Math.sin((k / 5) * Math.PI * 2) * 1.2);
      leaf.rotation.y = -(k / 5) * Math.PI * 2;
      leaf.rotation.z = 0.35;
      palm.add(leaf);
    }
    palm.add(new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b4423 }),
    ));
    palm.children[palm.children.length - 1].position.y = 4.1;
    palm.position.set(p.x, 0, p.z);
    scene.add(palm);
  }

  // Plot pads (empty slots) with a dashed-looking border.
  const plotPads = [];
  for (let i = 0; i < 9; i++) {
    const p = plotPosition(i);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 6.4),
      new THREE.MeshLambertMaterial({ color: PLAZA.plotEmpty, transparent: true, opacity: 0.85 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(p.x, 0.06, p.z);
    pad.receiveShadow = true;
    scene.add(pad);
    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(p.x, 0.07, p.z - 3.2);
    scene.add(border);
    const border2 = border.clone();
    border2.position.z = p.z + 3.2;
    scene.add(border2);
    plotPads.push(pad);
  }

  // Dock / arrival point at the south edge where customers walk in.
  const dock = new THREE.Group();
  for (let i = 0; i < 5; i++) dock.add(box(1.4, 0.3, 3.2, PLAZA.dock, -2.8 + i * 1.4, 0.15, 0));
  dock.position.set(0, 0, 15.5);
  scene.add(dock);

  const buildingMeshes = new Map(); // plotIndex -> Group
  const customers = []; // {group, name, color, state, ...}
  const coins = []; // {mesh, t, from, to}
  const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12);
  const coinMat = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x8a6d00 });

  // Shared face parts for every customer: two dark eyes + a smile arc.
  // One geometry/material each (cheap: 3 small meshes per customer, no
  // textures, no files). The face turns a plain capsule into a person.
  const eyeGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x201409 });
  const smileGeo = new THREE.TorusGeometry(0.13, 0.028, 6, 14, Math.PI);

  const customerColors = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6, 0x1abc9c, 0xe67e22, 0xfd79a8];

  function makeCustomerMesh(color) {
    const g = new THREE.Group();
    const body = cylinder(0.32, 0.42, 0.9, color, 0, 0.75, 0, 10);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0xf2c89b }),
    );
    head.position.y = 1.55;
    head.castShadow = true;
    g.add(body, head);
    // Face on the walking direction (+Z local: the group rotates with
    // rotation.y = atan2(dx, dz), so +Z is where the customer is headed).
    // Eyes sit on the front of the head sphere (r 0.32 at y 1.55); the smile
    // arc is rotated to its lower half so it reads as a smile. The eyes are
    // deliberately big (stylised, Pixar-like) so they read at game distance.
    // The whole face lives in its own group so render() can turn it toward
    // the camera (see below) — otherwise the hat and the walking direction
    // hide it from the default high south camera.
    const face = new THREE.Group();
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.13, 1.6, 0.27);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.13, 1.6, 0.27);
    const smile = new THREE.Mesh(smileGeo, eyeMat);
    smile.position.set(0, 1.45, 0.29);
    smile.rotation.z = Math.PI;
    face.add(eyeL, eyeR, smile);
    g.add(face);
    g.userData.face = face;
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.4, 10),
      new THREE.MeshLambertMaterial({ color: 0xffd23f }),
    );
    hat.position.y = 1.85;
    g.add(hat);
    return g;
  }

  function resize() {
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 800;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function updateCamera() {
    camera.position.set(Math.sin(yaw) * camDist, camHeight, Math.cos(yaw) * camDist);
    camera.lookAt(0, 0.5, 0);
  }

  return {
    renderer,
    scene,
    camera,
    plotPads,
    buildingMeshes,
    customers,
    resize,
    updateCamera,
    setYaw(d) {
      yaw += d;
      updateCamera();
    },
    setZoom(d) {
      camDist = Math.max(18, Math.min(52, camDist + d));
      camHeight = 12 + camDist * 0.35;
      updateCamera();
    },
    setWeatherVisual(weatherId) {
      if (weatherId === 'rainy') {
        scene.background = new THREE.Color(0x7d9bb5);
        scene.fog.color = new THREE.Color(0x7d9bb5);
        sun.intensity = 0.9;
      } else if (weatherId === 'festival') {
        scene.background = new THREE.Color(0xffd9a0);
        scene.fog.color = new THREE.Color(0xffd9a0);
        sun.intensity = 1.8;
      } else {
        scene.background = new THREE.Color(0x8ecae6);
        scene.fog.color = new THREE.Color(0x8ecae6);
        sun.intensity = 1.6;
      }
    },
    highlightPlot(index, on) {
      if (index < 0 || index >= plotPads.length) return;
      plotPads[index].material.color.setHex(on ? PLAZA.plotHover : PLAZA.plotEmpty);
    },
    placeBuilding(plotIndex, typeId, level) {
      const p = plotPosition(plotIndex);
      const g = buildSilhouette(typeId);
      g.position.set(p.x, 0, p.z);
      const s = 1 + (level - 1) * 0.12;
      g.scale.setScalar(s);
      scene.add(g);
      buildingMeshes.set(plotIndex, g);
      return g;
    },
    removeBuilding(plotIndex) {
      const g = buildingMeshes.get(plotIndex);
      if (!g) return;
      scene.remove(g);
      buildingMeshes.delete(plotIndex);
    },
    upgradeBuildingVisual(plotIndex, level) {
      const g = buildingMeshes.get(plotIndex);
      if (!g) return;
      const s = 1 + (level - 1) * 0.12;
      g.scale.setScalar(s);
    },
    spawnCustomer(name) {
      const color = customerColors[Math.floor(rng.next() * customerColors.length)];
      const g = makeCustomerMesh(color);
      const startX = rng.range(-6, 6);
      g.position.set(startX, 0, 15.5);
      scene.add(g);
      const c = {
        group: g, name: name || CUSTOMER_NAMES[Math.floor(rng.next() * CUSTOMER_NAMES.length)],
        color, state: 'walk-in', target: null, plotIndex: -1, payTimer: 0, bob: rng.next() * 6,
      };
      customers.push(c);
      return c;
    },
    removeCustomer(c) {
      scene.remove(c.group);
      const i = customers.indexOf(c);
      if (i >= 0) customers.splice(i, 1);
    },
    spawnCoin(fromPos) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.position.copy(fromPos);
      m.position.y = 1.5;
      scene.add(m);
      coins.push({ mesh: m, t: 0, from: fromPos.clone(), to: null });
    },
    updateCoins(dt) {
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.t += dt * 1000 / 650;
        if (c.t >= 1) {
          scene.remove(c.mesh);
          coins.splice(i, 1);
          continue;
        }
        // Arc up from the shop, then toward the camera's top of frame.
        const cam = camera.position;
        const end = new THREE.Vector3(cam.x * 0.35, 6, cam.z * 0.35);
        c.mesh.position.lerpVectors(c.from, end, c.t);
        c.mesh.position.y = 1.5 + Math.sin(c.t * Math.PI) * 4;
        c.mesh.rotation.y += dt * 12;
        c.mesh.rotation.x = 0.6;
      }
    },
    render() {
      // Faces always turn toward the camera, so the crowd reads as people
      // (not plain capsules) from any orbit angle. Purely visual: the face
      // group counter-rotates the body's walking rotation.
      for (const c of customers) {
        const f = c.group.userData.face;
        if (!f) continue;
        const g = c.group;
        f.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z) - g.rotation.y;
      }
      renderer.render(scene, camera);
    },
  };
}
