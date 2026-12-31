import { useMemo } from "react";
import { DoubleSide, Vector3, type IUniform } from "three";
import { path, walkRadius } from "./riverWalk";

// The shader uses lateral distance in walking radii and longitudinal distance
// in world units, keeping the light speed independent of camera spacing.
function bridgeAttributes() {
  const positions: number[] = [];
  const coordinates: number[] = [];
  const indices: number[] = [];
  const across = new Vector3();
  const up = new Vector3(0, 1, 0);
  const halfWidth = walkRadius * 1.4;
  let distance = 0;

  // Walkers can step a radius past the first and last camera. Extend the
  // glow over both rounded landings and fade the lanes into their ends.
  const last = path.length - 1;
  const firstDirection = path[0].clone().sub(path[1]).setY(0).normalize();
  const lastDirection = path[last].clone().sub(path[last - 1]).setY(0).normalize();
  const deck = [
    path[0].clone().addScaledVector(firstDirection, halfWidth),
    ...path,
    path[last].clone().addScaledVector(lastDirection, halfWidth),
  ];
  for (let i = 0; i < deck.length; i++) {
    const point = deck[i];
    const before = deck[i - 1] ?? point;
    const after = deck[i + 1] ?? point;
    distance += before.distanceTo(point);
    across.subVectors(after, before).cross(up).normalize();
    for (const side of [-1, 1]) {
      const edge = point.clone().addScaledVector(across, side * halfWidth);
      positions.push(edge.x, edge.y - 0.21, edge.z);
      coordinates.push(side * halfWidth / walkRadius, distance);
    }
    if (i) {
      const j = 2 * i;
      indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  return {
    positions: new Float32Array(positions),
    uv: new Float32Array(coordinates),
    indices: new Uint16Array(indices),
    length: distance,
  };
}

const vertexShader = `
  varying vec2 road;
  void main() {
    road = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = `
  uniform float time;
  uniform float lengthAlongBridge;
  varying vec2 road;

  // A sharp filament inside a broad halo. Widen distant cores to a pixel
  // while preserving energy, so the lines stay continuous toward the horizon.
  float streak(float d, float width) {
    float core = max(0.013, width);
    return 1.5 * exp(-d*d/(core*core)) * 0.013/core
         + 0.32 * exp(-d*d/0.003)
         + 0.075 * exp(-d*d/0.033);
  }

  void main() {
    float x = road.x;
    float s = road.y;
    float w = min(0.28, fwidth(x) * 0.55);
    float lane = abs(x);
    vec3 headlights = vec3(1., 0.84, 0.54);
    vec3 taillights = vec3(1., 0.16, 0.072);
    vec3 tint = mix(headlights, taillights, smoothstep(-0.1, 0.1, x));
    float flow = x < 0. ? -time : time;
    float glow = 0.;
    for (int i = 0; i < 4; ++i) {
      float k = float(i);
      float phase = s * (2.4 + k * 0.73) + flow * (1.6 + k * 0.4) + k * 4.6;
      float pulse = pow(0.5 + 0.5 * cos(phase), 4.);
      float track = 0.18 + 0.19 * k + 0.018 * sin(s * 4. + k);
      glow += (0.23 + 0.92 * pulse) * streak(lane - track, w);
      glow += (0.10 + 0.61 * pulse) * streak(lane - track - 0.048, w);
    }
    float end = min(s, lengthAlongBridge - s);
    float radius = length(vec2(lane, max(0., 1.4 - end / ${walkRadius})));
    glow *= smoothstep(0., 0.24, 1. - radius);
    float rail = streak(radius - 0.98, w) * (0.61 + 0.14 * cos(s * 6. + flow));
    float floorLight = 0.055 * (1. - smoothstep(0.86, 1.11, radius));
    vec3 color = tint * (glow + floorLight) + vec3(1., 0.74, 0.43) * rail;
    float deck = 1. - smoothstep(0.96, 1.04, radius);
    gl_FragColor = vec4(color + vec3(0.042, 0.047, 0.068) * deck, deck * 0.96);
  }
`;

export default function WalkingTrail({ time }: { time: IUniform<number> }) {
  const { positions, uv, indices, length } = useMemo(bridgeAttributes, []);
  const uniforms = useMemo(() => ({ time, lengthAlongBridge: { value: length } }), [length, time]);
  return (
    <mesh>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-uv" args={[uv, 2]} />
        <bufferAttribute attach="index" args={[indices, 1]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        premultipliedAlpha
        side={DoubleSide}
        forceSinglePass
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}
