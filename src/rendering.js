import * as THREE from "three";

export function addFresnel(material, color, strength = 0.8, power = 3) {
  const fresnel = {
    color: { value: new THREE.Color(color) },
    strength: { value: strength },
    power: { value: power },
    enabled: { value: 1 },
  };
  material.userData.fresnelUniforms = fresnel;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      tideglassFresnelColor: fresnel.color,
      tideglassFresnelStrength: fresnel.strength,
      tideglassFresnelPower: fresnel.power,
      tideglassFresnelEnabled: fresnel.enabled,
    });
    const outputChunk = "#include <opaque_fragment>";
    if (!shader.fragmentShader.includes(outputChunk)) {
      throw new Error(`Cannot add Fresnel rim to ${material.name || "material"}: output chunk is missing.`);
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      outputChunk,
      `${outputChunk}
      float tideglassViewAngle = clamp(
        abs(dot(normalize(normal), normalize(-vViewPosition))),
        0.0,
        1.0
      );
      float tideglassRim = pow(1.0 - tideglassViewAngle, tideglassFresnelPower);
      gl_FragColor.rgb += tideglassFresnelColor * tideglassRim
        * tideglassFresnelStrength * tideglassFresnelEnabled;`,
    );
  };
  material.customProgramCacheKey = () => "tideglass-fresnel-v1";
}

export function setFresnelEnabled(materials, enabled) {
  for (const material of materials) {
    const uniforms = material.userData.fresnelUniforms;
    if (uniforms) uniforms.enabled.value = Number(enabled);
  }
}
