import type { RefObject } from "react";
import type { BufferGeometry } from "three";
import { cards } from "../../data/cards";
import { CardMesh } from "./CardMesh";
import {
  roomBackdropColor,
  roomGroundColor,
  roomSkyColor,
  roomSpotColor,
} from "./constants";
import { useThreeCardWheelInteractions } from "./useThreeCardWheelInteractions";

export default function ThreeScene({
  rotation,
  geometry,
  dragProxyRef,
  closeSelectedCardRef,
}: {
  rotation: number;
  geometry: BufferGeometry;
  dragProxyRef: RefObject<HTMLDivElement | null>;
  closeSelectedCardRef: RefObject<(() => void) | null>;
}) {
  const {
    wheelRef,
    dragRotationRef,
    windState,
    cursorFlexState,
    handleCardSelect,
    handleSurfaceClick,
    roomPointLightRef,
  } = useThreeCardWheelInteractions({
    rotation,
    dragProxyRef,
    closeSelectedCardRef,
  });
  return (
    <>
      <color attach="background" args={[roomBackdropColor]} />
      <fog attach="fog" args={[roomBackdropColor, 18, 32]} />
      <hemisphereLight args={[roomSkyColor, roomGroundColor, 3]} />
      <directionalLight position={[0, 3, 6]} intensity={0.6} />
      <spotLight
        color={roomSpotColor}
        position={[0, 8, -3]}
        intensity={220}
        angle={Math.PI / 2.1}
        penumbra={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-focus={0.7}
        shadow-radius={10}
        shadow-bias={-0.0001}
        shadow-normalBias={0.01}
      />
      <pointLight
        ref={roomPointLightRef}
        position={[0, 3.2, 0]}
        intensity={0}
        distance={12}
        decay={2}
      />

      {/* The lit floor lets the hovered card's point light tint the room. */}
      <mesh position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color={roomBackdropColor} roughness={1} />
      </mesh>
      <mesh
        position={[0, -0.799, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[200, 200]} />
        <shadowMaterial color="#5f7f9f" opacity={0.2} toneMapped={false} />
      </mesh>
      <group position={[0, 0.35, 0]}>
        <group ref={wheelRef} rotation={[0, (rotation * Math.PI) / 180, 0]}>
          <mesh onClick={handleSurfaceClick}>
            <cylinderGeometry args={[2.5, 2.5, 2, 48]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
          <group ref={dragRotationRef}>
            {cards.map((card, index) => (
              <CardMesh
                key={card.id}
                card={card}
                angle={(index * 2 * Math.PI) / cards.length}
                geometry={geometry}
                windState={windState.current}
                cursorFlexState={cursorFlexState.current}
                onSelect={handleCardSelect}
              />
            ))}
          </group>
        </group>
      </group>
    </>
  );
}
