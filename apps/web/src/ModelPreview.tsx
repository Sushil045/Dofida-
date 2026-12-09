import { useEffect, useRef, useState } from "react";
import styles from "./portal-workspace.module.css";

// F23-02: three.js and the GLTF loader load only after the client asks for the 3D view,
// so public pages and the rest of the portal never download viewer code.
export function ModelPreview({ src, label }: { src: string; label: string }) {
  const [state, setState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state !== "loading" || !host.current) return;
    let stop = () => {};
    let active = true;
    (async () => {
      const [THREE, { GLTFLoader }, { OrbitControls }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/controls/OrbitControls.js"),
      ]);
      const element = host.current;
      if (!active || !element) return;
      const canvas = document.createElement("canvas");
      if (!canvas.getContext("webgl2") && !canvas.getContext("webgl")) throw new Error("WebGL unavailable");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      const width = element.clientWidth || 640, height = Math.round(width * 0.62);
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(width, height);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8f7aa0, 2.2));
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.01, 1000);
      const model = (await new GLTFLoader().loadAsync(src)).scene;
      if (!active) { renderer.dispose(); return; }
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3()).length() || 1;
      model.position.sub(box.getCenter(new THREE.Vector3()));
      scene.add(model);
      camera.position.set(0, size * 0.35, size * 1.4);
      const controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", label + ". Drag or use arrow keys to rotate.");
      controls.listenToKeyEvents(canvas);
      element.replaceChildren(canvas);
      let frame = 0;
      const draw = () => { controls.update(); renderer.render(scene, camera); frame = requestAnimationFrame(draw); };
      draw();
      stop = () => { cancelAnimationFrame(frame); controls.dispose(); renderer.dispose(); };
      setState("ready");
    })().catch(() => { if (active) setState("failed"); });
    return () => { active = false; stop(); };
  }, [state, src, label]);

  return <div className={styles.modelPreview}>
    {state === "idle" && <button type="button" className="button" onClick={() => setState("loading")}>View 3D model</button>}
    {state === "loading" && <p role="status">Loading 3D model…</p>}
    {state === "failed" && <p role="alert">The 3D view isn’t available on this device. Ask the studio for a turntable video or still renders.</p>}
    <div ref={host} hidden={state !== "ready" && state !== "loading"} />
  </div>;
}
