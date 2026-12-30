import * as THREE from "three";
import { SimplexNoise } from "./noise.js";
import { WATER_LEVEL } from "./config.js";

const TERRAIN_SIZE = 600;
const GRID_SEGMENTS = 240;
const NORMAL_MAP_NOISE_OPTIONS = Object.freeze({ octaves: 4 });

function tileableNoise(noise, u, v, frequency) {
  const wrappedU = ((u % 1) + 1) % 1;
  const wrappedV = ((v % 1) + 1) % 1;
  const blendU = THREE.MathUtils.smoothstep(wrappedU, 0, 1);
  const blendV = THREE.MathUtils.smoothstep(wrappedV, 0, 1);
  const x = wrappedU * frequency;
  const y = wrappedV * frequency;
  const top = THREE.MathUtils.lerp(
    noise.fbm2(x, y, NORMAL_MAP_NOISE_OPTIONS),
    noise.fbm2(x - frequency, y, NORMAL_MAP_NOISE_OPTIONS),
    blendU,
  );
  const bottom = THREE.MathUtils.lerp(
    noise.fbm2(x, y - frequency, NORMAL_MAP_NOISE_OPTIONS),
    noise.fbm2(x - frequency, y - frequency, NORMAL_MAP_NOISE_OPTIONS),
    blendU,
  );
  return THREE.MathUtils.lerp(top, bottom, blendV);
}

export function createNoiseNormalMap(seed, size = 128, frequency = 7) {
  const noise = new SimplexNoise(seed);
  const pixels = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      heights[y * size + x] = tileableNoise(noise, x / size, y / size, frequency);
    }
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const left = heights[y * size + (x + size - 1) % size];
      const right = heights[y * size + (x + 1) % size];
      const above = heights[((y + size - 1) % size) * size + x];
      const below = heights[((y + 1) % size) * size + x];
      const slopeX = (right - left) * 5;
      const slopeY = (below - above) * 5;
      const inverseLength = 1 / Math.hypot(slopeX, slopeY, 1);
      const pixel = (y * size + x) * 4;
      pixels[pixel] = Math.round(((-slopeX * inverseLength) * 0.5 + 0.5) * 255);
      pixels[pixel + 1] = Math.round(((-slopeY * inverseLength) * 0.5 + 0.5) * 255);
      pixels[pixel + 2] = Math.round((inverseLength * 0.5 + 0.5) * 255);
      pixels[pixel + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createNoiseFieldTexture(seed, size = 128, frequency = 6) {
  const noise = new SimplexNoise(seed);
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = tileableNoise(noise, x / size, y / size, frequency);
      const channel = Math.round((value * 0.5 + 0.5) * 255);
      const pixel = (y * size + x) * 4;
      pixels[pixel] = channel;
      pixels[pixel + 1] = channel;
      pixels[pixel + 2] = channel;
      pixels[pixel + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createShoreRoughnessMap() {
  const width = 256;
  const pixels = new Uint8Array(width * 4);
  const minimumHeight = WATER_LEVEL - 4;
  const heightRange = 9;
  for (let x = 0; x < width; x += 1) {
    const height = (x / (width - 1)) * heightRange + minimumHeight;
    const dryBlend = THREE.MathUtils.smoothstep(height, WATER_LEVEL - 0.9, WATER_LEVEL + 1.8);
    const roughness = THREE.MathUtils.lerp(0.14, 0.92, dryBlend);
    const pixel = x * 4;
    const channel = Math.round(roughness * 255);
    pixels[pixel] = channel;
    pixels[pixel + 1] = channel;
    pixels[pixel + 2] = channel;
    pixels[pixel + 3] = 255;
  }

  const texture = new THREE.DataTexture(pixels, width, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  texture.channel = 1;
  return texture;
}

export function createTerrain(scene, seed = "TIDEGLASS-FIELD-TEST") {
  const noise = new SimplexNoise(seed);
  const broadNoiseOptions = Object.freeze({ octaves: 4 });
  const detailNoiseOptions = Object.freeze({ octaves: 3 });
  const geometry = new THREE.BufferGeometry();
  const vertexCount = (GRID_SEGMENTS + 1) ** 2;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const baseColors = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const roughnessUvs = new Float32Array(vertexCount * 2);
  const vertexAO = new Float32Array(vertexCount);
  const indices = [];
  const color = new THREE.Color();
  const lowColor = new THREE.Color(0x263f42);
  const shoreColor = new THREE.Color(0x596958);
  const highColor = new THREE.Color(0x9a9179);
  const peakColor = new THREE.Color(0xc6b594);
  let noiseEnabled = true;
  let vertexAOEnabled = false;

  function heightAt(x, z) {
    if (!noiseEnabled) return 0;
    const broad = noise.fbm2(x * 0.012, z * 0.012, broadNoiseOptions) * 5.2;
    const detail = noise.fbm2(x * 0.037 + 17.4, z * 0.037 - 9.2, detailNoiseOptions) * 1.35;
    const ridges = (1 - Math.abs(noise.simplex2(x * 0.021 - 31, z * 0.021 + 6))) * 1.4;
    const rawHeight = broad + detail + ridges - 0.8;
    const distanceFromStart = Math.hypot(x, z);
    const blend = THREE.MathUtils.smoothstep(distanceFromStart, 7, 20);
    return rawHeight * blend;
  }

  function colorAt(height) {
    if (height < 0.5) {
      color.lerpColors(lowColor, shoreColor, THREE.MathUtils.smoothstep(height, -4, 0.5));
    } else if (height < 5) {
      color.lerpColors(shoreColor, highColor, THREE.MathUtils.smoothstep(height, 0.5, 5));
    } else {
      color.lerpColors(highColor, peakColor, THREE.MathUtils.smoothstep(height, 5, 10));
    }
    return color;
  }

  let vertex = 0;
  for (let row = 0; row <= GRID_SEGMENTS; row += 1) {
    const z = (row / GRID_SEGMENTS - 0.5) * TERRAIN_SIZE;
    for (let column = 0; column <= GRID_SEGMENTS; column += 1) {
      const x = (column / GRID_SEGMENTS - 0.5) * TERRAIN_SIZE;
      const height = heightAt(x, z);
      positions[vertex * 3] = x;
      positions[vertex * 3 + 1] = height;
      positions[vertex * 3 + 2] = z;

      uvs[vertex * 2] = column / GRID_SEGMENTS;
      uvs[vertex * 2 + 1] = row / GRID_SEGMENTS;
      roughnessUvs[vertex * 2] = THREE.MathUtils.clamp((height - (WATER_LEVEL - 4)) / 9, 0, 1);
      roughnessUvs[vertex * 2 + 1] = 0.5;

      const vertexColor = colorAt(height);
      colors[vertex * 3] = vertexColor.r;
      colors[vertex * 3 + 1] = vertexColor.g;
      colors[vertex * 3 + 2] = vertexColor.b;
      const neighborhood = (
        heightAt(x - 3, z)
        + heightAt(x + 3, z)
        + heightAt(x, z - 3)
        + heightAt(x, z + 3)
      ) * 0.25;
      vertexAO[vertex] = 1 - THREE.MathUtils.smoothstep(neighborhood - height, 0, 2.5) * 0.32;
      vertex += 1;
    }
  }

  const rowLength = GRID_SEGMENTS + 1;
  for (let row = 0; row < GRID_SEGMENTS; row += 1) {
    for (let column = 0; column < GRID_SEGMENTS; column += 1) {
      const a = row * rowLength + column;
      const b = a + 1;
      const d = a + rowLength;
      const c = d + 1;
      indices.push(a, d, b, b, d, c);
    }
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  baseColors.set(colors);
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute("uv1", new THREE.BufferAttribute(roughnessUvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const normalMap = createNoiseNormalMap(`${seed}-rock`, 128, 7);
  normalMap.repeat.set(11, 11);
  const roughnessMap = createShoreRoughnessMap();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      roughnessMap,
      normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      metalness: 0.08,
    }),
  );
  mesh.name = "procedural-terrain";
  scene.add(mesh);

  function setVertexAO(enabled) {
    vertexAOEnabled = enabled;
    const currentColors = geometry.attributes.color.array;
    for (let index = 0; index < vertexCount; index += 1) {
      const ao = vertexAOEnabled ? vertexAO[index] : 1;
      currentColors[index * 3] = baseColors[index * 3] * ao;
      currentColors[index * 3 + 1] = baseColors[index * 3 + 1] * ao;
      currentColors[index * 3 + 2] = baseColors[index * 3 + 2] * ao;
    }
    geometry.attributes.color.needsUpdate = true;
  }

  function setNoiseEnabled(enabled) {
    noiseEnabled = enabled;
    mesh.visible = enabled;
  }

  return { mesh, heightAt, setNoiseEnabled, setVertexAO };
}
