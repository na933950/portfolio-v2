import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import {
  Color,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  Raycaster,
  SpotLight,
  Vector2,
  Vector3,
  type Object3D,
} from "three";
import { cards } from "../../data/cards";
import {
  cardHeight,
  cardHoverDelay,
  cardWidth,
  hoverIdleDelay,
  hoverStopDuration,
  maxWindAngularVelocity,
  selectionStopDuration,
  selectionTransitionDuration,
  wheelDragRadiansPerPixel,
  wheelRotationDuration,
  roomBackdropColor,
  roomFillIntensity,
  roomGroundColor,
  roomKeyIntensity,
  roomSkyColor,
  roomSpotColor,
} from "./constants";
import type { CursorFlexSetters, CursorFlexState } from "./constants";

gsap.registerPlugin(useGSAP, Draggable, InertiaPlugin);

function findCardGroup(object: Object3D | null): Group | null {
  let current = object;
  while (current) {
    if (
      current instanceof Group &&
      typeof current.userData.cardId === "number"
    ) {
      return current;
    }
    current = current.parent;
  }
  return null;
}

export function useThreeCardWheelInteractions({
  rotation,
  dragProxy,
  closeSelectedCardRef,
}: {
  rotation: number;
  dragProxy: HTMLDivElement;
  closeSelectedCardRef: RefObject<(() => void) | null>;
}) {
  const wheelRef = useRef<Group>(null);
  const dragRotationRef = useRef<Group>(null);
  const windState = useRef({ value: 0 });
  const windToRef = useRef<((value: number) => gsap.core.Tween) | null>(null);
  const spinTweenRef = useRef<gsap.core.Tween | null>(null);
  const draggableRef = useRef<Draggable | null>(null);
  const spinPausedRef = useRef(false);
  const userMotionActiveRef = useRef(false);
  const pointerOverWheelRef = useRef(false);
  const selectedCardRef = useRef<Group | null>(null);
  const hoveredCardRef = useRef<Group | null>(null);
  const hoverCandidateRef = useRef<Group | null>(null);
  const selectedCardHoveredRef = useRef(false);
  const cursorFlexState = useRef<CursorFlexState>({
    cardId: null,
    x: 0,
    y: 0,
    amount: 0,
    directionX: 1,
    directionY: 0,
    wakeAmount: 0,
    highlightAmount: 0,
  });
  const cursorPositionRef = useRef<{
    cardId: number;
    x: number;
    y: number;
  } | null>(null);
  const cursorFlexSettersRef = useRef<CursorFlexSetters | null>(null);
  const selectedTiltSettersRef = useRef<{
    x: (value: number) => void;
    y: (value: number) => void;
  } | null>(null);
  const hoveredTiltSettersRef = useRef<{
    cardGroup: Group;
    x: (value: number) => void;
    y: (value: number) => void;
  } | null>(null);
  const pointer = useMemo(() => new Vector2(), []);
  const raycaster = useMemo(() => new Raycaster(), []);
  const idleTimerRef = useRef<gsap.core.Tween | null>(null);
  const cardHoverTimerRef = useRef<gsap.core.Tween | null>(null);
  const selectionDelayRef = useRef<gsap.core.Tween | null>(null);
  const selectionTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const spinScaleTweenRef = useRef<gsap.core.Tween | null>(null);
  const dragScaleTweenRef = useRef<gsap.core.Tween | null>(null);
  const { camera, gl, scene } = useThree();
  const roomBackdropMaterialRef = useRef<MeshStandardMaterial>(null);
  const roomPointLightRef = useRef<PointLight>(null);
  const roomHemisphereLightRef = useRef<HemisphereLight>(null);
  const roomFillLightRef = useRef<DirectionalLight>(null);
  const roomSpotLightRef = useRef<SpotLight>(null);
  const posterProjectorLightRef = useRef<SpotLight>(null);

  const animateCardHover = (cardGroup: Group, hovered: boolean) => {
    const baseX = cardGroup.userData.hoverBaseX;
    const baseZ = cardGroup.userData.hoverBaseZ;
    if (typeof baseX !== "number" || typeof baseZ !== "number") return;
    const hoverScale =
      cards.find(({ id }) => id === cardGroup.userData.cardId)?.scene?.hover
        ?.cardScale ?? 1.05;

    const baseRadius = Math.hypot(baseX, baseZ);
    const targetRadius = baseRadius + (hovered ? 0.22 : 0);
    const positionScale = targetRadius / baseRadius;
    const duration = hovered ? 0.32 : 0.26;

    gsap.to(cardGroup.position, {
      x: baseX * positionScale,
      y: hovered ? 0.055 : 0,
      z: baseZ * positionScale,
      duration,
      ease: "power3.out",
      overwrite: "auto",
    });
    const borderMaterial = cardGroup.userData.hoverBorderMaterial;
    if (borderMaterial instanceof MeshBasicMaterial) {
      gsap.to(borderMaterial, {
        opacity: hovered ? 0.65 : 0,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    gsap.to(cardGroup.scale, {
      x: hovered ? hoverScale : 1,
      y: hovered ? hoverScale : 1,
      z: hovered ? hoverScale : 1,
      duration,
      ease: "power3.out",
      overwrite: "auto",
    });
  };

  const getCardMesh = (cardGroup: Group) =>
    cardGroup.children.find(
      (child): child is Mesh =>
        child instanceof Mesh &&
        (Array.isArray(child.material)
          ? child.material[0] instanceof MeshStandardMaterial
          : child.material instanceof MeshStandardMaterial),
    ) ?? null;

  const setHoveredCard = (cardGroup: Group | null) => {
    if (hoveredCardRef.current === cardGroup) return;
    const previousCard = hoveredCardRef.current;
    if (previousCard) {
      animateCardHover(previousCard, false);
      if (selectedCardRef.current !== previousCard) {
        const mesh = getCardMesh(previousCard);
        if (mesh) {
          gsap.killTweensOf(mesh.rotation);
          gsap.to(mesh.rotation, {
            x: 0,
            y: Math.PI,
            duration: 0.22,
            ease: "power2.out",
            overwrite: "auto",
          });
        }
        cursorFlexSettersRef.current?.amount(0);
        cursorFlexSettersRef.current?.wakeAmount(0);
        cursorFlexSettersRef.current?.highlightAmount(0);
        cursorFlexState.current.cardId = null;
        cursorPositionRef.current = null;
      } else {
        const mesh = getCardMesh(previousCard);
        if (mesh) gsap.killTweensOf(mesh.rotation);
      }
    }

    hoveredCardRef.current = cardGroup;
    setSceneCue(cardGroup, "hover");
    hoveredTiltSettersRef.current = null;
    if (!cardGroup) return;

    animateCardHover(cardGroup, true);
    if (selectedCardRef.current === cardGroup) return;

    cursorFlexState.current.cardId = cardGroup.userData.cardId;
    cursorFlexSettersRef.current?.amount(0);
    cursorFlexSettersRef.current?.wakeAmount(0.018);
    cursorFlexSettersRef.current?.highlightAmount(0.8);

    const mesh = getCardMesh(cardGroup);
    if (!mesh) return;
    const x = gsap.quickTo(mesh.rotation, "x", {
      duration: 0.18,
      ease: "power2.out",
    });
    const y = gsap.quickTo(mesh.rotation, "y", {
      duration: 0.18,
      ease: "power2.out",
    });
    hoveredTiltSettersRef.current = { cardGroup, x, y };
    x(-cursorFlexState.current.y * 0.04);
    y(Math.PI + cursorFlexState.current.x * 0.04);
  };

  const updateCursorPosition = (
    cardGroup: Group,
    intersection: ReturnType<Raycaster["intersectObject"]>[number],
  ) => {
    const cardMesh = getCardMesh(cardGroup);
    const setters = cursorFlexSettersRef.current;
    if (!cardMesh || !setters) return null;

    const localPoint = cardMesh.worldToLocal(intersection.point.clone());
    const x = gsap.utils.clamp(-1, 1, localPoint.x / (cardWidth / 2));
    const y = gsap.utils.clamp(-1, 1, localPoint.y / (cardHeight / 2));
    const cardId = cardGroup.userData.cardId;
    const previous = cursorPositionRef.current;
    const sameCard = previous !== null && previous.cardId === cardId;
    const deltaX = sameCard ? x - previous.x : x;
    const deltaY = sameCard ? y - previous.y : y;
    const distance = Math.hypot(deltaX, deltaY);

    if (distance > 0.002) {
      setters.directionX(deltaX / distance);
      setters.directionY(deltaY / distance);
    }
    setters.x(x);
    setters.y(y);
    cursorPositionRef.current = { cardId, x, y };
    return { x, y };
  };

  const updateHoveredCardResponse = (
    cardGroup: Group,
    intersection: ReturnType<Raycaster["intersectObject"]>[number],
  ) => {
    const position = updateCursorPosition(cardGroup, intersection);
    if (!position || hoveredCardRef.current !== cardGroup) return;

    cursorFlexState.current.cardId = cardGroup.userData.cardId;
    cursorFlexSettersRef.current?.wakeAmount(0.018);
    cursorFlexSettersRef.current?.highlightAmount(0.8);
    hoveredTiltSettersRef.current?.x(position.y * 0.04);
    hoveredTiltSettersRef.current?.y(Math.PI - position.x * 0.04);
  };

  const animatePosterProjector = (
    effect:
      | {
          intensity?: number;
          color?: string;
          dustOpacity?: number;
          dustSpeed?: number;
        }
      | undefined,
    duration: number,
  ) => {
    const projector = posterProjectorLightRef.current;
    if (!projector) return;

    projector.userData.dustOpacity ??= 0;
    projector.userData.dustSpeed ??= 0;
    const color = new Color(effect?.color ?? "#fff0d6");
    gsap.to(projector, {
      intensity: effect?.intensity ?? 0,
      duration,
      ease: "power2.out",
      overwrite: "auto",
    });
    gsap.to(projector.color, {
      r: color.r,
      g: color.g,
      b: color.b,
      duration,
      ease: "power2.out",
      overwrite: "auto",
    });
    gsap.to(projector.userData, {
      dustOpacity: effect?.dustOpacity ?? 0,
      dustSpeed: effect?.dustSpeed ?? 0,
      duration,
      ease: "power2.out",
      overwrite: "auto",
    });
  };

  const setSceneCue = (
    cardGroup: Group | null,
    cue: "hover" | "select" | null,
  ) => {
    const card =
      cardGroup && cue
        ? cards.find(({ id }) => id === cardGroup.userData.cardId)
        : undefined;
    if (cardGroup && cue && !card) {
      throw new Error(`No card data found for card ${cardGroup.userData.cardId}`);
    }

    const cardCue = card && cue ? card.scene?.[cue] : undefined;
    const lighting = cardCue?.lighting;
    const duration = lighting?.duration ?? (cue === "select" ? 0.65 : 0.35);
    const accentColor = card
      ? lighting?.color
        ? new Color(lighting.color)
        : new Color(card.color).offsetHSL(0, 0.25, 0)
      : null;
    const keyColor = new Color(
      card ? lighting?.keyColor ?? roomSpotColor : roomSpotColor,
    );
    const fillColor = new Color(
      card ? lighting?.fillColor ?? roomSkyColor : roomSkyColor,
    );
    const groundColor = new Color(
      card ? lighting?.groundColor ?? roomGroundColor : roomGroundColor,
    );
    const backgroundColor = new Color(
      cardCue?.background?.color ?? roomBackdropColor,
    );
    const light = roomPointLightRef.current;
    if (accentColor && light) {
      gsap.to(light.color, {
        r: accentColor.r,
        g: accentColor.g,
        b: accentColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    if (light) {
      gsap.to(light, {
        intensity: card ? lighting?.intensity ?? (cue === "select" ? 66 : 57.2) : 0,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    const keyLight = roomSpotLightRef.current;
    if (keyLight) {
      gsap.to(keyLight.color, {
        r: keyColor.r,
        g: keyColor.g,
        b: keyColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
      gsap.to(keyLight, {
        intensity: lighting?.keyIntensity ?? roomKeyIntensity,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    const fillLight = roomFillLightRef.current;
    if (fillLight) {
      gsap.to(fillLight.color, {
        r: fillColor.r,
        g: fillColor.g,
        b: fillColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
      gsap.to(fillLight, {
        intensity: lighting?.fillIntensity ?? roomFillIntensity,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    const ambientLight = roomHemisphereLightRef.current;
    if (ambientLight) {
      gsap.to(ambientLight.groundColor, {
        r: groundColor.r,
        g: groundColor.g,
        b: groundColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    if (scene.background instanceof Color) {
      gsap.to(scene.background, {
        r: backgroundColor.r,
        g: backgroundColor.g,
        b: backgroundColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    const backdropMaterial = roomBackdropMaterialRef.current;
    if (backdropMaterial) {
      gsap.to(backdropMaterial.color, {
        r: backgroundColor.r,
        g: backgroundColor.g,
        b: backgroundColor.b,
        duration,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    const projectorEffect = cardCue?.effects?.find(
      (effect) => effect.type === "poster-projector",
    );
    animatePosterProjector(
      projectorEffect?.type === "poster-projector" ? projectorEffect : undefined,
      duration,
    );
  };

  const setSelectedCardHovered = (hovered: boolean) => {
    if (selectedCardHoveredRef.current === hovered) return;
    selectedCardHoveredRef.current = hovered;

    const selectedCard = selectedCardRef.current;
    if (!selectedCard) return;
    const cardMesh = getCardMesh(selectedCard);
    if (!cardMesh) return;

    gsap.to(cardMesh.scale, {
      x: hovered ? 1.018 : 1,
      y: hovered ? 1.018 : 1,
      z: hovered ? 1.018 : 1,
      duration: 0.18,
      ease: "power2.out",
      overwrite: "auto",
    });
    const borderMaterial = selectedCard.userData.hoverBorderMaterial;
    if (borderMaterial instanceof MeshBasicMaterial) {
      gsap.to(borderMaterial, {
        opacity: hovered ? 0.9 : 0,
        duration: 0.18,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const updateSelectedCardResponse = (
    intersection: ReturnType<Raycaster["intersectObject"]>[number] | null,
  ) => {
    const selectedCard = selectedCardRef.current;
    const setters = cursorFlexSettersRef.current;
    const position =
      selectedCard && intersection
        ? updateCursorPosition(selectedCard, intersection)
        : null;

    if (!selectedCard || !position || !setters) {
      setters?.amount(0);
      setters?.wakeAmount(0);
      setters?.highlightAmount(0);
      selectedTiltSettersRef.current?.x(0);
      selectedTiltSettersRef.current?.y(Math.PI);
      setSelectedCardHovered(false);
      cursorPositionRef.current = null;
      return;
    }

    cursorFlexState.current.cardId = selectedCard.userData.cardId;
    setters.amount(-0.035);
    setters.wakeAmount(0.022);
    setters.highlightAmount(0.48);
    selectedTiltSettersRef.current?.x(-position.y * 0.045);
    selectedTiltSettersRef.current?.y(Math.PI + position.x * 0.045);
    setSelectedCardHovered(true);
  };

  const scheduleCardHover = (cardGroup: Group | null) => {
    if (selectedCardRef.current || hoverCandidateRef.current === cardGroup) {
      return;
    }

    hoverCandidateRef.current = cardGroup;
    cardHoverTimerRef.current?.kill();
    if (!cardGroup) {
      setHoveredCard(null);
      return;
    }

    cardHoverTimerRef.current = gsap.delayedCall(cardHoverDelay, () => {
      if (
        hoverCandidateRef.current === cardGroup &&
        !selectedCardRef.current
      ) {
        setHoveredCard(cardGroup);
      }
    });
  };

  const updatePointerHover = () => {
    const wheel = wheelRef.current;
    if (!wheel) {
      pointerOverWheelRef.current = false;
      scheduleCardHover(null);
      return false;
    }

    camera.updateMatrixWorld();
    wheel.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    const intersections = raycaster.intersectObject(wheel, true);
    pointerOverWheelRef.current = intersections.length > 0;

    const cardHit = intersections.find(
      ({ object }) => findCardGroup(object) !== null,
    );
    const cardGroupHit = cardHit ? findCardGroup(cardHit.object) : null;
    if (!selectedCardRef.current) {
      scheduleCardHover(cardGroupHit);
      if (cardGroupHit && cardHit) {
        updateHoveredCardResponse(cardGroupHit, cardHit);
      }
    }

    const selectedIntersection = selectedCardRef.current
      ? intersections.find(
          ({ object }) => findCardGroup(object) === selectedCardRef.current,
        )
      : undefined;
    if (selectedCardRef.current) {
      updateSelectedCardResponse(selectedIntersection ?? null);
    }
    gl.domElement.style.cursor = selectedCardRef.current
      ? "pointer"
      : userMotionActiveRef.current
        ? "grabbing"
        : cardHit
          ? "pointer"
          : pointerOverWheelRef.current
            ? "grab"
            : "default";

    return pointerOverWheelRef.current;
  };

  const setSpinPaused = (
    paused: boolean,
    duration = hoverStopDuration,
  ) => {
    if (!paused && selectedCardRef.current) return;
    if (spinPausedRef.current === paused) return;
    spinPausedRef.current = paused;

    const timeScale = paused ? 0 : 1;
    const scaleVars = {
      timeScale,
      duration,
      ease: "power2.inOut",
      overwrite: true,
    };

    spinScaleTweenRef.current?.kill();
    if (spinTweenRef.current) {
      spinScaleTweenRef.current = gsap.to(spinTweenRef.current, scaleVars);
    }

    dragScaleTweenRef.current?.kill();
    const draggable = draggableRef.current;
    if (draggable?.isThrowing) {
      dragScaleTweenRef.current = gsap.to(draggable.tween, scaleVars);
    }
    if (paused) windToRef.current?.(0);
  };

  useEffect(() => {
    const state = cursorFlexState.current;
    cursorFlexSettersRef.current = {
      x: gsap.quickTo(state, "x", { duration: 0.18, ease: "power2.out" }),
      y: gsap.quickTo(state, "y", { duration: 0.18, ease: "power2.out" }),
      amount: gsap.quickTo(state, "amount", {
        duration: 0.22,
        ease: "power2.out",
      }),
      directionX: gsap.quickTo(state, "directionX", {
        duration: 0.2,
        ease: "power2.out",
      }),
      directionY: gsap.quickTo(state, "directionY", {
        duration: 0.2,
        ease: "power2.out",
      }),
      wakeAmount: gsap.quickTo(state, "wakeAmount", {
        duration: 0.22,
        ease: "power2.out",
      }),
      highlightAmount: gsap.quickTo(state, "highlightAmount", {
        duration: 0.22,
        ease: "power2.out",
      }),
    };

    return () => {
      gsap.killTweensOf(state);
      cursorFlexSettersRef.current = null;
    };
  }, []);

  const killSelectionTweens = (cardGroup: Group) => {
    gsap.killTweensOf(cardGroup.position);
    gsap.killTweensOf(cardGroup.rotation);
    gsap.killTweensOf(cardGroup.scale);
    selectionTimelineRef.current?.kill();
    selectionTimelineRef.current = null;
  };

  const returnCardToWheel = (cardGroup: Group) => {
    selectionDelayRef.current?.kill();
    selectionDelayRef.current = null;
    killSelectionTweens(cardGroup);
    const cardMesh = getCardMesh(cardGroup);
    cursorFlexSettersRef.current?.amount(0);
    cursorFlexSettersRef.current?.wakeAmount(0);
    cursorFlexSettersRef.current?.highlightAmount(0);
    setSelectedCardHovered(false);
    setSceneCue(null, null);
    selectedTiltSettersRef.current = null;
    if (cardMesh) gsap.killTweensOf(cardMesh.rotation);
    const baseX = cardGroup.userData.hoverBaseX;
    const baseZ = cardGroup.userData.hoverBaseZ;
    const homeRotationY = cardGroup.userData.homeRotationY;
    if (
      typeof baseX !== "number" ||
      typeof baseZ !== "number" ||
      typeof homeRotationY !== "number"
    ) {
      selectedCardRef.current = null;
      cursorFlexState.current.cardId = null;
      cursorPositionRef.current = null;
      draggableRef.current?.enable();
      return;
    }

    const timeline = gsap.timeline({
      onComplete: () => {
        if (selectedCardRef.current !== cardGroup) return;
        selectedCardRef.current = null;
        cursorFlexState.current.cardId = null;
        cursorPositionRef.current = null;
        selectedCardHoveredRef.current = false;
        selectedTiltSettersRef.current = null;
        draggableRef.current?.enable();
        if (pointerOverWheelRef.current) scheduleIdleStop();
        else setSpinPaused(false);
        updatePointerHover();
      },
    });
    selectionTimelineRef.current = timeline;
    timeline
      .to(
        cardGroup.position,
        {
          x: baseX,
          y: 0,
          z: baseZ,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      )
      .to(
        cardGroup.rotation,
        {
          x: 0,
          y: homeRotationY,
          z: 0,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      )
      .to(
        cardGroup.scale,
        {
          x: 1,
          y: 1,
          z: 1,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      );
    if (cardMesh) {
      timeline.to(
        cardMesh.rotation,
        {
          x: 0,
          y: Math.PI,
          z: 0,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      );
    }
  };

  const closeSelectedCard = () => {
    const selectedCard = selectedCardRef.current;
    if (selectedCard) returnCardToWheel(selectedCard);
  };

  useEffect(() => {
    closeSelectedCardRef.current = closeSelectedCard;
    return () => {
      if (closeSelectedCardRef.current === closeSelectedCard) {
        closeSelectedCardRef.current = null;
      }
    };
  }, [closeSelectedCardRef]);

  const focusCardInFront = (cardGroup: Group) => {
    const parent = cardGroup.parent;
    if (!parent) return;

    parent.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);

    const cameraPosition = camera.getWorldPosition(new Vector3());
    const cameraDirection = camera.getWorldDirection(new Vector3());
    const targetWorldPosition = cameraPosition.addScaledVector(
      cameraDirection,
      4.5,
    );
    const targetPosition = parent.worldToLocal(targetWorldPosition);
    const parentQuaternion = parent.getWorldQuaternion(new Quaternion());
    const targetWorldQuaternion = camera
      .getWorldQuaternion(new Quaternion())
      .multiply(
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
      );
    const targetQuaternion = parentQuaternion
      .invert()
      .multiply(targetWorldQuaternion);
    const targetRotation = new Euler().setFromQuaternion(targetQuaternion);
    const nearestAngle = (current: number, target: number) =>
      current + Math.atan2(Math.sin(target - current), Math.cos(target - current));
    const selectedScale =
      cards.find(({ id }) => id === cardGroup.userData.cardId)?.scene?.select
        ?.cardScale ?? 1.35;

    killSelectionTweens(cardGroup);
    const timeline = gsap.timeline();
    selectionTimelineRef.current = timeline;
    timeline
      .to(
        cardGroup.position,
        {
          x: targetPosition.x,
          y: targetPosition.y,
          z: targetPosition.z,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      )
      .to(
        cardGroup.rotation,
        {
          x: nearestAngle(cardGroup.rotation.x, targetRotation.x),
          y: nearestAngle(cardGroup.rotation.y, targetRotation.y),
          z: nearestAngle(cardGroup.rotation.z, targetRotation.z),
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      )
      .to(
        cardGroup.scale,
        {
          x: selectedScale,
          y: selectedScale,
          z: selectedScale,
          duration: selectionTransitionDuration,
          ease: "power3.inOut",
        },
        0,
      );
  };

  const handleCardSelect = (cardGroup: Group) => {
    if (selectedCardRef.current === cardGroup) {
      const destination = cards.find((card) => card.id === cardGroup.userData.cardId)?.href;
      if (destination) {
        window.location.assign(destination);
        return;
      }
      selectionDelayRef.current?.kill();
      returnCardToWheel(cardGroup);
      return;
    }
    if (selectedCardRef.current) {
      returnCardToWheel(selectedCardRef.current);
      return;
    }

    selectedCardRef.current = cardGroup;
    cursorFlexState.current.cardId = cardGroup.userData.cardId;
    const cardMesh = getCardMesh(cardGroup);
    if (cardMesh) {
      selectedTiltSettersRef.current = {
        x: gsap.quickTo(cardMesh.rotation, "x", {
          duration: 0.18,
          ease: "power2.out",
        }),
        y: gsap.quickTo(cardMesh.rotation, "y", {
          duration: 0.18,
          ease: "power2.out",
        }),
      };
    }
    draggableRef.current?.disable();
    hoverCandidateRef.current = null;
    cardHoverTimerRef.current?.kill();
    idleTimerRef.current?.kill();
    setHoveredCard(null);
    setSceneCue(cardGroup, "select");

    const wasPaused = spinPausedRef.current;
    setSpinPaused(true, selectionStopDuration);
    updatePointerHover();
    const startFocus = () => {
      if (selectedCardRef.current === cardGroup) {
        focusCardInFront(cardGroup);
      }
    };

    if (wasPaused) startFocus();
    else {
      selectionDelayRef.current = gsap.delayedCall(
        selectionStopDuration,
        startFocus,
      );
    }
  };

  const scheduleIdleStop = () => {
    if (userMotionActiveRef.current) return;
    idleTimerRef.current?.kill();
    idleTimerRef.current = gsap.delayedCall(hoverIdleDelay, () => {
      if (updatePointerHover() && !userMotionActiveRef.current) {
        setSpinPaused(true);
      }
    });
  };

  const completeUserMotion = () => {
    userMotionActiveRef.current = false;
    updatePointerHover();
    if (pointerOverWheelRef.current) scheduleIdleStop();
  };

  useGSAP(
    () => {
      const wheel = wheelRef.current;
      if (!wheel) return;

      spinTweenRef.current = gsap.to(wheel.rotation, {
        y: ((rotation + 360) * Math.PI) / 180,
        duration: wheelRotationDuration,
        repeat: -1,
        ease: "none",
      });
    },
    { dependencies: [rotation], revertOnUpdate: true },
  );

  useEffect(() => {
    const setWind = gsap.quickTo(windState.current, "value", {
      duration: 0.3,
      ease: "power2.out",
    });
    windToRef.current = setWind;
    let previousX = 0;
    let previousTime = 0;

    const syncDragOffset = (draggable: Draggable) => {
      const dragRotation = dragRotationRef.current;
      if (!dragRotation) return;

      dragRotation.rotation.y = draggable.x * wheelDragRadiansPerPixel;
    };

    const syncWind = (draggable: Draggable) => {
      const currentTime = performance.now() / 1000;
      const elapsed = Math.max(currentTime - previousTime, 1 / 240);
      const angularVelocity =
        ((draggable.x - previousX) * wheelDragRadiansPerPixel) / elapsed;
      const normalizedSpeed = Math.min(
        Math.abs(angularVelocity) / maxWindAngularVelocity,
        1,
      );

      previousX = draggable.x;
      previousTime = currentTime;
      setWind(-Math.sign(angularVelocity) * normalizedSpeed ** 2);
    };

    const [draggable] = Draggable.create(dragProxy, {
      type: "x",
      trigger: gl.domElement,
      inertia: true,
      throwResistance: 2500,
      cursor: "grab",
      activeCursor: "grabbing",
      onPress: function (this: Draggable) {
        previousX = this.x;
        previousTime = performance.now() / 1000;
        setWind(0);
      },
      onDragStart: function () {
        userMotionActiveRef.current = true;
        idleTimerRef.current?.kill();
      },
      onDrag: function (this: Draggable) {
        syncDragOffset(this);
        syncWind(this);
      },
      onThrowUpdate: function (this: Draggable) {
        syncDragOffset(this);
        syncWind(this);
      },
      onDragEnd: function (this: Draggable) {
        if (!this.isThrowing) {
          setWind(0);
          completeUserMotion();
        }
      },
      onThrowComplete: function () {
        setWind(0);
        completeUserMotion();
      },
    });
    draggableRef.current = draggable ?? null;

    return () => {
      draggable?.kill();
      if (draggableRef.current === draggable) draggableRef.current = null;
      windToRef.current = null;
      setWind.tween.kill();
    };
  }, [dragProxy, gl.domElement]);

  useEffect(() => {
    const canvas = gl.domElement;

    const handlePointerMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      const wheel = wheelRef.current;
      if (!wheel || bounds.width === 0 || bounds.height === 0) return;

      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      const isOverWheel = updatePointerHover();

      if (isOverWheel) {
        if (!spinPausedRef.current && !userMotionActiveRef.current) {
          scheduleIdleStop();
        }
      } else {
        idleTimerRef.current?.kill();
        setSpinPaused(false);
      }
    };

    const handlePointerLeave = () => {
      pointerOverWheelRef.current = false;
      scheduleCardHover(null);
      updateSelectedCardResponse(null);
      if (!selectedCardRef.current) cursorPositionRef.current = null;
      idleTimerRef.current?.kill();
      setSpinPaused(false);
      canvas.style.cursor = "default";
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerenter", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerenter", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [camera, gl.domElement, pointer, raycaster]);

  useEffect(
    () => () => {
      idleTimerRef.current?.kill();
      cardHoverTimerRef.current?.kill();
      selectionDelayRef.current?.kill();
      selectionTimelineRef.current?.kill();
      spinScaleTweenRef.current?.kill();
      dragScaleTweenRef.current?.kill();
      wheelRef.current?.traverse((object) => {
        gsap.killTweensOf(object.position);
        gsap.killTweensOf(object.rotation);
        gsap.killTweensOf(object.scale);
        if (object instanceof Mesh && object.material instanceof MeshBasicMaterial) {
          gsap.killTweensOf(object.material);
        }
      });
      const lights = [roomPointLightRef.current, roomHemisphereLightRef.current, roomFillLightRef.current, roomSpotLightRef.current, posterProjectorLightRef.current];
      for (const light of lights) {
        if (!light) continue;
        gsap.killTweensOf(light);
        gsap.killTweensOf(light.color);
        gsap.killTweensOf(light.userData);
      }
      if (roomHemisphereLightRef.current) gsap.killTweensOf(roomHemisphereLightRef.current.groundColor);
      if (roomBackdropMaterialRef.current) gsap.killTweensOf(roomBackdropMaterialRef.current.color);
      if (scene.background instanceof Color) gsap.killTweensOf(scene.background);
    },
    [],
  );

  const handleSurfaceClick = (event: { stopPropagation: () => void }) => {
    if (!selectedCardRef.current) return;
    event.stopPropagation();
    closeSelectedCard();
  };

  return {
    wheelRef,
    dragRotationRef,
    windState,
    cursorFlexState,
    roomBackdropMaterialRef,
    handleCardSelect,
    handleSurfaceClick,
    roomPointLightRef,
    roomHemisphereLightRef,
    roomFillLightRef,
    roomSpotLightRef,
    posterProjectorLightRef,
  };
}
