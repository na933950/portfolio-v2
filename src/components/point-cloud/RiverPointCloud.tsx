import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { MathUtils } from "three";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { createRiverWalk, start } from "./riverWalk";
import RiverLights from "./RiverLights";
import RiverNight, { sampleShore } from "./RiverNight";
import WalkingTrail from "./WalkingTrail";

export type WalkInput = { forward: number; sideways: number };

export default function RiverPointCloud({ input, paused }: { input: WalkInput; paused: boolean }) {
  const geometry = useLoader(PLYLoader, "/travel/river-test4.ply");
  const { camera, gl, invalidate, size, viewport } = useThree();
  const shore = useMemo(() => sampleShore(geometry), [geometry]);
  const time = useMemo(() => ({ value: 0 }), []);
  const animate = useRef(false);

  useEffect(() => () => shore.dispose(), [shore]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame: number | undefined;
    function update() {
      window.clearInterval(frame);
      animate.current = !paused && !motion.matches;
      if (animate.current) frame = window.setInterval(() => invalidate(), 1000 / 30);
      else invalidate();
    }
    update();
    motion.addEventListener("change", update);
    return () => {
      window.clearInterval(frame);
      motion.removeEventListener("change", update);
    };
  }, [invalidate, paused]);

  const walk = useMemo(createRiverWalk, []);
  const gait = useRef({ phase: 0, strength: 0 });
  const position = useMemo(() => start.clone(), []);
  const view = useRef({ yaw: 0.49, pitch: -0.18 });

  useLayoutEffect(() => {
    // Start on the waterfront side of the bridge, facing the illuminated facade.
    position.copy(start);
    position.z -= 0.38;
    camera.position.copy(position);
    invalidate();
  }, [camera, invalidate, position]);

  useEffect(() => {
    if (!paused && (input.forward || input.sideways)) invalidate();
  }, [input, invalidate, paused]);

  useEffect(() => {
    if (paused) return;
    const canvas = gl.domElement;
    let last: { id: number; x: number; y: number } | undefined;

    function turn(dx: number, dy: number) {
      if (!dx && !dy) return;
      const sensitivity = 3.6 / Math.max(360, canvas.clientWidth);
      const look = view.current;
      look.yaw -= dx * sensitivity;
      look.pitch = MathUtils.clamp(look.pitch - dy * sensitivity, -1.55, 1.55);
      invalidate();
    }

    // Locked browsers send relative mouse events with fixed client coordinates.
    function mouseLook(event: MouseEvent) {
      if (document.pointerLockElement === canvas) turn(event.movementX, event.movementY);
    }

    // Keep touch and uncaptured mouse look available before activation and
    // in browsers where pointer lock is unavailable.
    function look(event: PointerEvent) {
      if (!event.isPrimary || document.pointerLockElement) return;
      if (last?.id === event.pointerId) {
        turn(event.clientX - last.x, event.clientY - last.y);
      }
      last = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }

    function stopLook() {
      last = undefined;
    }

    canvas.addEventListener("mousemove", mouseLook);
    canvas.addEventListener("pointerenter", look);
    canvas.addEventListener("pointermove", look);
    canvas.addEventListener("pointerleave", stopLook);
    canvas.addEventListener("pointercancel", stopLook);
    window.addEventListener("blur", stopLook);
    return () => {
      canvas.removeEventListener("mousemove", mouseLook);
      window.removeEventListener("blur", stopLook);
      canvas.removeEventListener("pointerenter", look);
      canvas.removeEventListener("pointermove", look);
      canvas.removeEventListener("pointerleave", stopLook);
      canvas.removeEventListener("pointercancel", stopLook);
    };
  }, [gl, invalidate, paused]);

  useFrame((_, delta) => {
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    if (animate.current) time.value += dt;
    const { forward, sideways } = input;
    const look = view.current;
    let distance = 0;
    if (forward || sideways) {
      distance = walk(position, look.yaw, forward, sideways, delta);
      invalidate();
    }

    // One full stride per 0.9 scene units. Keep head movement out of path constraints.
    const step = gait.current;
    step.phase += distance * 2 * Math.PI / 0.9;
    const moving = animate.current && distance > 0.00001;
    step.strength = animate.current ? MathUtils.damp(step.strength, moving ? 1 : 0, 14, dt) : 0;
    camera.position.copy(position);
    if (step.strength > 0.001) {
      const sway = 0.009 * step.strength * Math.sin(step.phase);
      camera.position.x += Math.cos(look.yaw) * sway;
      camera.position.z -= Math.sin(look.yaw) * sway;
      camera.position.y -= 0.012 * step.strength * Math.cos(2 * step.phase);
    }
    camera.rotation.set(look.pitch, look.yaw, 0, "YXZ");
  }, -1);

  return (
    <>
      <RiverNight geometry={shore} time={time} />
      <RiverLights geometry={geometry} shore={shore} height={size.height * viewport.dpr} time={time} />
      <WalkingTrail time={time} />
    </>
  );
}
