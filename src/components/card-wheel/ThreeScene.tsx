import { useEffect, useMemo } from "react";
import type { RefObject } from "react";
import { useLoader } from "@react-three/fiber";
import { TextureLoader, type BufferGeometry } from "three";
import paperTextureUrl from "../../assets/textures/paper_texture.jpg";
import { cards } from "../../data/cards";
import { CardMesh } from "./CardMesh";
import {
  roomBackdropColor,
  roomAmbientIntensity,
  roomFillIntensity,
  roomGroundColor,
  roomKeyIntensity,
  roomSkyColor,
  roomSpotColor,
} from "./constants";
import { PosterProjector } from "./PosterProjector";
import { createRoomCycloramaGeometry } from "./roomCyclorama";
import { useThreeCardWheelInteractions } from "./useThreeCardWheelInteractions";

const projectorCard = cards.find(
  (card) => card.poster && Object.values(card.scene ?? {}).some((cue) =>
    cue.effects?.some((effect) => effect.type === "poster-projector"),
  ),
);

export default function ThreeScene({
  rotation,
  geometry,
  dragProxy,
  closeSelectedCardRef,
}: {
  rotation: number;
  geometry: BufferGeometry;
  dragProxy: HTMLDivElement;
  closeSelectedCardRef: RefObject<(() => void) | null>;
}) {
  const paperTexture = useLoader(TextureLoader, paperTextureUrl);
  const {
    wheelRef,
    dragRotationRef,
    windState,
    cursorFlexState,
    handleCardSelect,
    handleSurfaceClick,
    roomBackdropMaterialRef,
    roomPointLightRef,
    roomHemisphereLightRef,
    roomFillLightRef,
    roomSpotLightRef,
    posterProjectorLightRef,
  } = useThreeCardWheelInteractions({
    rotation,
    dragProxy,
    closeSelectedCardRef,
  });
  const cycloramaGeometry = useMemo(createRoomCycloramaGeometry, []);
  useEffect(() => () => cycloramaGeometry.dispose(), [cycloramaGeometry]);

  return (
    <>
      <color attach="background" args={[roomBackdropColor]} />
      <hemisphereLight
        ref={roomHemisphereLightRef}
        args={[roomSkyColor, roomGroundColor, roomAmbientIntensity]}
      />
      {/* Key and fill sit on opposite sides of the viewer; the rim is behind the cards. */}
      <directionalLight
        ref={roomFillLightRef}
        position={[6, 3, 10]}
        color={roomSkyColor}
        intensity={roomFillIntensity}
      />
      <directionalLight position={[2, 5, -6]} color="#ffe2bc" intensity={1.1} />
      <spotLight
        ref={roomSpotLightRef}
        color={roomSpotColor}
        position={[-5, 7, 10]}
        intensity={roomKeyIntensity}
        angle={Math.PI / 2.1}
        penumbra={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-focus={0.7}
        shadow-radius={10}
        shadow-bias={-0.0001}
        shadow-normalBias={0.01}
      />
      <mesh geometry={cycloramaGeometry} receiveShadow>
        <meshStandardMaterial
          ref={roomBackdropMaterialRef}
          color={roomBackdropColor}
          roughness={1}
        />
      </mesh>
      <pointLight
        ref={roomPointLightRef}
        position={[0, 3.2, 0]}
        intensity={0}
        distance={12}
        decay={2}
      />
      {projectorCard?.poster && (
        <PosterProjector
          url={projectorCard.poster}
          lightRef={posterProjectorLightRef}
        />
      )}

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
                paperTexture={paperTexture}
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
