import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Object3D,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import type { RefObject } from "react";
import type { Points, PointsMaterial, SpotLight } from "three";

const lightPosition = new Vector3(0, 14, 2);
const targetPosition = new Vector3(0, 0, -6);
const beamAngle = Math.PI / 4.5;
const dustAngle = beamAngle * 0.22;
const dustCount = 260;

function createGoboTexture(image: HTMLImageElement) {
  if (!image.width || !image.height) {
    throw new Error("Poster projector image has invalid dimensions");
  }

  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create poster projector texture");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  const aspect = image.width / image.height;
  const width = aspect > 1 ? size : size * aspect;
  const height = aspect > 1 ? size / aspect : size;
  context.drawImage(
    image,
    (size - width) / 2,
    (size - height) / 2,
    width,
    height,
  );

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function createDustGeometry() {
  const direction = targetPosition.clone().sub(lightPosition).normalize();
  const length = lightPosition.distanceTo(targetPosition) * 1.25;
  const orientation = new Quaternion().setFromUnitVectors(
    new Vector3(0, -1, 0),
    direction,
  );
  const radiusScale = Math.tan(dustAngle);
  const positions = new Float32Array(dustCount * 3);

  for (let index = 0; index < dustCount; index += 1) {
    const distance = length * (0.25 + Math.random() * 0.7);
    const radius = Math.sqrt(Math.random()) * distance * radiusScale;
    const angle = Math.random() * Math.PI * 2;
    positions[index * 3] = Math.cos(angle) * radius;
    positions[index * 3 + 1] = -distance;
    positions[index * 3 + 2] = Math.sin(angle) * radius;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();

  return { geometry, length, orientation };
}

function createDustTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create soft dust texture");

  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  gradient.addColorStop(0, "rgba(255,255,255,0.42)");
  gradient.addColorStop(0.25, "rgba(255,255,255,0.2)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function PosterProjector({
  url,
  lightRef,
}: {
  url: string;
  lightRef: RefObject<SpotLight | null>;
}) {
  const sourceTexture = useLoader(TextureLoader, url);
  const goboTexture = useMemo(
    () => createGoboTexture(sourceTexture.image as HTMLImageElement),
    [sourceTexture],
  );
  const target = useMemo(() => {
    const object = new Object3D();
    object.position.copy(targetPosition);
    return object;
  }, []);
  const { geometry, length, orientation } = useMemo(createDustGeometry, []);
  const dustTexture = useMemo(createDustTexture, []);
  const dustMaterialRef = useRef<PointsMaterial>(null);
  const dustPointsRef = useRef<Points>(null);

  useEffect(() => () => goboTexture.dispose(), [goboTexture]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => dustTexture.dispose(), [dustTexture]);

  useFrame((_, delta) => {
    const position = geometry.getAttribute("position");
    const speed = lightRef.current?.userData.dustSpeed ?? 0;
    const opacity = lightRef.current?.userData.dustOpacity ?? 0;

    if (dustMaterialRef.current) dustMaterialRef.current.opacity = opacity;
    if (dustPointsRef.current) dustPointsRef.current.visible = opacity > 0;
    if (opacity <= 0 || speed === 0) return;

    for (let index = 0; index < position.count; index += 1) {
      let y = position.getY(index) + delta * speed;
      if (y >= -length * 0.25) {
        y = -length * (0.3 + Math.random() * 0.65);
      }
      position.setY(index, y);
    }

    position.needsUpdate = true;
  });

  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={lightRef}
        map={goboTexture}
        position={lightPosition}
        target={target}
        intensity={0}
        angle={beamAngle}
        penumbra={0.45}
        decay={2}
        color="#fff0d6"
      />
      <points
        ref={dustPointsRef}
        geometry={geometry}
        position={lightPosition}
        quaternion={orientation}
        visible={false}
      >
        <pointsMaterial
          ref={dustMaterialRef}
          map={dustTexture}
          color="#f4d7a4"
          size={0.08}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </>
  );
}
