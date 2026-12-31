import { useMemo } from "react";
import { AdditiveBlending, type BufferGeometry, type IUniform } from "three";
import { riverRotation } from "./riverWalk";

const vertex = `
  attribute vec3 color;
  uniform float height;
  uniform float time;
  varying vec3 ink;
  varying float brightness;

  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * eye;
    float depth = max(0.1, -eye.z);
    float seed = fract(sin(dot(position, vec3(38.3, 17.1, 9.2))) * 4375.8);
    float light = max(color.r * 0.9 + color.g * 0.1, color.b * 0.82);
    brightness = smoothstep(0.54, 0.98, light);
    // The river was filmed at dusk. Pull the sunlit walls down toward blue
    // shadow while keeping the clipped lamps and saturated shop signs luminous.
    float gold = smoothstep(0.08, 0.45, color.r - color.b);
    float violet = smoothstep(0.08, 0.55, color.b - color.g);
    float lit = max(brightness, max(gold * 0.53, violet));
    vec3 shade = vec3(0.004, 0.005, 0.009) + color * vec3(0.10, 0.12, 0.17);
    vec3 warm = color * vec3(1.3, 0.79, 0.37);
    vec3 cool = color * vec3(0.92, 0.95, 1.25);
    ink = mix(shade, mix(cool, warm, gold), lit);
    ink *= 0.75 + 0.5 * seed;
    ink += vec3(0.52, 0.27, 0.085) * brightness * gold;
    float scale = 0.5 * height * projectionMatrix[1][1] / depth;
    #ifdef HALO
      if (brightness < 0.2 && violet < 0.6) gl_Position = vec4(2., 2., 2., 1.);
      gl_PointSize = clamp(scale * 0.24, 8., 110.);
      // Nearby lights breathe together, with a different phase along the shore.
      float phase = dot(position, vec3(2.3, 1.7, 1.1));
      float pulse = 0.5 + 0.5 * sin(time * 1.25 + phase);
      ink *= 1. + smoothstep(0.72, 1., seed) * (0.22 + 0.38 * pulse);
    #else
      // Past the foreground, shrink diameter as depth^-0.45 to close small gaps.
      float coverage = pow(max(1., depth / 4.), 0.55);
      float diameter = 0.013 + 0.016 * seed + 0.005 * lit;
      gl_PointSize = clamp(scale * coverage * diameter, 1.4, 26.);
    #endif
  }
`;

const fragment = `
  varying vec3 ink;
  varying float brightness;
  void main() {
    vec2 p = 2. * gl_PointCoord - 1.;
    float r2 = dot(p, p);
    if (r2 > 1.) discard;
    #ifdef HALO
      gl_FragColor = vec4(ink, exp(-5. * r2) * (0.008 + 0.025 * brightness));
    #else
      float opacity = 1. - smoothstep(0.42, 1., r2);
      gl_FragColor = vec4(ink, opacity);
      #include <colorspace_fragment>
    #endif
  }
`;

type RiverLightsProps = {
  geometry: BufferGeometry;
  shore: BufferGeometry;
  height: number;
  time: IUniform<number>;
};

export default function RiverLights({ geometry, shore, height, time }: RiverLightsProps) {
  const uniforms = useMemo(() => ({ height: { value: height }, time }), [height, time]);
  return (
    <>
      <points geometry={geometry} quaternion={riverRotation}>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
        />
      </points>
      <points geometry={shore} renderOrder={1}>
        <shaderMaterial
          uniforms={uniforms}
          defines={{ HALO: 1 }}
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </>
  );
}
