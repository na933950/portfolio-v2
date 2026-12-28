import { useEffect, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { createCardGeometry } from "./card-wheel/cardGeometry";
import ThreeScene from "./card-wheel/ThreeScene";

export default function ThreeCardWheel({
  rotation,
}: {
  rotation: number;
}) {
  const geometry = useMemo(createCardGeometry, []);
  const dragProxyRef = useRef<HTMLDivElement>(null);
  const closeSelectedCardRef = useRef<(() => void) | null>(null);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="soft"
        camera={{ position: [0, 3.3, 8], fov: 48 }}
        onCreated={({ camera }) => camera.lookAt(0, 0.35, 0)}
        onPointerMissed={() => closeSelectedCardRef.current?.()}
        dpr={[1, 2]}
      >
        <ThreeScene
          rotation={rotation}
          geometry={geometry}
          dragProxyRef={dragProxyRef}
          closeSelectedCardRef={closeSelectedCardRef}
        />
      </Canvas>
      <div
        ref={dragProxyRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
      />
    </div>
  );
}
