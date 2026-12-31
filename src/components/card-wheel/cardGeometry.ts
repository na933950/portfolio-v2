import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Path,
  Shape,
  ShapeGeometry,
} from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { cardHeight, cardWidth } from "./constants";
import type { CursorFlexState } from "./constants";

export function createCardGeometry(): BufferGeometry {
  const width = cardWidth;
  const height = cardHeight;
  const cornerRadius = 0.08;
  const depth = 0;
  const shape = new Shape();

  shape.moveTo(-width / 2 + cornerRadius, -height / 2);
  shape.lineTo(width / 2 - cornerRadius, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + cornerRadius);
  shape.lineTo(width / 2, height / 2 - cornerRadius);
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - cornerRadius, height / 2);
  shape.lineTo(-width / 2 + cornerRadius, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - cornerRadius);
  shape.lineTo(-width / 2, -height / 2 + cornerRadius);
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + cornerRadius, -height / 2);

  const sourceGeometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    curveSegments: 8,
  });

  sourceGeometry.translate(0, 0, -depth / 2);
  const tessellatedGeometry = new TessellateModifier(0.2, 6).modify(
    sourceGeometry,
  );
  const geometry = mergeVertices(tessellatedGeometry);

  if (tessellatedGeometry !== sourceGeometry) {
    tessellatedGeometry.dispose();
  }
  sourceGeometry.dispose();

  configureCardFaceGeometry(geometry);
  const positionAttribute = geometry.getAttribute("position");
  if (positionAttribute instanceof BufferAttribute) {
    positionAttribute.setUsage(DynamicDrawUsage);
  }
  geometry.computeVertexNormals();
  // Flex only displaces Z. Keep a conservative bound so raycasting and
  // frustum culling remain correct without rescanning every vertex per frame.
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 2;
  return geometry;
}

function configureCardFaceGeometry(geometry: BufferGeometry) {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const index = geometry.getIndex();
  if (
    !(position instanceof BufferAttribute) ||
    !(uv instanceof BufferAttribute) ||
    !index
  ) {
    throw new Error("Card face geometry is missing position, UV, or index data");
  }

  for (let vertex = 0; vertex < position.count; vertex += 1) {
    const u = position.getX(vertex) / cardWidth + 0.5;
    const v = position.getY(vertex) / cardHeight + 0.5;
    uv.setXY(vertex, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)));
  }
  uv.needsUpdate = true;

  // Tessellation drops extrusion groups; the text belongs on the positive-Z cap.
  const textFaceIndices: number[] = [];
  const backFaceIndices: number[] = [];
  const edgeIndices: number[] = [];
  for (let offset = 0; offset < index.count; offset += 3) {
    const triangle = [
      index.getX(offset),
      index.getX(offset + 1),
      index.getX(offset + 2),
    ];
    const zValues = triangle.map((vertex) => position.getZ(vertex));
    const planar = Math.max(...zValues) - Math.min(...zValues) < 1e-6;
    const target = planar
      ? zValues[0] > 0
        ? textFaceIndices
        : backFaceIndices
      : edgeIndices;
    target.push(...triangle);
  }

  geometry.setIndex([...textFaceIndices, ...backFaceIndices, ...edgeIndices]);
  geometry.clearGroups();
  geometry.addGroup(0, textFaceIndices.length, 0);
  geometry.addGroup(textFaceIndices.length, backFaceIndices.length, 1);
  geometry.addGroup(
    textFaceIndices.length + backFaceIndices.length,
    edgeIndices.length,
    2,
  );
}

export function createCardBorderGeometry(): BufferGeometry {
  const outerWidth = cardWidth - 0.04;
  const outerHeight = cardHeight - 0.04;
  const outerRadius = 0.06;
  const innerWidth = outerWidth - 0.04;
  const innerHeight = outerHeight - 0.04;
  const innerRadius = 0.04;
  const shape = new Shape();

  shape.moveTo(-outerWidth / 2 + outerRadius, -outerHeight / 2);
  shape.lineTo(outerWidth / 2 - outerRadius, -outerHeight / 2);
  shape.quadraticCurveTo(
    outerWidth / 2,
    -outerHeight / 2,
    outerWidth / 2,
    -outerHeight / 2 + outerRadius,
  );
  shape.lineTo(outerWidth / 2, outerHeight / 2 - outerRadius);
  shape.quadraticCurveTo(
    outerWidth / 2,
    outerHeight / 2,
    outerWidth / 2 - outerRadius,
    outerHeight / 2,
  );
  shape.lineTo(-outerWidth / 2 + outerRadius, outerHeight / 2);
  shape.quadraticCurveTo(
    -outerWidth / 2,
    outerHeight / 2,
    -outerWidth / 2,
    outerHeight / 2 - outerRadius,
  );
  shape.lineTo(-outerWidth / 2, -outerHeight / 2 + outerRadius);
  shape.quadraticCurveTo(
    -outerWidth / 2,
    -outerHeight / 2,
    -outerWidth / 2 + outerRadius,
    -outerHeight / 2,
  );

  const hole = new Path();
  hole.moveTo(-innerWidth / 2 + innerRadius, -innerHeight / 2);
  hole.lineTo(-innerWidth / 2, -innerHeight / 2 + innerRadius);
  hole.lineTo(-innerWidth / 2, innerHeight / 2 - innerRadius);
  hole.quadraticCurveTo(
    -innerWidth / 2,
    innerHeight / 2,
    -innerWidth / 2 + innerRadius,
    innerHeight / 2,
  );
  hole.lineTo(innerWidth / 2 - innerRadius, innerHeight / 2);
  hole.quadraticCurveTo(
    innerWidth / 2,
    innerHeight / 2,
    innerWidth / 2,
    innerHeight / 2 - innerRadius,
  );
  hole.lineTo(innerWidth / 2, -innerHeight / 2 + innerRadius);
  hole.quadraticCurveTo(
    innerWidth / 2,
    -innerHeight / 2,
    innerWidth / 2 - innerRadius,
    -innerHeight / 2,
  );
  hole.lineTo(-innerWidth / 2 + innerRadius, -innerHeight / 2);
  shape.holes.push(hole);

  const sourceGeometry = new ShapeGeometry(shape, 8);
  const tessellatedGeometry = new TessellateModifier(0.2, 6).modify(
    sourceGeometry,
  );
  const geometry = mergeVertices(tessellatedGeometry);

  if (tessellatedGeometry !== sourceGeometry) {
    tessellatedGeometry.dispose();
  }
  sourceGeometry.dispose();
  const positionAttribute = geometry.getAttribute("position");
  if (positionAttribute instanceof BufferAttribute) {
    positionAttribute.setUsage(DynamicDrawUsage);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 2;
  return geometry;
}

type FlexBasis = {
  phase: number;
  asymmetry: number;
  basePositions: Float32Array;
  x: Float64Array;
  y: Float64Array;
  curl: Float64Array;
  uneven: Float64Array;
  wind: Float64Array;
};

const flexBases = new WeakMap<BufferGeometry, FlexBasis>();

function getFlexBasis(geometry: BufferGeometry, basePositions: Float32Array, phase: number, asymmetry: number): FlexBasis {
  const cached = flexBases.get(geometry);
  if (cached && cached.basePositions === basePositions && cached.phase === phase && cached.asymmetry === asymmetry) return cached;
  const count = geometry.getAttribute("position").count;
  const basis: FlexBasis = {
    phase, asymmetry, basePositions,
    x: new Float64Array(count), y: new Float64Array(count),
    curl: new Float64Array(count), uneven: new Float64Array(count), wind: new Float64Array(count),
  };
  for (let index = 0; index < count; index += 1) {
    const x = basePositions[index * 3] / (cardWidth / 2);
    const y = basePositions[index * 3 + 1] / (cardHeight / 2);
    const corner = Math.pow(Math.abs(x * y), 1.5);
    basis.x[index] = x;
    basis.y[index] = y;
    basis.curl[index] = x * x * (1 + asymmetry * x);
    basis.uneven[index] = Math.sin((x * 1.4 + y * 0.35 + phase) * Math.PI) * corner;
    basis.wind[index] = corner * (1 + asymmetry * x);
  }
  flexBases.set(geometry, basis);
  return basis;
}

export function applyCardFlex(
  geometry: BufferGeometry,
  basePositions: Float32Array,
  bend: number,
  windBend: number,
  irregularity: number,
  phase: number,
  asymmetry: number,
  cursorFlex?: CursorFlexState,
  updateNormals = true,
) {
  const positions = geometry.getAttribute("position");
  const basis = getFlexBasis(geometry, basePositions, phase, asymmetry);

  for (let index = 0; index < positions.count; index += 1) {
    const offset = index * 3;
    const normalizedX = basis.x[index];
    const normalizedY = basis.y[index];
    const curl = bend * basis.curl[index];
    const unevenFold = irregularity * basis.uneven[index];
    const windFold = windBend * basis.wind[index];
    let cursorFold = cursorFlex
      ? cursorFlex.amount *
        0.4 *
        (normalizedX * cursorFlex.x + normalizedY * cursorFlex.y)
      : 0;

    if (cursorFlex?.wakeAmount) {
      const offsetX = normalizedX - cursorFlex.x;
      const offsetY = normalizedY - cursorFlex.y;
      const along =
        offsetX * cursorFlex.directionX + offsetY * cursorFlex.directionY;
      const across =
        -offsetX * cursorFlex.directionY + offsetY * cursorFlex.directionX;
      const wakeEnvelope = Math.exp(
        -(along * along / 0.18 + across * across / 0.022),
      );
      cursorFold +=
        cursorFlex.wakeAmount * wakeEnvelope * Math.tanh(along * 6);
    }

    positions.setZ(
      index,
      basePositions[offset + 2] + curl + unevenFold + windFold + cursorFold,
    );
  }

  positions.needsUpdate = true;
  if (updateNormals) geometry.computeVertexNormals();
}
