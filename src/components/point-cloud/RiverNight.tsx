import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BackSide, BufferGeometry, Float32BufferAttribute, Matrix4, PerspectiveCamera, Points, ShaderMaterial,
  Vector3, WebGLRenderTarget, type IUniform,
} from "three";
import { path, riverRotation } from "./riverWalk";

// Adjust this offset to raise or lower the water relative to the lowest
// walking-path height. Units are those of the leveled reconstruction.
const WATER_LEVEL_OFFSET = -0.47;
const waterline = Math.min(...path.map((point) => point.y)) + WATER_LEVEL_OFFSET;
// Leave room at the edges for the ripples to pull in offscreen light.
const reflectionScale = 0.78;

export function sampleShore(source: BufferGeometry) {
  const positions = source.getAttribute("position");
  const colors = source.getAttribute("color");
  const p = new Vector3();
  const vertices: number[] = [];
  const values: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const r = colors.getX(i);
    const g = colors.getY(i);
    const b = colors.getZ(i);
    // Keep the actual PLY highlights, including violet signage. A sparse
    // sample of the remaining facades supplies the dark shapes between them.
    if (i % 16 && Math.max(r, g, b) < 0.7) continue;
    p.fromBufferAttribute(positions, i).applyQuaternion(riverRotation);
    if (p.y <= waterline) continue;
    vertices.push(p.x, p.y, p.z);
    values.push(r, g, b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(values, 3));
  return geometry;
}

function reflectedShore(geometry: BufferGeometry) {
  const mirror = new Points(geometry, new ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 radiance;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        float peak = max(color.r, max(color.g, color.b));
        float light = smoothstep(0.38, 0.93, peak);
        float gold = smoothstep(0.08, 0.45, color.r - color.b);
        radiance = color * (0.19 + light * 1.3) * mix(vec3(1.), vec3(1., 0.79, 0.37), gold);
        gl_PointSize = clamp((16. + light * 20.) / max(0.1, -eye.z), 2., 32.);
      }
    `,
    fragmentShader: `
      varying vec3 radiance;
      void main() {
        if (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;
        gl_FragColor = vec4(radiance, 1.);
      }
    `,
  }));
  mirror.scale.y = -1;
  mirror.position.y = 2 * waterline;
  return mirror;
}

const fragmentShader = `
  uniform float waterline;
  uniform float time;
  uniform sampler2D reflection;
  varying vec3 world;
  varying vec4 clip;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
               mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
  }

  vec3 night(vec3 ray) {
    vec2 p = ray.xz * 3.6 + ray.y * vec2(1.8, 2.4);
    float haze = noise(p) * 0.65 + noise(p * 2.7) * 0.25 + noise(p * 6.2) * 0.1;
    float horizon = exp(-max(0., ray.y) * 4.5);
    // The source footage has a soft peach horizon under a lavender-grey sky.
    vec3 upperSky = vec3(0.055, 0.065, 0.105);
    vec3 sunsetHorizon = vec3(0.30, 0.17, 0.14);
    return mix(upperSky, sunsetHorizon, horizon)
         + vec3(0.025, 0.019, 0.025) * haze * haze;
  }

  vec3 river(vec3 ray) {
    vec2 surface = cameraPosition.xz + ray.xz * (waterline - cameraPosition.y) / ray.y;
    // Orient the wave fronts along the shore and anchor them to the water.
    vec2 waves = mat2(0.97, -0.24, 0.24, 0.97) * surface;
    waves.y += 0.08 * noise(waves * 3. + time * 0.25);
    float ripple = noise(waves * vec2(4., 25.) + vec2(time * 0.4, time * 1.3));
    float fine = noise(waves * vec2(11., 73.) - vec2(time * 0.7, time * 2.));
    vec2 uv = 0.5 + 0.5 * ${reflectionScale} * clip.xy / clip.w;
    vec2 shift = vec2((fine - 0.5) * 0.044, (ripple - 0.5) * 0.21 + (fine - 0.5) * 0.047);
    vec3 mirror = texture2D(reflection, uv + shift).rgb;
    mirror += 0.44 * texture2D(reflection, uv + shift * 0.45).rgb;
    mirror += 0.24 * texture2D(reflection, uv - shift * 0.75).rgb;
    float glint = smoothstep(0.24, 0.86, ripple * 0.45 + fine * 0.55);
    vec3 base = mix(vec3(0.002, 0.004, 0.008), vec3(0.021, 0.028, 0.048), glint);
    return mix(night(ray), base + mirror * (0.11 + glint * 0.94), smoothstep(0., 0.09, -ray.y));
  }

  void main() {
    vec3 ray = normalize(world - cameraPosition);
    gl_FragColor = vec4(ray.y < -0.001 ? river(ray) : night(ray), 1.);
    #include <colorspace_fragment>
  }
`;

export default function RiverNight({ geometry, time }: { geometry: BufferGeometry; time: IUniform<number> }) {
  const reflectionCamera = useMemo(() => new PerspectiveCamera(), []);
  const lastProjection = useRef(new Matrix4());
  const shore = useMemo(() => reflectedShore(geometry), [geometry]);
  const target = useMemo(() => new WebGLRenderTarget(512, 320), []);
  const uniforms = useMemo(() => ({
    time,
    reflection: { value: target.texture },
    waterline: { value: waterline },
  }), [target, time]);

  useEffect(() => () => {
    // A remounted scene needs to populate the new texture even if the
    // camera stayed at its starting pose (including Strict Mode remounts).
    lastProjection.current.identity();
    target.dispose();
    shore.material.dispose();
  }, [shore, target]);

  useFrame(({ gl, camera }) => {
    if (camera.rotation.x > 0.56) return;
    // Ripples only change the sampling coordinates. Reuse the reflected
    // lights while the walker is still, including during the bridge animation.
    camera.updateMatrixWorld();
    if (reflectionCamera.matrix.equals(camera.matrixWorld) && lastProjection.current.equals(camera.projectionMatrix)) return;
    lastProjection.current.copy(camera.projectionMatrix);
    reflectionCamera.matrix.copy(camera.matrixWorld);
    reflectionCamera.matrixAutoUpdate = false;
    reflectionCamera.updateMatrixWorld(true);
    reflectionCamera.projectionMatrix.copy(camera.projectionMatrix);
    reflectionCamera.projectionMatrix.elements[0] *= reflectionScale;
    reflectionCamera.projectionMatrix.elements[5] *= reflectionScale;
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.render(shore, reflectionCamera);
    gl.setRenderTarget(previous);
  });

  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[40, 48, 24]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 world;
          varying vec4 clip;
          void main() {
            world = position + cameraPosition;
            clip = projectionMatrix * viewMatrix * vec4(world, 1.);
            gl_Position = clip;
          }
        `}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}
