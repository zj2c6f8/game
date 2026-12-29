import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const $ = (id) => document.getElementById(id);
const loading = $("loading"), intro = $("intro"), hud = $("hud"), pauseMenu = $("pauseMenu");
const toastEl = $("toast"), locationLabel = $("locationLabel"), errorBox = $("errorBox");

let renderer, scene, camera, clock, player, horse, horseGroup, paused = true;
let yaw = 0, pitch = 0.22, mounted = false, jumpVelocity = 0, onGround = true;
const keys = Object.create(null);
const colliders = [];
const worldLimit = 225;

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}
function toast(message) {
  toastEl.textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toastEl.textContent = "Explore the ancient land", 2600);
}
function material(color, roughness = 0.9, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}
function addMesh(geometry, mat, parent, x, y, z, cast = true) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function createWorld() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9eb7a0);
  scene.fog = new THREE.FogExp2(0x9eb7a0, 0.0068);
  camera = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.1, 650);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  document.body.insertBefore(renderer.domElement, loading);

  scene.add(new THREE.HemisphereLight(0xd9ebff, 0x3c4a2d, 1.8));
  const sun = new THREE.DirectionalLight(0xffe4b2, 2.7);
  sun.position.set(-75, 105, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, near: 1, far: 260 });
  scene.add(sun);

  const rand = seededRandom(1938);
  const grass = material(0x536b3e);
  const terrain = new THREE.PlaneGeometry(500, 500, 100, 100);
  const p = terrain.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sin(x * .035) * 1.5 + Math.cos(y * .043) * 1.3 + Math.sin((x + y) * .019) * 1.1);
  }
  terrain.computeVertexNormals();
  const ground = new THREE.Mesh(terrain, grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Distant green ridges.
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2, r = 160 + rand() * 42, h = 20 + rand() * 28;
    const hill = addMesh(new THREE.ConeGeometry(23 + rand() * 22, h, 7),
      material(i % 2 ? 0x536b4b : 0x687b55), scene,
      Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r);
    hill.scale.z = 1.35;
  }

  // Reservoir with a sandy bank.
  const water = new THREE.Mesh(new THREE.CircleGeometry(29, 72),
    new THREE.MeshStandardMaterial({ color: 0x398f91, roughness: .2, metalness: .08, transparent: true, opacity: .88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(40, .13, -34); scene.add(water);
  const bank = new THREE.Mesh(new THREE.RingGeometry(29, 32, 72), material(0x9b9369));
  bank.rotation.x = -Math.PI / 2; bank.position.set(40, .1, -34); scene.add(bank);

  // Forest.
  const trunkMat = material(0x59402b);
  const leafMats = [material(0x285b35), material(0x397344), material(0x4e8041)];
  function makeTree(x, z, scale) {
    const tree = new THREE.Group();
    addMesh(new THREE.CylinderGeometry(.28 * scale, .48 * scale, 3.8 * scale, 7),
      trunkMat, tree, 0, 1.9 * scale, 0);
    for (let j = 0; j < 3; j++) {
      const crown = addMesh(new THREE.SphereGeometry((1.9 - j * .18) * scale, 9, 7),
        leafMats[Math.floor(rand() * leafMats.length)], tree,
        (rand() - .5) * .4 * scale, (4 + j * .72) * scale, (rand() - .5) * .4 * scale);
      crown.scale.y = .83;
    }
    tree.position.set(x, 0, z);
    scene.add(tree);
    colliders.push({ x, z, r: 1.25 * scale });
  }
  for (let i = 0; i < 290; i++) {
    const a = rand() * Math.PI * 2, r = 38 + rand() * 185;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - 40, z + 34) < 37 || Math.hypot(x, z - 12) < 12) continue;
    makeTree(x, z, .65 + rand() * .85);
  }

  // Rocks scattered around the forest.
  const rockMat = material(0x77796a);
  for (let i = 0; i < 85; i++) {
    const x = (rand() - .5) * 300, z = (rand() - .5) * 300;
    if (Math.hypot(x, z - 12) < 15) continue;
    const rock = addMesh(new THREE.DodecahedronGeometry(.8 + rand() * 1.8, 0),
      rockMat, scene, x, .65, z);
    rock.scale.y = .7;
  }

  createShrine();
  createPath();
  createWildlife(rand);
  createPlayer();
  createHorse();
  createSun();
}

function createShrine() {
  const stone = material(0x9b9278), darker = material(0x706a59);
  const shrine = new THREE.Group();
  addMesh(new THREE.BoxGeometry(19, 1, 15), stone, shrine, 0, .5, 0);
  addMesh(new THREE.BoxGeometry(15, 1.1, 11), darker, shrine, 0, 1.55, 0);
  addMesh(new THREE.BoxGeometry(11, 5, 8), stone, shrine, 0, 4.5, 0);
  addMesh(new THREE.BoxGeometry(12, .7, 9), stone, shrine, 0, 7.2, 0);
  for (let x = -6; x <= 6; x += 4) for (let z = -5; z <= 5; z += 5) {
    addMesh(new THREE.CylinderGeometry(.32, .42, 4, 10), stone, shrine, x, 3, z);
  }
  shrine.position.set(-26, 0, -25);
  scene.add(shrine);
  colliders.push({ x: -26, z: -25, r: 11 });
}

function createPath() {
  const stone = material(0x9a8e70);
  for (let i = 0; i < 32; i++) {
    const z = 22 - i * 2.2;
    const slab = addMesh(new THREE.BoxGeometry(3, .18, 1.8), stone, scene,
      -2 + Math.sin(i * .24) * 2, .12, z, false);
    slab.rotation.y = Math.sin(i) * .1;
  }
}

const wildlife = [];
function createWildlife(rand) {
  const deerMat = material(0x9b7047);
  for (let i = 0; i < 11; i++) {
    const deer = new THREE.Group();
    const torso = addMesh(new THREE.SphereGeometry(.68, 10, 8), deerMat, deer, 0, 1.2, 0);
    torso.scale.set(1, .7, 1.45);
    const neck = addMesh(new THREE.CylinderGeometry(.16, .25, .85, 7), deerMat, deer, 0, 1.75, -.72);
    neck.rotation.x = -.35;
    addMesh(new THREE.SphereGeometry(.25, 8, 8), deerMat, deer, 0, 2.13, -.95);
    for (const x of [-.38, .38]) for (const z of [-.6, .6]) {
      addMesh(new THREE.CylinderGeometry(.06, .085, .85, 6), deerMat, deer, x, .45, z);
    }
    deer.position.set((rand() - .5) * 100, 0, -28 - rand() * 95);
    deer.userData.phase = rand() * 6;
    scene.add(deer);
    wildlife.push(deer);
  }
}

function createPlayer() {
  player = new THREE.Group();
  const bodyMat = material(0x963522), gold = material(0xd8ad4e), skin = material(0xb8794f), cream = material(0xe6d5a2);
  addMesh(new THREE.CylinderGeometry(.45, .6, 1.4, 10), bodyMat, player, 0, 1.6, 0);
  addMesh(new THREE.SphereGeometry(.4, 14, 12), skin, player, 0, 2.55, 0);
  addMesh(new THREE.ConeGeometry(.4, .62, 7), gold, player, 0, 3.08, 0);
  const sash = addMesh(new THREE.TorusGeometry(.48, .08, 6, 12), gold, player, 0, 1.8, 0);
  sash.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    const arm = addMesh(new THREE.CylinderGeometry(.15, .19, .85, 8), cream, player, side * .58, 1.68, 0);
    arm.rotation.z = side * .25;
    addMesh(new THREE.CylinderGeometry(.18, .21, .82, 8), material(0x45352a), player, side * .23, .46, 0);
  }
  player.position.set(0, 0, 12);
  scene.add(player);
}

function createHorse() {
  horse = new THREE.Group();
  const brown = material(0x593b28), dark = material(0x241a14);
  addMesh(new THREE.BoxGeometry(1.7, 1.1, 2.8), brown, horse, 0, 1.45, 0);
  addMesh(new THREE.SphereGeometry(.57, 12, 10), brown, horse, 0, 2.12, -1.35).scale.set(.8, 1.1, .8);
  const neck = addMesh(new THREE.CylinderGeometry(.2, .32, 1.25, 8), brown, horse, 0, 2.6, -1.3);
  neck.rotation.x = -.22;
  addMesh(new THREE.SphereGeometry(.34, 10, 8), brown, horse, 0, 3.15, -1.45);
  addMesh(new THREE.ConeGeometry(.3, .75, 7), dark, horse, 0, 3.55, -1.4);
  for (const x of [-.57, .57]) for (const z of [-.85, .85]) {
    const leg = addMesh(new THREE.CylinderGeometry(.11, .15, 1.2, 7), brown, horse, x, .62, z);
    leg.userData.leg = true;
  }
  horse.position.set(5, 0, 15);
  horse.visible = false;
  scene.add(horse);
  horseGroup = horse;
}

function createSun() {
  const orb = new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe4a1 }));
  orb.position.set(-105, 90, -145);
  scene.add(orb);
}

function isBlocked(x, z) {
  if (Math.hypot(x - 40, z + 34) < 28.5) return true;
  return colliders.some(c => Math.hypot(x - c.x, z - c.z) < c.r);
}
function updateLocation() {
  const x = player.position.x, z = player.position.z;
  let label = "Royal forest";
  if (Math.hypot(x + 26, z + 25) < 32) label = "Ancient stone shrine";
  else if (Math.hypot(x - 40, z + 34) < 45) label = "Ancient reservoir";
  else if (z > 0 && z < 40 && Math.abs(x) < 25) label = "Royal forest path";
  locationLabel.textContent = label;
}
function setMounted(value) {
  if (value && Math.hypot(player.position.x - horse.position.x, player.position.z - horse.position.z) > 5) {
    toast("Move closer to your horse first");
    return;
  }
  mounted = value;
  horse.visible = mounted;
  if (mounted) {
    player.position.copy(horse.position);
    toast("You mounted your horse");
  } else {
    player.position.y = 0;
    player.position.x += 1.2;
    toast("You dismounted");
  }
}
function toggleHorse() {
  if (mounted) setMounted(false);
  else if (Math.hypot(player.position.x - horse.position.x, player.position.z - horse.position.z) <= 5) setMounted(true);
  else {
    horse.visible = true;
    toast("Your horse is waiting nearby");
  }
}
function jump() {
  if (!mounted && onGround && !paused) {
    jumpVelocity = 7.2;
    onGround = false;
  }
}

function update(dt) {
  const forward = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const side = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const moving = forward !== 0 || side !== 0;
  const target = mounted ? horse : player;
  if (moving) {
    const direction = new THREE.Vector3(side, 0, -forward).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const speed = mounted ? 12.5 : 6.2;
    const nx = THREE.MathUtils.clamp(target.position.x + direction.x * speed * dt, -worldLimit, worldLimit);
    const nz = THREE.MathUtils.clamp(target.position.z + direction.z * speed * dt, -worldLimit, worldLimit);
    if (!isBlocked(nx, nz)) {
      target.position.x = nx; target.position.z = nz;
    }
    target.rotation.y = Math.atan2(-direction.x, -direction.z);
    if (mounted) player.rotation.y = target.rotation.y;
  }
  if (!mounted) {
    if (!onGround) {
      player.position.y += jumpVelocity * dt;
      jumpVelocity -= 19 * dt;
      if (player.position.y <= 0) { player.position.y = 0; jumpVelocity = 0; onGround = true; }
    }
  } else {
    player.position.set(horse.position.x, 1.55, horse.position.z);
    player.rotation.y = horse.rotation.y;
  }
  const focus = mounted ? horse.position : player.position;
  const lookAt = new THREE.Vector3(focus.x, focus.y + (mounted ? 2.8 : 2.05), focus.z);
  const distance = mounted ? 12 : 9.5;
  const offset = new THREE.Vector3(Math.sin(yaw) * distance, 3.5 + pitch * 5, Math.cos(yaw) * distance);
  camera.position.lerp(new THREE.Vector3(lookAt.x + offset.x, lookAt.y + offset.y, lookAt.z + offset.z), .09);
  camera.lookAt(lookAt);
  wildlife.forEach((animal, i) => {
    animal.position.x += Math.sin(clock.elapsedTime * .32 + animal.userData.phase) * dt * .22;
    animal.rotation.y = Math.sin(clock.elapsedTime * .25 + i) * .08;
  });
  updateLocation();
}

function animate() {
  requestAnimationFrame(animate);
  if (!renderer || paused) return;
  const dt = Math.min(clock.getDelta(), .04);
  update(dt);
  renderer.render(scene, camera);
}
function beginGame() {
  intro.classList.add("hidden");
  hud.classList.remove("hidden");
  paused = false;
  clock = new THREE.Clock();
  toast("Your journey through the ancient island begins");
  animate();
}
function pauseGame() {
  paused = true;
  pauseMenu.classList.remove("hidden");
}
function resumeGame() {
  pauseMenu.classList.add("hidden");
  paused = false;
  clock = new THREE.Clock();
  animate();
}
function setupInput() {
  addEventListener("keydown", e => {
    const key = e.key.toLowerCase();
    keys[key] = true;
    if (key === " " || key === "spacebar") { e.preventDefault(); jump(); }
    if (key === "e") toggleHorse();
    if (key === "escape" && !intro.classList.contains("hidden")) return;
    if (key === "escape" && !paused) pauseGame();
    else if (key === "escape" && paused && pauseMenu.classList.contains("hidden") === false) resumeGame();
  });
  addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);
  document.querySelectorAll(".touch-btn").forEach(button => {
    const key = button.dataset.key;
    button.addEventListener("pointerdown", e => { e.preventDefault(); keys[key] = true; button.setPointerCapture(e.pointerId); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(type =>
      button.addEventListener(type, () => keys[key] = false));
  });
  $("touchJump").addEventListener("click", jump);
  $("touchHorse").addEventListener("click", toggleHorse);

  let dragging = false, lastX = 0, lastY = 0;
  renderer.domElement.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener("pointermove", e => {
    if (!dragging || paused) return;
    yaw -= (e.clientX - lastX) * .004;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * .002, -.08, .65);
    lastX = e.clientX; lastY = e.clientY;
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type =>
    renderer.domElement.addEventListener(type, () => dragging = false));
  $("startButton").addEventListener("click", beginGame);
  $("resumeButton").addEventListener("click", resumeGame);
}

try {
  createWorld();
  setupInput();
  loading.classList.add("hidden");
  intro.classList.remove("hidden");
  addEventListener("resize", () => {
    if (!camera || !renderer) return;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
} catch (error) {
  console.error(error);
  showError("The 3D game could not start. Please open it in a modern browser with WebGL enabled. " + error.message);
}
