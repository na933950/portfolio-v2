import { useEffect, useMemo, useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MeshBasicMaterial, MeshStandardMaterial, Vector2 } from "three";
import type { BufferGeometry, Group, Mesh, Texture } from "three";
import type { CardItem } from "../../data/cards";
import { applyCardFlex, createCardBorderGeometry } from "./cardGeometry";
import { createCardFaceTexture } from "./cardFaceTexture";
import { PosterTexture } from "./PosterTexture";
import { cardHeight, cardWidth, paperBumpScale } from "./constants";
import type { CursorFlexState } from "./constants";

export function CardMesh({
  card,
  angle,
  geometry,
  paperTexture,
  windState,
  cursorFlexState,
  onSelect,
}: {
  card: CardItem;
  angle: number;
  geometry: BufferGeometry;
  paperTexture: Texture;
  windState: { value: number };
  cursorFlexState: CursorFlexState;
  onSelect: (cardGroup: Group) => void;
}) {
  const radius = 1.75;
  const hoverGroupRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);
  const borderMeshRef = useRef<Mesh>(null);
  const borderMaterialRef = useRef<MeshBasicMaterial>(null);
  const faceTexture = useMemo(
    () => createCardFaceTexture(card.id, card.color, card.title),
    [card.id, card.color, card.title],
  );
  const faceUniforms = useMemo(
    () => ({
      pointer: { value: new Vector2(0.5, 0.5) },
      strength: { value: 0 },
    }),
    [],
  );
  const faceMaterial = useMemo(() => {
    const material = new MeshStandardMaterial({
      map: faceTexture,
      bumpMap: paperTexture,
      bumpScale: paperBumpScale,
      roughness: 0.65,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uCardPointer = faceUniforms.pointer;
      shader.uniforms.uCardHighlight = faceUniforms.strength;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
uniform vec2 uCardPointer;
uniform float uCardHighlight;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
vec2 cardDelta = vMapUv - uCardPointer;
cardDelta.y *= ${cardHeight / cardWidth};
float cardDistance = length(cardDelta);
float cardLightCore = exp(-pow(cardDistance / 0.48, 2.0));
float cardLightHalo = exp(-pow(cardDistance / 0.82, 2.0));
diffuseColor.rgb *= 1.0 + uCardHighlight * 0.012;
diffuseColor.rgb += vec3(0.07, 0.055, 0.04) * cardLightCore * uCardHighlight;
diffuseColor.rgb += vec3(0.012, 0.01, 0.009) * cardLightHalo * uCardHighlight;`,
      );
    };
    material.customProgramCacheKey = () => "card-pointer-sheen";
    return material;
  }, [faceTexture, faceUniforms, paperTexture]);
  const backFaceMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: card.color,
        bumpMap: paperTexture,
        bumpScale: paperBumpScale,
        roughness: 0.65,
      }),
    [card.color, paperTexture],
  );
  const edgeMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: card.edgeColor,
        roughness: 0.65,
      }),
    [card.edgeColor],
  );
  const cardGeometry = useMemo(() => geometry.clone(), [geometry]);
  const borderGeometry = useMemo(createCardBorderGeometry, []);
  const basePositions = useMemo(
    () => Float32Array.from(cardGeometry.getAttribute("position").array),
    [cardGeometry],
  );
  const borderBasePositions = useMemo(
    () => Float32Array.from(borderGeometry.getAttribute("position").array),
    [borderGeometry],
  );
  const bobMotion = useMemo(
    () => ({
      amplitude: gsap.utils.random(-0.05, 0.05),
      duration: gsap.utils.random(0.5, 1),
    }),
    [],
  );
  const flexMotion = useMemo(
    () => ({
      amplitude: gsap.utils.random(0.025, 0.055),
      bias: gsap.utils.random(-0.015, 0.015),
      irregularity: gsap.utils.random(0.003, 0.01),
      phase: gsap.utils.random(-1, 1),
      asymmetry: gsap.utils.random(-0.25, 0.25),
      windAmplitude: gsap.utils.random(0.1, 0.15),
      windRipple: gsap.utils.random(0.008, 0.016),
      duration: gsap.utils.random(2.5, 5),
      delay: gsap.utils.random(0, 2),
    }),
    [],
  );

  useGSAP(
    () => {
      const mesh = meshRef.current;
      const borderMesh = borderMeshRef.current;
      if (!mesh || !borderMesh) return;
      const borderFlexGeometry = borderMesh.geometry;

      gsap.fromTo(
        mesh.position,
        { y: -bobMotion.amplitude },
        {
          y: bobMotion.amplitude,
          duration: bobMotion.duration,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        },
      );

      const bendState = {
        amount: flexMotion.bias - flexMotion.amplitude,
      };
      const updateFlex = () => {
        const wind = windState.value;
        const cursorFlex =
          cursorFlexState.cardId === card.id ? cursorFlexState : undefined;
        faceUniforms.pointer.value.set(
          (cursorFlex?.x ?? 0) * 0.5 + 0.5,
          (cursorFlex?.y ?? 0) * 0.5 + 0.5,
        );
        faceUniforms.strength.value = cursorFlex?.highlightAmount ?? 0;
        applyCardFlex(
          cardGeometry,
          basePositions,
          bendState.amount,
          -wind * flexMotion.windAmplitude,
          flexMotion.irregularity +
            Math.abs(wind) * flexMotion.windRipple,
          flexMotion.phase,
          flexMotion.asymmetry,
          cursorFlex,
        );
        if ((borderMaterialRef.current?.opacity ?? 0) > 0) {
          applyCardFlex(
            borderFlexGeometry,
            borderBasePositions,
            bendState.amount,
            -wind * flexMotion.windAmplitude,
            flexMotion.irregularity + Math.abs(wind) * flexMotion.windRipple,
            flexMotion.phase,
            flexMotion.asymmetry,
            cursorFlex,
            false, // The border uses an unlit material and does not need normals.
          );
        }
      };

      updateFlex();
      gsap.to(bendState, {
        amount: flexMotion.bias + flexMotion.amplitude,
        duration: flexMotion.duration,
        delay: flexMotion.delay,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        onUpdate: updateFlex,
      });
    },
    {
      dependencies: [
        bobMotion,
        basePositions,
        borderBasePositions,
        borderGeometry,
        cardGeometry,
        flexMotion,
        windState,
        cursorFlexState,
        faceUniforms,
      ],
      revertOnUpdate: true,
    },
  );

  useEffect(() => () => cardGeometry.dispose(), [cardGeometry]);
  useEffect(() => () => borderGeometry.dispose(), [borderGeometry]);
  useEffect(() => () => faceTexture.dispose(), [faceTexture]);
  useEffect(() => () => faceMaterial.dispose(), [faceMaterial]);
  useEffect(() => () => backFaceMaterial.dispose(), [backFaceMaterial]);
  useEffect(() => () => edgeMaterial.dispose(), [edgeMaterial]);
  useEffect(() => {
    const group = hoverGroupRef.current;
    const borderMaterial = borderMaterialRef.current;
    if (!group || !borderMaterial || card.poster) return;

    group.userData.hoverBorderMaterial = borderMaterial;
    return () => {
      delete group.userData.hoverBorderMaterial;
    };
  }, [card.poster]);

  return (
    <group
      ref={hoverGroupRef}
      position={[Math.sin(angle) * radius, 0, Math.cos(angle) * radius]}
      rotation={[0, angle + Math.PI / 2, 0]}
      userData={{
        hoverBaseX: Math.sin(angle) * radius,
        hoverBaseZ: Math.cos(angle) * radius,
        homeRotationY: angle + Math.PI / 2,
        cardId: card.id,
      }}
    >
      <mesh
        ref={meshRef}
        geometry={cardGeometry}
        rotation={[0, Math.PI, 0]}
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5 && hoverGroupRef.current) {
            onSelect(hoverGroupRef.current);
          }
        }}
      >
        <primitive object={faceMaterial} attach="material-0" />
        <primitive object={backFaceMaterial} attach="material-1" />
        <primitive object={edgeMaterial} attach="material-2" />
        {card.poster && (
          <PosterTexture
            url={card.poster}
            frontMaterial={faceMaterial}
            backMaterial={backFaceMaterial}
            edgeMaterial={edgeMaterial}
            defaultFrontTexture={faceTexture}
            defaultBackColor={card.color}
            defaultEdgeColor={card.edgeColor}
          />
        )}
        <mesh
          ref={borderMeshRef}
          geometry={borderGeometry}
          position={[0, 0, 0.018]}
          renderOrder={2}
        >
          <meshBasicMaterial
            ref={borderMaterialRef}
            color="#fff0d6"
            transparent
            opacity={0}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
            toneMapped={false}
          />
        </mesh>
      </mesh>
    </group>
  );
}
