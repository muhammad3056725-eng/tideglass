import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { COLORS, FLIGHT, WATER_LEVEL } from "./config.js";
import { createTerrain } from "./terrain.js";
import { setFresnelEnabled } from "./rendering.js";
import { createGame } from "./game.js";
import { createUI } from "./ui.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { getDailySeed } from "./save.js";
import { createSkiff } from "./skiff.js";
import { createWater } from "./water.js";

const gameRoot = document.querySelector("#game");
const loading = document.querySelector("#loading");
const flightReadout = document.querySelector("#flight-readout");

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.deepSpace);
scene.fog = new THREE.Fog(COLORS.deepSpace, 48, 190);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, FLIGHT.cameraHeight, FLIGHT.cameraDistance);

let quality = "high";
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
gameRoot.prepend(renderer.domElement);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtaoPass = new GTAOPass(
  scene,
  camera,
  window.innerWidth * renderer.getPixelRatio(),
  window.innerHeight * renderer.getPixelRatio(),
);
gtaoPass.updateGtaoMaterial({ radius: 1.7, distanceFallOff: 1.5, scale: 1.1, samples: 8 });
gtaoPass.updatePdMaterial({ samples: 8 });
gtaoPass.blendIntensity = 0.8;
composer.addPass(gtaoPass);
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight(0xb4e5dc, 0x14222a, 1.35));

const sun = new THREE.DirectionalLight(0xffe7bd, 3.2);
const sunOffset = new THREE.Vector3(-34, 58, -42);
sun.position.copy(sunOffset);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -48;
sun.shadow.camera.right = 48;
sun.shadow.camera.top = 48;
sun.shadow.camera.bottom = -48;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 160;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 4;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun);
scene.add(sun.target);

const sunVisual = new THREE.Mesh(
  new THREE.SphereGeometry(3.8, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xffddaa, toneMapped: false }),
);
sunVisual.position.copy(sun.position).multiplyScalar(1.55);
scene.add(sunVisual);

const skyGlow = new THREE.Mesh(
  new THREE.SphereGeometry(6.5, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xeca978, transparent: true, opacity: 0.09, toneMapped: false }),
);
skyGlow.position.copy(sunVisual.position);
scene.add(skyGlow);

const dailySeed = getDailySeed();
const terrain = createTerrain(scene, dailySeed);
terrain.mesh.castShadow = true;
terrain.mesh.receiveShadow = true;

const basePad = new THREE.Mesh(
  new THREE.CylinderGeometry(5.5, 6.3, 0.42, 32),
  new THREE.MeshStandardMaterial({ color: 0x27464a, roughness: 0.42, metalness: 0.58, emissive: 0x102b2c, emissiveIntensity: 0.25 }),
);
basePad.position.set(0, 0.08, 0);
basePad.castShadow = true;
basePad.receiveShadow = true;
scene.add(basePad);

const baseRing = new THREE.Mesh(
  new THREE.TorusGeometry(6.8, 0.11, 8, 64),
  new THREE.MeshBasicMaterial({ color: COLORS.mint, toneMapped: false }),
);
baseRing.rotation.x = Math.PI / 2;
baseRing.position.y = 0.32;
scene.add(baseRing);

const waterController = createWater(scene, renderer, WATER_LEVEL, COLORS.sea, dailySeed);
const water = waterController.mesh;
const renderGtao = gtaoPass.render.bind(gtaoPass);
gtaoPass.render = (...args) => {
  const wasVisible = water.visible;
  water.visible = false;
  try {
    renderGtao(...args);
  } finally {
    water.visible = wasVisible;
  }
};

const {
  group: skiff,
  hullMaterial,
  fresnelMaterials: skiffFresnelMaterials,
} = createSkiff(scene);
const audio = createAudio();

const ui = createUI();
const game = createGame({
  scene,
  skiff,
  terrain,
  ui,
  audio,
  seed: dailySeed,
  onCollect: () => audio.play("salvage"),
});
const input = createInput();

const stars = new THREE.BufferGeometry();
const starPositions = new Float32Array(900 * 3);
for (let i = 0; i < 900; i += 1) {
  const radius = 130 + Math.random() * 110;
  const angle = Math.random() * Math.PI * 2;
  starPositions[i * 3] = Math.cos(angle) * radius;
  starPositions[i * 3 + 1] = 18 + Math.random() * 130;
  starPositions[i * 3 + 2] = Math.sin(angle) * radius;
}
stars.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const starField = new THREE.Points(
  stars,
  new THREE.PointsMaterial({ color: 0xc5e4de, size: 0.48, sizeAttenuation: true, transparent: true, opacity: 0.78 }),
);
scene.add(starField);

const keys = new Set();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const cameraOffset = new THREE.Vector3();
const targetLook = new THREE.Vector3();
const qualityToggle = document.querySelector("#quality-toggle");
const fpsCounter = document.querySelector("#fps-counter");
const debugPanel = document.querySelector("#debug-panel");
const debugFeatures = new Map(
  [...debugPanel.querySelectorAll("[data-feature]")].map((input) => [input.dataset.feature, input]),
);
const hullNormalMap = hullMaterial.normalMap;
const rockNormalMap = terrain.mesh.material.normalMap;
const shoreRoughnessMap = terrain.mesh.material.roughnessMap;
const fresnelMaterials = [...skiffFresnelMaterials, ...game.salvageMaterials];
let fpsFrames = 0;
let fpsElapsed = 0;
let lastFrame = performance.now();

window.addEventListener("keydown", (event) => {
  if (event.code === "Backquote") {
    event.preventDefault();
    debugPanel.hidden = !debugPanel.hidden;
    return;
  }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }
  keys.add(event.key.toLowerCase());
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => keys.clear());

function updateAO() {
  const enabled = debugFeatures.get("ao").checked;
  terrain.setVertexAO(quality === "low" && enabled);
  gtaoPass.enabled = quality === "high" && enabled;
}

function setQuality(nextQuality) {
  quality = nextQuality;
  qualityToggle.textContent = `QUALITY: ${quality.toUpperCase()}`;
  sun.shadow.mapSize.set(quality === "low" ? 1024 : 2048, quality === "low" ? 1024 : 2048);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
  updateAO();
  resize();
}

qualityToggle.addEventListener("click", () => {
  setQuality(quality === "high" ? "low" : "high");
});

debugFeatures.get("noise").addEventListener("change", (event) => {
  terrain.setNoiseEnabled(event.currentTarget.checked);
});
debugFeatures.get("normal").addEventListener("change", (event) => {
  const enabled = event.currentTarget.checked;
  terrain.mesh.material.normalMap = enabled ? rockNormalMap : null;
  hullMaterial.normalMap = enabled ? hullNormalMap : null;
  terrain.mesh.material.needsUpdate = true;
  hullMaterial.needsUpdate = true;
});
debugFeatures.get("roughness").addEventListener("change", (event) => {
  terrain.mesh.material.roughnessMap = event.currentTarget.checked ? shoreRoughnessMap : null;
  terrain.mesh.material.needsUpdate = true;
});
debugFeatures.get("ao").addEventListener("change", updateAO);
debugFeatures.get("shadows").addEventListener("change", (event) => {
  renderer.shadowMap.enabled = event.currentTarget.checked;
  sun.castShadow = event.currentTarget.checked;
});
debugFeatures.get("reflection").addEventListener("change", (event) => {
  water.visible = event.currentTarget.checked;
});
debugFeatures.get("fresnel").addEventListener("change", (event) => {
  setFresnelEnabled(fresnelMaterials, event.currentTarget.checked);
});
debugFeatures.get("tone").addEventListener("change", (event) => {
  renderer.toneMapping = event.currentTarget.checked ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
});

function updateFlight(delta) {
  if (game.state !== "playing") return;
  const touchMovement = input.getMovement();
  direction.set(
    Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")) + touchMovement.x,
    0,
    Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup")) + touchMovement.z,
  );

  if (direction.lengthSq() > 1) direction.normalize();
  velocity.x += direction.x * FLIGHT.acceleration * game.engineMultiplier * delta;
  velocity.z += direction.z * FLIGHT.acceleration * game.engineMultiplier * delta;
  velocity.x *= Math.exp(-FLIGHT.drag * delta);
  velocity.z *= Math.exp(-FLIGHT.drag * delta);
  const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
  const maxSpeed = FLIGHT.maxSpeed * game.engineMultiplier;
  if (horizontalSpeed > maxSpeed) {
    velocity.x *= maxSpeed / horizontalSpeed;
    velocity.z *= maxSpeed / horizontalSpeed;
  }

  skiff.position.x += velocity.x * delta;
  skiff.position.z += velocity.z * delta;
  const groundHeight = Math.max(
    terrain.heightAt(skiff.position.x, skiff.position.z),
    game.tideLevel,
  );
  const hoverHeight = groundHeight + 1.3;
  if (keys.has(" ") || game.isActionPressed) {
    velocity.y = Math.min(velocity.y + FLIGHT.liftAcceleration * delta, 4.5);
  } else velocity.y += (hoverHeight - skiff.position.y) * 3 * delta - velocity.y * 2.5 * delta;

  skiff.position.y += velocity.y * delta;
  const floor = groundHeight + 0.9;
  const ceiling = groundHeight + FLIGHT.maxHeight;
  skiff.position.y = THREE.MathUtils.clamp(skiff.position.y, floor, ceiling);
  if (skiff.position.y === floor && velocity.y < 0) velocity.y = 0;

  const targetYaw = Math.atan2(-velocity.x, -velocity.z);
  skiff.rotation.y = THREE.MathUtils.damp(skiff.rotation.y, targetYaw, 3.6, delta);
  skiff.rotation.z = THREE.MathUtils.damp(skiff.rotation.z, -direction.x * 0.22, 4, delta);
  skiff.rotation.x = THREE.MathUtils.damp(skiff.rotation.x, direction.z * 0.07, 3, delta);

  sun.position.copy(skiff.position).add(sunOffset);
  sun.target.position.copy(skiff.position);
  sun.target.updateMatrixWorld();
  sunVisual.position.copy(skiff.position).addScaledVector(sunOffset, 1.55);
  skyGlow.position.copy(sunVisual.position);

  cameraOffset.set(0, FLIGHT.cameraHeight, FLIGHT.cameraDistance);
  cameraOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), skiff.rotation.y);
  const desiredCamera = skiff.position.clone().add(cameraOffset);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-3.5 * delta));
  targetLook.copy(skiff.position).add(new THREE.Vector3(0, 0.4, -4).applyAxisAngle(new THREE.Vector3(0, 1, 0), skiff.rotation.y));
  camera.lookAt(targetLook);

  flightReadout.textContent = `X ${Math.round(skiff.position.x).toString().padStart(3, "0")} · Z ${Math.round(-skiff.position.z).toString().padStart(3, "0")}`;
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const pixelRatio = Math.min(window.devicePixelRatio, quality === "low" ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);
  waterController.resize();
}

window.addEventListener("resize", resize);

function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  fpsFrames += 1;
  fpsElapsed += delta;
  if (fpsElapsed >= 0.5) {
    fpsCounter.textContent = `${Math.round(fpsFrames / fpsElapsed)} FPS`;
    fpsFrames = 0;
    fpsElapsed = 0;
  }
  waterController.update(now / 1000);
  input.setEnabled(game.state === "playing");
  game.update(delta);
  waterController.setLevel(game.tideLevel);
  updateFlight(delta);
  composer.render();
}

requestAnimationFrame(animate);
loading.classList.add("is-ready");
