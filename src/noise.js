const GRADIENTS = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [1, 0], [-1, 0],
  [0, 1], [0, -1], [0, 1], [0, -1],
];

function hashSeed(seed) {
  if (Number.isInteger(seed)) return seed >>> 0;
  let hash = 2166136261;
  for (const character of String(seed)) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function fastFloor(value) {
  return Math.floor(value);
}

function corner(permutation, baseX, baseY, offsetX, offsetY, x, y) {
  let attenuation = 0.5 - x * x - y * y;
  if (attenuation <= 0) return 0;
  const gradientIndex = permutation[baseX + offsetX + permutation[baseY + offsetY]] % 12;
  const gradient = GRADIENTS[gradientIndex];
  attenuation *= attenuation;
  return attenuation * attenuation * (gradient[0] * x + gradient[1] * y);
}

export class SimplexNoise {
  constructor(seed = 1) {
    const random = seededRandom(seed);
    const values = Array.from({ length: 256 }, (_, index) => index);
    for (let index = values.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
    }
    this.permutation = new Uint8Array(512);
    for (let index = 0; index < 512; index += 1) {
      this.permutation[index] = values[index & 255];
    }
  }

  simplex2(x, y) {
    const skew = (x + y) * 0.3660254037844386;
    const cellX = fastFloor(x + skew);
    const cellY = fastFloor(y + skew);
    const unskew = (cellX + cellY) * 0.21132486540518713;
    const x0 = x - (cellX - unskew);
    const y0 = y - (cellY - unskew);
    const stepX = x0 > y0 ? 1 : 0;
    const stepY = 1 - stepX;
    const x1 = x0 - stepX + 0.21132486540518713;
    const y1 = y0 - stepY + 0.21132486540518713;
    const x2 = x0 - 1 + 2 * 0.21132486540518713;
    const y2 = y0 - 1 + 2 * 0.21132486540518713;
    const baseX = cellX & 255;
    const baseY = cellY & 255;

    return 70 * (
      corner(this.permutation, baseX, baseY, 0, 0, x0, y0)
      + corner(this.permutation, baseX, baseY, stepX, stepY, x1, y1)
      + corner(this.permutation, baseX, baseY, 1, 1, x2, y2)
    );
  }

  fbm2(x, y, options = {}) {
    const { octaves = 5, lacunarity = 2, gain = 0.5 } = options;
    let frequency = 1;
    let amplitude = 1;
    let sum = 0;
    let amplitudeSum = 0;

    for (let octave = 0; octave < octaves; octave += 1) {
      sum += this.simplex2(x * frequency, y * frequency) * amplitude;
      amplitudeSum += amplitude;
      frequency *= lacunarity;
      amplitude *= gain;
    }

    return sum / amplitudeSum;
  }
}
