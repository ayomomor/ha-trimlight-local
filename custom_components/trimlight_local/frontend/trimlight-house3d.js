import * as THREE from "./three-0.171.0/three.module.min.js";

/*
 * A house in 3D, in feet: x across the front from left to right, y up from the ground floor, z from the back wall to the front.
 * A model is { parts: { kind: [x, y, z, ...] three corners per triangle }, runs: [[[x, y, z], ...], ...], front: angle }.
 * Each run is one edge with lights, in the order the effect travels.
 */

const SHADES = { wall: 0x26303f, roof: 0x0e1219, trim: 0x343e50, glass: 0x5c4524, lamp: 0xc79a52, drive: 0x141922 };
const LED_SPACING = 1.2;
const FEET_PER_METRE = 1 / 0.3048;
const DEFAULT_FRONT = 0.3;
/* Past this many corners in all, each part frames the view by its bounding box instead. */
const OUTLINE_LIMIT = 20000;

function plainHouse() {
  const parts = {};
  const add = (kind, ...points) => (parts[kind] ||= []).push(...points.flat());
  const quad = (kind, a, b, c, d) => add(kind, a, b, c, a, c, d);
  const box = (kind, x0, y0, z0, x1, y1, z1) => {
    const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]].forEach(([a, b, c, d]) => quad(kind, p[a], p[b], p[c], p[d]));
  };
  box("wall", 0, 0, 0, 24, 18, 30);
  add("wall", [0, 18, 30], [24, 18, 30], [12, 27, 30], [24, 18, 0], [0, 18, 0], [12, 27, 0]);
  quad("roof", [-1, 17.25, -1], [-1, 17.25, 31], [12, 27, 31], [12, 27, -1]);
  quad("roof", [25, 17.25, 31], [25, 17.25, -1], [12, 27, -1], [12, 27, 31]);
  box("wall", 26, 0, 8, 46, 11, 30);
  quad("roof", [25.5, 11, 30.8], [46.5, 11, 30.8], [46.5, 12.5, 7.5], [25.5, 12.5, 7.5]);
  box("trim", 28, 0, 30, 44, 8, 30.15);
  box("roof", 10.5, 0, 30, 13.5, 7.5, 30.15);
  for (const [x0, y0, x1, y1] of [[3, 3, 8, 7.5], [16, 3, 21, 7.5], [3, 11.5, 8, 15.5], [16, 11.5, 21, 15.5], [9.5, 20, 14.5, 23]]) box("glass", x0, y0, 30, x1, y1, 30.1);
  for (const [x0, y0, x1, y1] of [[4, 3, 9, 7.5], [15, 3, 20, 7.5], [4, 11.5, 9, 15.5], [15, 11.5, 20, 15.5]]) box("glass", x0, y0, -0.1, x1, y1, 0);
  box("lamp", 9.3, 4.5, 30, 9.8, 5.4, 30.3);
  box("drive", 28, 0.01, 30, 44, 0.03, 60);
  return {
    parts,
    runs: [
      [[-1, 17.25, 31.1], [12, 27, 31.1], [25, 17.25, 31.1]],
      [[25.5, 10.8, 30.9], [46.5, 10.8, 30.9]],
    ],
    front: 0.3,
  };
}

function kindMaterial(kind) {
  const shade = SHADES[kind] ?? SHADES.wall;
  return kind === "glass" || kind === "lamp" ? new THREE.MeshBasicMaterial({ color: shade, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ color: shade, side: THREE.DoubleSide, flatShading: true });
}

function fromParts({ parts, runs, front }) {
  const object = new THREE.Group();
  Object.entries(parts).forEach(([kind, points]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, kindMaterial(kind));
    mesh.userData.ground = kind === "drive";
    object.add(mesh);
  });
  return { object, runs: runs.map((run) => run.map((p) => new THREE.Vector3(...p))), ports: null, front };
}

/* A material named after one of the plain house's parts looks the same as there; any other is darkened for the night. */
function nightMaterial(material, smooth) {
  const kind = ((material && material.name) || "").toLowerCase();
  if (SHADES[kind] !== undefined) return kindMaterial(kind);
  const colour = material && material.color ? material.color.clone().multiplyScalar(0.6) : new THREE.Color(SHADES.wall);
  return new THREE.MeshLambertMaterial({ color: colour, map: (material && material.map) || null, vertexColors: !!(material && material.vertexColors), side: THREE.DoubleSide, flatShading: !smooth });
}

const portOf = (object) => {
  for (let o = object; o; o = o.parent) {
    const found = /^port[\s_-]*(\d+)/i.exec(o.userData.name || o.name || "");
    if (found) return Number(found[1]);
  }
  return null;
};

/*
 * A line strip or loop is one run. Separate segments, as Blender exports loose edges, join into runs where they share an end,
 * in whatever order and direction they were stored; each run keeps the direction of its first segment in the file.
 */
function linePoints(line) {
  const position = line.geometry.getAttribute("position");
  if (!position) return [];
  const order = line.geometry.index ? Array.from(line.geometry.index.array) : [...Array(position.count).keys()];
  const points = order.map((i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(line.matrixWorld));
  if (!line.isLineSegments) return [line.isLineLoop && points.length > 2 ? [...points, points[0].clone()] : points];
  const segments = [];
  for (let i = 0; i + 1 < points.length; i += 2) segments.push([points[i], points[i + 1]]);
  const used = new Array(segments.length).fill(false);
  const near = (a, b) => a.distanceTo(b) < 0.01;
  const next = (end) => {
    for (let k = 0; k < segments.length; k++) {
      if (used[k]) continue;
      const [a, b] = segments[k];
      if (near(a, end)) { used[k] = true; return b; }
      if (near(b, end)) { used[k] = true; return a; }
    }
    return null;
  };
  const runs = [];
  segments.forEach(([a, b], k) => {
    if (used[k]) return;
    used[k] = true;
    const run = [a, b];
    for (let p = next(run[run.length - 1]); p; p = next(run[run.length - 1])) run.push(p);
    for (let p = next(run[0]); p; p = next(run[0])) run.unshift(p);
    runs.push(run);
  });
  return runs;
}

/*
 * A .glb model, in metres like every glTF file, with its front facing +z.
 * Lines named port 1, port 2… (or inside an object named so) are where that port's lights run, in the order the lights go.
 * A number in the scene's extras named front turns the starting view.
 */
export async function loadModel(buffer) {
  const { GLTFLoader } = await import("./three-0.171.0/addons/loaders/GLTFLoader.js");
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  const object = gltf.scene;
  object.scale.multiplyScalar(FEET_PER_METRE);
  object.updateMatrixWorld(true);
  const lines = [];
  let meshes = 0;
  object.traverse((o) => {
    if (o.isLine) lines.push(o);
    if (!o.isMesh) return;
    meshes += 1;
    const smooth = !!o.geometry.getAttribute("normal");
    const names = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => ((m && m.name) || "").toLowerCase());
    o.material = Array.isArray(o.material) ? o.material.map((m) => nightMaterial(m, smooth)) : nightMaterial(o.material, smooth);
    o.userData.ground = names.includes("drive");
  });
  const found = [];
  lines.forEach((line, order) => {
    const port = portOf(line);
    if (port === null) return;
    linePoints(line).forEach((points) => { if (points.length >= 2) found.push({ port, order, points }); });
    line.removeFromParent();
  });
  if (!meshes && !found.length) throw new Error("The model has nothing to show");
  found.sort((a, b) => a.port - b.port || a.order - b.order);
  const front = Number(object.userData.front);
  return { object, runs: found.map((r) => r.points), ports: [...new Set(found.map((r) => r.port))], front: Number.isFinite(front) ? front : DEFAULT_FRONT };
}

function lightPositions(runs) {
  const out = [];
  runs.forEach((run) => {
    for (let k = 0; k < run.length - 1; k++) {
      const a = run[k];
      const b = run[k + 1];
      const steps = Math.max(1, Math.round(a.distanceTo(b) / LED_SPACING));
      for (let j = 0; j < steps; j++) out.push(a.clone().lerp(b, j / steps));
    }
    out.push(run[run.length - 1].clone());
  });
  return out;
}

function canvasTexture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size[0];
  canvas.height = size[1];
  paint(canvas.getContext("2d"), size[0], size[1]);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const glowTexture = () => canvasTexture([64, 64], (g, w) => {
  const fill = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  fill.addColorStop(0, "rgba(255,255,255,1)");
  fill.addColorStop(0.25, "rgba(255,255,255,0.55)");
  fill.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fill;
  g.fillRect(0, 0, w, w);
});

const skyTexture = () => canvasTexture([2, 256], (g, w, h) => {
  const fill = g.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, "#18233a");
  fill.addColorStop(0.55, "#0c1120");
  fill.addColorStop(1, "#07090d");
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
});

/* A WebGL view of the house that turns when dragged; paint() colours its lights. */
export function createHouse3d(loaded) {
  const model = loaded || fromParts(plainHouse());
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.add(new THREE.AmbientLight(0x8a9ab8, 1.1));
  const moon = new THREE.DirectionalLight(0xa8b8d8, 1.2);
  moon.position.set(-40, 70, 90);
  scene.add(moon);

  scene.add(model.object);
  model.object.updateMatrixWorld(true);
  const parts = [];
  model.object.traverse((o) => { if (o.isMesh && !o.userData.ground) parts.push(o); });
  const corners = parts.reduce((sum, o) => sum + o.geometry.getAttribute("position").count, 0);
  const bounds = new THREE.Box3();
  const outline = [];
  parts.forEach((o) => {
    const box = new THREE.Box3().setFromObject(o);
    bounds.union(box);
    const position = o.geometry.getAttribute("position");
    if (corners <= OUTLINE_LIMIT) {
      for (let i = 0; i < position.count; i++) outline.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld));
    } else {
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) outline.push(new THREE.Vector3(x, y, z));
    }
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: 0x0b0e14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, (bounds.isEmpty() ? 0 : bounds.min.y) - 0.03, 0);
  scene.add(ground);

  const spots = lightPositions(model.runs);
  spots.forEach((p) => bounds.expandByPoint(p));
  if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 10, 10));
  const unlit = new THREE.Color(0x1f2430);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial(), spots.length);
  const place = new THREE.Matrix4();
  spots.forEach((p, i) => { bulbs.setMatrixAt(i, place.makeTranslation(p.x, p.y, p.z)); bulbs.setColorAt(i, unlit); });
  scene.add(bulbs);
  const glowColours = new Float32Array(spots.length * 3);
  const glowGeometry = new THREE.BufferGeometry().setFromPoints(spots);
  glowGeometry.setAttribute("color", new THREE.BufferAttribute(glowColours, 3));
  scene.add(new THREE.Points(glowGeometry, new THREE.PointsMaterial({
    size: 2.6, map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  outline.push(...spots);
  const target = bounds.getCenter(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(28, 16 / 7, 1, 2000);
  const view = { yaw: model.front, pitch: 0.17, distance: 100, size: [16, 7] };
  const aim = (yaw, pitch, distance) => {
    camera.position.set(
      target.x + distance * Math.sin(yaw) * Math.cos(pitch),
      target.y + distance * Math.sin(pitch),
      target.z + distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  const extent = () => {
    const box = new THREE.Box2();
    const p = new THREE.Vector3();
    outline.forEach((c) => { p.copy(c).project(camera); box.expandByPoint(new THREE.Vector2(p.x, p.y)); });
    return box;
  };

  /* One distance for the front and the back, so the house keeps its size while it turns, and room left for the buttons and the caption. */
  const frame = () => {
    const [w, h] = view.size;
    camera.clearViewOffset();
    const margin = { top: Math.min(48, h * 0.24), bottom: Math.min(28, h * 0.14), side: 12 };
    const room = [1 - (2 * margin.side) / w, 1 - (margin.top + margin.bottom) / h];
    let distance = 100;
    for (let round = 0; round < 4; round++) {
      let worst = 0;
      for (const yaw of [model.front, model.front + Math.PI]) {
        aim(yaw, view.pitch, distance);
        const box = extent();
        worst = Math.max(worst, (box.max.x - box.min.x) / 2 / room[0], (box.max.y - box.min.y) / 2 / room[1]);
      }
      distance *= worst;
    }
    view.distance = distance;
    aim(view.yaw, view.pitch, distance);
    const box = extent();
    const middle = (((box.max.y + box.min.y) / 2) * -h) / 2 + h / 2;
    const wanted = margin.top + (h - margin.top - margin.bottom) / 2;
    camera.setViewOffset(w, h, 0, Math.round(middle - wanted), w, h);
  };
  const draw = () => { aim(view.yaw, view.pitch, view.distance); renderer.render(scene, camera); };

  let host = null;
  const fit = () => {
    if (!host) return;
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    view.size = [width, height];
    frame();
    draw();
  };
  const sizes = new ResizeObserver(fit);

  let drag = null;
  canvas.addEventListener("pointerdown", (ev) => {
    drag = { x: ev.clientX, y: ev.clientY, yaw: view.yaw, pitch: view.pitch };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    view.yaw = drag.yaw - (ev.clientX - drag.x) * 0.01;
    view.pitch = Math.min(0.6, Math.max(0.03, drag.pitch + (ev.clientY - drag.y) * 0.005));
    draw();
  });
  const stop = () => { if (drag && view.pitch !== drag.pitch) fit(); drag = null; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);

  const colour = new THREE.Color();
  return {
    count: spots.length,
    ports: model.ports,
    attach(next) {
      if (host === next) return;
      if (host) sizes.unobserve(host);
      host = next;
      if (!host) return;
      host.append(canvas);
      sizes.observe(host);
      fit();
    },
    /* Each light as [colour, level 0–1], or null for an unlit one. */
    paint(lights) {
      lights.forEach((light, i) => {
        if (!light) {
          bulbs.setColorAt(i, unlit);
          glowColours.set([0, 0, 0], i * 3);
          return;
        }
        const [hex, level] = light;
        colour.set(hex);
        glowColours.set([colour.r * level, colour.g * level, colour.b * level], i * 3);
        bulbs.setColorAt(i, colour.lerp(unlit, 1 - Math.min(1, 0.1 + 0.9 * level)));
      });
      bulbs.instanceColor.needsUpdate = true;
      glowGeometry.attributes.color.needsUpdate = true;
      draw();
    },
    dispose() {
      sizes.disconnect();
      canvas.remove();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      if (scene.background) scene.background.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    face(side) {
      const goal = model.front + (side === "back" ? Math.PI : 0);
      const turn = () => {
        if (drag) return;
        const left = Math.atan2(Math.sin(goal - view.yaw), Math.cos(goal - view.yaw));
        view.yaw = Math.abs(left) < 0.01 ? goal : view.yaw + left * 0.18;
        draw();
        if (view.yaw !== goal) requestAnimationFrame(turn);
      };
      requestAnimationFrame(turn);
    },
  };
}
