import * as THREE from "three";
import { SimplexNoise } from "./noise.js";
import { WATER_LEVEL } from "./config.js";
import { addFresnel } from "./rendering.js";

export const SALVAGE_LOGS = Object.freeze([
  { id: "probe-01", name: "Lumen Pollen", zone: "Glass Shallows", x: 28, z: -18, log: "Its solar veil has grown a film of salt crystals that scatter the moonlight into a pale green spectrum. The probe recorded a warm current beneath water cold enough to freeze its casing." },
  { id: "probe-02", name: "Tidal Clock", zone: "Glass Shallows", x: -42, z: -25, log: "The clock kept counting after its atomic standard failed, apparently synchronizing itself to the local tide. Its final note describes a second, slower pulse arriving from below the seabed." },
  { id: "probe-03", name: "Silt Choir", zone: "Glass Shallows", x: 54, z: 20, log: "A bank of ceramic microphones captured a low chord whenever the moon crossed the horizon. The sound has no matching vibration in the surrounding rock." },
  { id: "probe-04", name: "Mirror Seed", zone: "Glass Shallows", x: -30, z: 42, log: "A sealed seed capsule contains a glassy husk with no detectable genetic material. Its interior is warmer at night, though the capsule has no power source." },
  { id: "probe-05", name: "Basalt Atlas", zone: "Basalt Teeth", x: 78, z: -62, log: "The mapping probe found sharp basalt spires arranged in a spiral too regular for ordinary erosion. Tiny magnetic reversals appear in the stone at every turn." },
  { id: "probe-06", name: "Cinder Lens", zone: "Basalt Teeth", x: 106, z: 30, log: "Its lens is coated in a black glass that absorbs every wavelength except a thin band of blue. That band points toward a trench absent from all orbital charts." },
  { id: "probe-07", name: "Fault Lantern", zone: "Basalt Teeth", x: -92, z: 84, log: "The lantern's power core is intact, but it emitted no light until lifted clear of the ground. The rock beneath it carries a fresh seam of metallic dust." },
  { id: "probe-08", name: "Echo Spool", zone: "Basalt Teeth", x: -118, z: -40, log: "The spool contains a single returning sonar pulse that arrives nine minutes before it is sent. Its casing is scratched from the inside." },
  { id: "probe-09", name: "Abyss Gauge", zone: "Night Trench", x: 165, z: 20, log: "The pressure gauge registered a depth greater than the moon's measured radius. A second sensor insists the probe was suspended in open air." },
  { id: "probe-10", name: "Pale Current", zone: "Night Trench", x: -180, z: -30, log: "A ribbon of luminous sediment trails from the probe into water with no detectable flow. Samples taken from the ribbon evaporate into cold, clean vapor." },
  { id: "probe-11", name: "Quiet Array", zone: "Night Trench", x: 135, z: -130, log: "Every antenna in the array points toward the moon's dark pole, although its gyroscopes report no movement. The data archive contains one blank minute repeated six thousand times." },
  { id: "probe-12", name: "Last Buoy", zone: "Night Trench", x: -125, z: -145, log: "The buoy's recorder ends with a calm report that the tide has stopped rising. Its beacon continued blinking after the recovery team removed the battery." },
]);

export function zoneAt(x, z) {
  const distance = Math.hypot(x, z);
  if (distance < 65) return "Glass Shallows";
  if (distance < 150) return "Basalt Teeth";
  return "Night Trench";
}

export function createSalvageField(scene, terrain, seed) {
  const jitter = new SimplexNoise(seed);
  const materials = [
    new THREE.MeshStandardMaterial({ color: 0x82e3c6, roughness: 0.3, metalness: 0.48, emissive: 0x0b3934, emissiveIntensity: 0.4 }),
    new THREE.MeshStandardMaterial({ color: 0xd89c69, roughness: 0.36, metalness: 0.54, emissive: 0x3b1f17, emissiveIntensity: 0.36 }),
    new THREE.MeshStandardMaterial({ color: 0xb5a5ed, roughness: 0.26, metalness: 0.62, emissive: 0x241c4c, emissiveIntensity: 0.46 }),
  ];
  for (const material of materials) addFresnel(material, material.color, 0.9, 2.5);

  const geometries = [
    new THREE.IcosahedronGeometry(0.72, 0),
    new THREE.OctahedronGeometry(0.8, 0),
  ];
  const items = SALVAGE_LOGS.map((record, index) => {
    const x = record.x + jitter.simplex2(index * 3.1, 7.4) * 4;
    const z = record.z + jitter.simplex2(index * 5.7, -2.6) * 4;
    const y = Math.max(terrain.heightAt(x, z), WATER_LEVEL) + 0.75;
    const materialIndex = record.zone === "Glass Shallows" ? 0 : record.zone === "Basalt Teeth" ? 1 : 2;
    const mesh = new THREE.Mesh(geometries[index % geometries.length], materials[materialIndex]);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.baseY = y;
    scene.add(mesh);
    return { ...record, x, z, mesh, scanned: false, collected: false };
  });

  function reset() {
    for (const item of items) {
      item.scanned = false;
      item.collected = false;
      item.mesh.visible = true;
    }
  }

  function update(delta, clock, waterLevel) {
    for (const item of items) {
      if (item.collected) continue;
      item.mesh.rotation.y += delta * (0.5 + (item.id.charCodeAt(6) % 4) * 0.1);
      item.mesh.rotation.x = Math.sin(clock + item.x * 0.02) * 0.12;
      const surfaceHeight = Math.max(terrain.heightAt(item.x, item.z), waterLevel) + 0.75;
      item.mesh.position.y = surfaceHeight + Math.sin(clock * 1.7 + item.z) * 0.12;
    }
  }

  return { items, materials, reset, update };
}
