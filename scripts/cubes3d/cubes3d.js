/* The wooden cubes of the national exams page as real 3D objects. Source of assets/js/vendor/cubes3d.min.js:
     npm i three@0.188.0 esbuild && npx esbuild cubes3d.js --bundle --minify --format=iife --outfile=../../assets/js/vendor/cubes3d.min.js
   The camera and the sizes are those of scripts/things/mkcount.py, so the canvas lands exactly on the still picture.
   It draws only while something moves. */
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, ShadowMaterial, PlaneGeometry,
  DirectionalLight, HemisphereLight, TextureLoader, SRGBColorSpace, PCFSoftShadowMap } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const TURN = Math.PI * 2, ROOM = 0.62;          // ROOM: free height above the picture for the jump, as a share of it
const LIGHT = 10, DARK = 11;                    // tiles of cube-faces.webp after the ten numbers

function block(w, h, d, r, tiles) {
  const shape = new RoundedBoxGeometry(w, h, d, 4, r), uv = shape.attributes.uv;
  shape.userData.uv = uv.array.slice();
  if (tiles) paint(shape, tiles);
  return shape;
}
/* Sides in the order of the box: right, left, top, bottom, front, back. */
function paint(shape, tiles) {
  const uv = shape.attributes.uv, from = shape.userData.uv, each = uv.count / 6;
  for (let i = 0; i < uv.count; i++) {
    const tile = tiles[Math.floor(i / each)], pad = 0.004;
    uv.setXY(i, (tile % 4 + pad + from[i * 2] * (1 - pad * 2)) / 4, 1 - (Math.floor(tile / 4) + 1 - pad - from[i * 2 + 1] * (1 - pad * 2)) / 3);
  }
  uv.needsUpdate = true;
}

window.NepsisCubes3D = async function (host, digits, faces) {
  const gsap = window.gsap, canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene(), rig = new Group(), camera = new PerspectiveCamera(1, 1.5, 1, 40);
  scene.add(rig);
  rig.rotation.y = -7 * Math.PI / 180;
  camera.fov = 2 * Math.atan(18 / 95 / 1.5) * 180 / Math.PI;
  camera.setViewOffset(720, 480, 0, 30 - 450 * ROOM, 720, 450 * (1 + ROOM));
  const tilt = 13 * Math.PI / 180;
  camera.position.set(0, 0.8 + 10.6 * Math.sin(tilt), 10.6 * Math.cos(tilt));
  camera.lookAt(0, 0.8, 0);

  const map = await new TextureLoader().loadAsync(faces);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const wood = new MeshStandardMaterial({ map, roughness: 0.62 });
  const clay = (color) => new MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; rig.add(mesh); return mesh; };

  scene.add(new HemisphereLight(0xffe9d2, 0x8a4a22, 1.7));
  const sun = new DirectionalLight(0xfff0dc, 2.5);
  sun.position.set(-3.6, 5.6, 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 7;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -2.4, near: 1, far: 16 });
  scene.add(sun);
  const fill = new DirectionalLight(0xffc58a, 0.6);
  fill.position.set(4, 2, 3);
  scene.add(fill);
  const floor = new Mesh(new PlaneGeometry(16, 10), new ShadowMaterial({ color: 0x2b0d03, opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  rig.add(floor);

  add(new Mesh(block(3.5, 0.14, 1.12, 0.04, Array(6).fill(DARK)), wood), 0, 0.07, -0.08);
  add(new Mesh(block(3.5, 0.42, 0.1, 0.04, Array(6).fill(DARK)), wood), 0, 0.2, -0.68);
  const lean = [2.5, -1.5, -3].map((d) => d * Math.PI / 180);
  const cubes = [-1.08, 0, 1.08].map((x, i) => {
    const cube = add(new Mesh(block(0.98, 0.98, 0.98, 0.055), wood), x, 0.63, -0.09);
    cube.rotation.y = lean[i];
    return cube;
  });
  const lids = [["#BB4D00", -1.1], ["#FBBA72", 0], ["#8F250C", 1.1]].map(([color, x]) => add(new Mesh(block(1.04, 0.24, 0.3, 0.045), clay(color)), x, 1.24, -0.36));

  const draw = () => renderer.render(scene, camera);
  let moving = 0;
  const tick = () => draw();
  const start = () => { if (!moving++) gsap.ticker.add(tick); };
  const stop = () => { if (!--moving) { gsap.ticker.remove(tick); draw(); } };

  let shown = digits;
  function dress(cube, digit) {
    const other = (n) => (Number(digit) + n) % 10;
    paint(cube.geometry, [LIGHT, LIGHT, other(3), other(7), Number(digit), other(5)]);
  }
  cubes.forEach((cube, i) => dress(cube, digits[i]));

  /* The coloured blocks hop out of the way, the cubes tumble like dice and stop on the number, the blocks come down again. */
  let show = null;
  function roll(next, which = [0, 1, 2], first = false) {
    show?.progress(1);
    shown = next;
    start();
    show = gsap.timeline({ onComplete: () => { show = null; stop(); } });
    which.forEach((i, n) => {
      const cube = cubes[i], lid = lids[i], at = n * 0.13, turns = first ? 2 + n : 1 + (n % 2);
      show.to(lid.position, { y: 2.5, duration: 0.34, ease: "power2.out" }, at)
        .to(lid.rotation, { z: (i - 1 || 0.6) * 0.5, x: -0.5, duration: 0.34, ease: "power2.out" }, at)
        .to(cube.position, { y: 1.3, duration: 0.3, ease: "power2.out" }, at + 0.06)
        .add(() => dress(cube, next[i]), at + 0.2)
        .fromTo(cube.rotation, { x: -TURN * turns }, { x: 0, duration: 0.95 + turns * 0.16, ease: "power2.out" }, at + 0.06)
        .fromTo(cube.rotation, { z: 0.22 * (i % 2 ? -1 : 1) }, { z: 0, duration: 0.9, ease: "power2.inOut", immediateRender: false }, at + 0.2)
        .to(cube.position, { y: 0.63, duration: 0.85, ease: "bounce.out" }, at + 0.36)
        .to(lid.rotation, { z: 0, x: 0, duration: 0.6, ease: "power2.inOut" }, at + 0.95 + turns * 0.12)
        .to(lid.position, { y: 1.24, duration: 0.7, ease: "bounce.out" }, at + 0.95 + turns * 0.12);
    });
    return show;
  }

  /* A cube is picked up, turned with the finger, and always lands on its number. */
  let held = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (show || held || event.button) return;
    const box = canvas.getBoundingClientRect(), x = (event.clientX - box.left) / box.width;
    const i = x < 0.38 ? 0 : x < 0.62 ? 1 : 2, cube = cubes[i];
    if (gsap.isTweening(cube.rotation)) return;
    held = { i, cube, x: event.clientX, went: 0, speed: 0, time: event.timeStamp };
    canvas.setPointerCapture(event.pointerId);
    start();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!held) return;
    const step = (event.clientX - held.x) * 0.013, passed = Math.max(1, event.timeStamp - held.time) / 1000;
    held.x = event.clientX;
    held.time = event.timeStamp;
    held.speed = held.speed * 0.4 + step / passed * 0.6;
    held.went += Math.abs(step);
    if (held.went > 0.06 && !held.up) {
      held.up = true;
      gsap.to(held.cube.position, { y: 1.05, z: 0.55, duration: 0.24, ease: "power2.out" });
      gsap.to(lids[held.i].position, { y: 1.95, duration: 0.24, ease: "power2.out" });
    }
    held.cube.rotation.y += step;
  });
  const drop = (event) => {
    if (!held) return;
    const { i, cube, up, speed, time } = held, home = lean[i];
    held = null;
    if (!up) { stop(); if (event.type === "pointerup") roll(shown, [i]); return; }
    const thrown = event.timeStamp - time > 90 ? 0 : Math.max(-16, Math.min(16, speed));
    const turn = gsap.to(cube.rotation, { inertia: { y: { velocity: thrown, end: (value) => Math.round((value - home) / TURN) * TURN + home } }, duration: { min: 0.45, max: 1.5 } });
    const wait = Math.max(0.1, turn.duration() - 0.35);
    gsap.timeline({ onComplete: () => { cube.rotation.y = home; stop(); } })
      .to(cube.position, { y: 0.63, z: -0.09, duration: 0.6, ease: "bounce.out" }, wait)
      .to(lids[i].position, { y: 1.24, duration: 0.6, ease: "bounce.out" }, wait + 0.18);
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);

  function fit() {
    const width = host.clientWidth;
    if (!width) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(width, Math.round(width * 0.625 * (1 + ROOM)), false);
    draw();
  }
  canvas.className = "pan-3d";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.setProperty("--room", ROOM);
  host.append(canvas);
  fit();
  new ResizeObserver(fit).observe(host);
  /* The phone took the graphics away: the still picture comes back. */
  canvas.addEventListener("webglcontextlost", () => { host.classList.remove("is-3d"); canvas.remove(); });
  host.classList.add("is-3d");
  return { roll, get shown() { return shown; } };
};
