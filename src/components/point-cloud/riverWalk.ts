import { CurvePath, LineCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import cameraPath from "../../data/riverCameraPath4.json";

// Align the first captured view with a level Three.js camera. COLMAP's
// reconstruction has arbitrary axes, so derive this basis from its pose.
const [w, x, y, z] = cameraPath.poses[0].quaternion;
const firstRotation = new Quaternion(x, y, z, w).invert().multiply(new Quaternion(1, 0, 0, 0));
const up = new Vector3(0, 1, 0).applyQuaternion(firstRotation).normalize();
const forward = new Vector3(0, 0, -1).applyQuaternion(firstRotation).projectOnPlane(up).normalize();
const right = forward.clone().cross(up).normalize();
export const riverRotation = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(right, up, forward.clone().negate()).transpose(),
);

const captures = cameraPath.poses.map((pose) => {
  const [w, x, y, z] = pose.quaternion;
  const cameraToWorld = new Quaternion(x, y, z, w).invert();
  return new Vector3().fromArray(pose.translation).negate()
    .applyQuaternion(cameraToWorld).applyQuaternion(riverRotation);
});

export const walkRadius = 0.45;
const walkSpeed = 0.8;

// Round the tight corners of the recorded route for both walking and rendering.
// Weight by distance so gaps in the recording don't change the bend radius.
function bridgePath() {
  const route = new CurvePath<Vector3>();
  for (let i = 1; i < captures.length; i++) {
    route.add(new LineCurve3(captures[i - 1], captures[i]));
  }
  const steps = Math.ceil(route.getLength() / 0.04);
  const samples = Array.from({ length: steps + 1 }, (_, i) => route.getPoint(i / steps));
  const window = Math.ceil(2 * walkRadius * steps / route.getLength());
  return samples.map((_, i) => {
    const center = new Vector3();
    const radius = Math.min(i, steps - i, window);
    for (let j = -radius; j <= radius; j++) center.add(samples[i + j]);
    return center.divideScalar(radius * 2 + 1);
  });
}

export const path = bridgePath();
export const start = new Vector3();
closestOnPath(captures[40], start);

// The union of these overlapping segment capsules is one continuous walkable area.
export function closestOnPath(candidate: Vector3, closest: Vector3) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const distanceSquared = dx * dx + dz * dz;
    if (distanceSquared < 1e-10) continue;
    const t = MathUtils.clamp(((candidate.x - a.x) * dx + (candidate.z - a.z) * dz) / distanceSquared, 0, 1);
    const x = candidate.x - (a.x + dx * t);
    const z = candidate.z - (a.z + dz * t);
    const distance = x * x + z * z;
    if (distance < best) {
      best = distance;
      closest.lerpVectors(a, b, t);
    }
  }
  return Math.sqrt(best);
}

export function createRiverWalk() {
  const candidate = new Vector3();
  const closest = new Vector3();
  const offset = new Vector3();

  function walk(position: Vector3, yaw: number, forward: number, sideways: number, delta: number) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    offset.set(sideways * cos - forward * sin, 0, -forward * cos - sideways * sin);
    candidate.copy(position).addScaledVector(offset.normalize(), walkSpeed * Math.min(delta, 0.05));
    closestOnPath(candidate, closest);
    offset.subVectors(candidate, closest).setY(0).clampLength(0, walkRadius);
    const distance = Math.hypot(closest.x + offset.x - position.x, closest.z + offset.z - position.z);
    position.copy(closest).add(offset);
    return distance;
  }

  return walk;
}
