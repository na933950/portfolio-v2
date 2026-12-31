import { BufferGeometry, Float32BufferAttribute } from "three";

const floorY = -0.8;
const floorBackZ = -6;
const curveRadius = 4;
const wallZ = floorBackZ - curveRadius;
const wallStartY = floorY + curveRadius;
const wallTopY = 40;
const halfWidth = 60;

export function createRoomCycloramaGeometry() {
  const profile: Array<[number, number]> = [];
  const floorSegments = 48;
  const curveSegments = 24;
  const wallSegments = 24;

  for (let index = 0; index <= floorSegments; index += 1) {
    const progress = index / floorSegments;
    profile.push([floorY, 40 + (floorBackZ - 40) * progress]);
  }
  for (let index = 1; index <= curveSegments; index += 1) {
    const angle = (index / curveSegments) * (Math.PI / 2);
    profile.push([
      floorY + curveRadius * (1 - Math.cos(angle)),
      floorBackZ - curveRadius * Math.sin(angle),
    ]);
  }
  for (let index = 1; index <= wallSegments; index += 1) {
    const progress = index / wallSegments;
    profile.push([wallStartY + (wallTopY - wallStartY) * progress, wallZ]);
  }

  const widthSegments = 24;
  const positions = new Float32Array((widthSegments + 1) * profile.length * 3);
  const uvs = new Float32Array((widthSegments + 1) * profile.length * 2);

  for (let row = 0; row < profile.length; row += 1) {
    const [y, z] = profile[row];
    for (let column = 0; column <= widthSegments; column += 1) {
      const vertex = row * (widthSegments + 1) + column;
      positions[vertex * 3] = -halfWidth + (2 * halfWidth * column) / widthSegments;
      positions[vertex * 3 + 1] = y;
      positions[vertex * 3 + 2] = z;
      uvs[vertex * 2] = column / widthSegments;
      uvs[vertex * 2 + 1] = row / (profile.length - 1);
    }
  }

  const indices: number[] = [];
  for (let row = 0; row < profile.length - 1; row += 1) {
    for (let column = 0; column < widthSegments; column += 1) {
      const a = row * (widthSegments + 1) + column;
      const b = a + 1;
      const c = a + widthSegments + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
