import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import RiverPointCloud, { type WalkInput } from "../components/point-cloud/RiverPointCloud";

const idle: WalkInput = { forward: 0, sideways: 0 };
const controls = [
  { label: "Forward", symbol: "↑", keys: ["KeyW", "ArrowUp"], input: { forward: 1, sideways: 0 } },
  { label: "Left", symbol: "←", keys: ["KeyA", "ArrowLeft"], input: { forward: 0, sideways: -1 } },
  { label: "Backward", symbol: "↓", keys: ["KeyS", "ArrowDown"], input: { forward: -1, sideways: 0 } },
  { label: "Right", symbol: "→", keys: ["KeyD", "ArrowRight"], input: { forward: 0, sideways: 1 } },
];

function LoadingScene() {
  return <p className="travel-loading" role="status">Loading the riverfront…</p>;
}

// Capture requires a user gesture. If the browser declines, ordinary
// pointer motion on the canvas still works.
function captureMouse(canvas: HTMLCanvasElement | null) {
  if (!canvas?.requestPointerLock || document.pointerLockElement) return;
  canvas.requestPointerLock()?.catch(() => {});
}

export default function TravelPage() {
  const [keyboardInput, setKeyboardInput] = useState(idle);
  const [buttonInput, setButtonInput] = useState(idle);
  const [paused, setPaused] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stay = useRef<HTMLButtonElement>(null);
  const wasLocked = useRef(false);
  const reacquire = useRef(false);

  function openExit() {
    if (dialog.current?.open) return;
    reacquire.current = wasLocked.current;
    if (canvas.current && document.pointerLockElement === canvas.current) document.exitPointerLock();
    setKeyboardInput(idle);
    setButtonInput(idle);
    setPaused(true);
    // Pointer lock restores the OS cursor to the activation point. Keep the
    // scene's centered pointer visible until the user moves the mouse.
    dialog.current?.classList.add("travel-centered");
    dialog.current?.showModal();
    stay.current?.focus();
  }

  function resume() {
    dialog.current?.close();
    if (reacquire.current) captureMouse(canvas.current);
  }

  useEffect(() => {
    const pressed = new Set<string>();
    function update() {
      const input = { ...idle };
      for (const control of controls) {
        if (control.keys.some((key) => pressed.has(key))) {
          input.forward += control.input.forward;
          input.sideways += control.input.sideways;
        }
      }
      setKeyboardInput(input);
    }

    function down(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      const pauseKey = key === "b" || key === "escape";
      if (pauseKey) event.preventDefault();
      if (event.repeat) return;
      if (dialog.current?.open) {
        if (key === "y") window.location.assign("/");
        if (key === "n" || pauseKey) resume();
        return;
      }
      if (pauseKey) {
        pressed.clear();
        openExit();
        return;
      }
      if (!controls.some((control) => control.keys.includes(event.code))) return;
      event.preventDefault();
      if (pressed.size === 0 && window.matchMedia("(any-pointer: fine)").matches) {
        captureMouse(canvas.current);
      }
      if (pressed.has(event.code)) return;
      pressed.add(event.code);
      update();
    }

    function up(event: KeyboardEvent) {
      if (pressed.delete(event.code)) update();
    }

    function reset() {
      pressed.clear();
      setKeyboardInput(idle);
      setButtonInput(idle);
    }

    // Escape can be consumed by the browser when it releases pointer lock.
    function lockChanged() {
      const locked = !!canvas.current && document.pointerLockElement === canvas.current;
      if (locked) {
        if (dialog.current?.open) document.exitPointerLock();
      } else if (wasLocked.current && !dialog.current?.open) {
        pressed.clear();
        openExit();
      }
      wasLocked.current = locked;
    }

    document.addEventListener("pointerlockchange", lockChanged);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    const prompt = dialog.current;
    prompt?.addEventListener("close", reset);
    return () => {
      document.removeEventListener("pointerlockchange", lockChanged);
      if (canvas.current && document.pointerLockElement === canvas.current) document.exitPointerLock();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      prompt?.removeEventListener("close", reset);
    };
  }, []);

  const input = keyboardInput.forward || keyboardInput.sideways ? keyboardInput : buttonInput;
  return (
    <main className="travel-page" aria-label="Travel memories">
      <Suspense fallback={<LoadingScene />}>
        <Canvas
          ref={canvas}
          onClick={(event) => {
            if (!paused && (!(event.nativeEvent instanceof PointerEvent) || event.nativeEvent.pointerType === "mouse")) {
              captureMouse(canvas.current);
            }
          }}
          camera={{ fov: 64, near: 0.01, far: 100 }}
          dpr={[1, 1.5]}
          frameloop="demand"
          fallback={<p>Your browser could not display the 3D scene.</p>}
        >
          <color attach="background" args={["#171b26"]} />
          <RiverPointCloud input={input} paused={paused} />
        </Canvas>
        {!paused && <span className="travel-reticle" aria-hidden="true" />}
        <p className="travel-hint">WASD or arrows to walk · Click for continuous mouse look</p>
      </Suspense>
      <button className="travel-exit" type="button" aria-keyshortcuts="B Escape" onClick={openExit}>
        <kbd>B</kbd> / <kbd>Esc</kbd> Exit memory
      </button>
      <dialog
        ref={dialog}
        className="travel-prompt"
        aria-labelledby="exit-title"
        onPointerMove={(event) => {
          if (event.movementX || event.movementY) event.currentTarget.classList.remove("travel-centered");
        }}
        onPointerDown={(event) => event.currentTarget.classList.remove("travel-centered")}
        onClose={() => setPaused(false)}
      >
        <h1 id="exit-title">Exit memory?</h1>
        <span className="travel-reticle" aria-hidden="true" />
        <div>
          <a href="/" aria-keyshortcuts="Y"><kbd>Y</kbd> Yes, return home</a>
          <button ref={stay} type="button" aria-keyshortcuts="N Escape B" onClick={resume}>
            <kbd>N</kbd> Stay
          </button>
        </div>
      </dialog>
      <div className="travel-controls" role="group" aria-label="Walk">
        {controls.map((control) => (
          <button
            key={control.label}
            type="button"
            aria-label={control.label}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setButtonInput(control.input);
            }}
            onPointerUp={() => setButtonInput(idle)}
            onPointerCancel={() => setButtonInput(idle)}
            onLostPointerCapture={() => setButtonInput(idle)}
            onBlur={() => setButtonInput(idle)}
          >{control.symbol}</button>
        ))}
      </div>
    </main>
  );
}
