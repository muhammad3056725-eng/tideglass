import * as THREE from "three";
import { COLORS } from "./config.js";
import { createNoiseNormalMap } from "./terrain.js";
import { addFresnel } from "./rendering.js";

export function createSkiff(scene) {
  const group = new THREE.Group();
  group.position.set(0, 1.3, 0);
  scene.add(group);

  const hullMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.hull,
    roughness: 0.38,
    metalness: 0.62,
    normalMap: createNoiseNormalMap("TIDEGLASS-HULL", 128, 10),
    normalScale: new THREE.Vector2(0.28, 0.28),
  });
  hullMaterial.normalMap.repeat.set(2, 1.5);
  addFresnel(hullMaterial, 0x78f0cf, 0.85, 3.2);

  const darkMaterial = new THREE.MeshStandardMaterial({
    color: 0x18343a,
    roughness: 0.54,
    metalness: 0.48,
  });
  const glowMaterial = new THREE.MeshBasicMaterial({ color: COLORS.mint, toneMapped: false });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.74, 2.3, 5, 12), hullMaterial);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(0.84, 0.76, 1);
  hull.position.y = 0.2;
  group.add(hull);

  const cockpitMaterial = new THREE.MeshStandardMaterial({
    color: 0x18343a,
    roughness: 0.16,
    metalness: 0.48,
    emissive: 0x143d3d,
    emissiveIntensity: 0.35,
  });
  addFresnel(cockpitMaterial, 0x82edda, 0.65, 2.8);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 14), cockpitMaterial);
  cockpit.scale.set(0.83, 0.58, 1.12);
  cockpit.position.set(0, 0.55, -0.32);
  group.add(cockpit);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.29, 2.2, 12), darkMaterial);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(side * 1.07, -0.1, 0.15);
    group.add(pod);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), glowMaterial);
    lamp.position.set(side * 1.1, 0.01, -1.05);
    group.add(lamp);
  }

  const underglow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), glowMaterial);
  underglow.rotation.x = -Math.PI / 2;
  underglow.scale.set(1.2, 1, 1);
  underglow.position.y = -0.5;
  group.add(underglow);

  group.traverse((object) => {
    if (object.isMesh && object !== underglow) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  return {
    group,
    hullMaterial,
    cockpitMaterial,
    fresnelMaterials: [hullMaterial, cockpitMaterial],
    shadowReceivers: group.children.filter((child) => child.isMesh && child !== underglow),
  };
}
