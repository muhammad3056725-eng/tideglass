import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { createNoiseFieldTexture } from "./terrain.js";

export function createWater(scene, renderer, level, tint, seed) {
  function reflectionSize() {
    return {
      width: Math.max(1, Math.floor(window.innerWidth * renderer.getPixelRatio() * 0.5)),
      height: Math.max(1, Math.floor(window.innerHeight * renderer.getPixelRatio() * 0.5)),
    };
  }

  const size = reflectionSize();
  const rippleNoise = createNoiseFieldTexture(`${seed}-waves`, 128, 6);
  const mesh = new Reflector(new THREE.PlaneGeometry(1200, 1200), {
    clipBias: 0.003,
    textureWidth: size.width,
    textureHeight: size.height,
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: new THREE.Matrix4() },
        time: { value: 0 },
        waterTint: { value: new THREE.Color(tint) },
        rippleNoise: { value: rippleNoise },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 vUv;

        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform vec3 waterTint;
        uniform sampler2D rippleNoise;
        varying vec4 vUv;

        void main() {
          vec2 projectedUv = vUv.xy / vUv.w;
          vec2 noiseUv = projectedUv * 4.0 + vec2(time * 0.018, -time * 0.013);
          float rippleA = texture2D(rippleNoise, noiseUv).r;
          float rippleB = texture2D(rippleNoise, noiseUv * 1.61 + vec2(0.37, 0.23)).r;
          vec2 distortion = (vec2(rippleA, rippleB) - 0.5) * 0.007;
          vec4 distortedUv = vUv;
          distortedUv.xy += distortion * distortedUv.w;
          vec3 reflected = texture2DProj(tDiffuse, distortedUv).rgb;
          float rippleLight = (rippleA + rippleB) * 0.5;
          vec3 surface = mix(waterTint, reflected, 0.78);
          surface += vec3(0.018, 0.045, 0.047) * rippleLight;
          gl_FragColor = vec4(surface, 1.0);
        }
      `,
    },
  });
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = level;
  mesh.name = "planar-ripple-water";
  mesh.material.toneMapped = false;
  scene.add(mesh);

  const renderReflection = mesh.onBeforeRender;
  mesh.onBeforeRender = function renderLinearReflection(targetRenderer, ...args) {
    const previousToneMapping = targetRenderer.toneMapping;
    targetRenderer.toneMapping = THREE.NoToneMapping;
    try {
      renderReflection.call(this, targetRenderer, ...args);
    } finally {
      targetRenderer.toneMapping = previousToneMapping;
    }
  };

  return {
    mesh,
    resize() {
      const nextSize = reflectionSize();
      mesh.getRenderTarget().setSize(nextSize.width, nextSize.height);
    },
    update(time) {
      mesh.material.uniforms.time.value = time;
    },
    setLevel(nextLevel) {
      mesh.position.y = nextLevel;
    },
  };
}
