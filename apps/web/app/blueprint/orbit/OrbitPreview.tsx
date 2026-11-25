"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createOrbitScene } from "./orbit-scene";
import styles from "./orbit.module.css";

export default function OrbitPreview({ embedded = false }: { embedded?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const setPaused = useRef<(paused: boolean) => void>(() => {});
  const [paused, updatePaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setClearColor(0, 0);
    element.appendChild(renderer.domElement);
    const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, .1, 30);
    camera.position.z = 12;
    const orbit = createOrbitScene(renderer, ratio);
    element.dataset.particleEngine = orbit.particleEngine;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastTime = 0;
    let visible = true;
    let stopped = false;
    let lost = false;
    let shaderFailed = false;
    const target = new THREE.Vector3();
    const velocity = new THREE.Vector2();
    const pointerMovement = new THREE.Vector2();
    let lastPointerTime = 0;

    const stir = (event: PointerEvent) => {
      if (stopped || lost || motion.matches) return;
      const bounds = element.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      const worldX = THREE.MathUtils.lerp(camera.left, camera.right, x);
      const worldY = THREE.MathUtils.lerp(camera.top, camera.bottom, y);
      const now = performance.now();
      if (now - lastPointerTime < 160) {
        const seconds = Math.max((now - lastPointerTime) / 1000, 1 / 120);
        const movement = pointerMovement.set(worldX - target.x, worldY - target.y);
        movement.multiplyScalar(.045 / seconds).clampLength(0, .85);
        velocity.lerp(movement, .25);
      }
      target.set(worldX, worldY, x >= 0 && x <= 1 && y >= 0 && y <= 1 ? 1 : 0);
      lastPointerTime = now;
    };
    const release = () => { target.z = 0; };
    element.addEventListener("pointermove", stir);
    element.addEventListener("pointerdown", stir);
    element.addEventListener("pointerleave", release);
    element.addEventListener("pointercancel", release);


    renderer.debug.onShaderError = () => { shaderFailed = true; };

    const draw = () => {
      if (lost) return;
      renderer.render(orbit.scene, camera);
      if (shaderFailed) {
        lost = true;
        setReady(false);
      }
    };
    const tick = (now: number) => {
      frame = 0;
      if (stopped || lost || !visible || document.hidden || motion.matches) return;
      const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .05) : 0;
      orbit.time.value += elapsed;
      const pointerAge = Math.max(0, (now - lastPointerTime) / 1000 - .12);
      const strength = target.z * Math.exp(-pointerAge * 1.6);
      orbit.cursor.x = THREE.MathUtils.damp(orbit.cursor.x, target.x, 6, elapsed);
      orbit.cursor.y = THREE.MathUtils.damp(orbit.cursor.y, target.y, 6, elapsed);
      orbit.cursor.z = THREE.MathUtils.damp(orbit.cursor.z, strength, strength > orbit.cursor.z ? 4.5 : 2, elapsed);
      orbit.drift.lerp(velocity, 1 - Math.exp(-4 * elapsed));
      velocity.multiplyScalar(Math.exp(-2 * elapsed));
      lastTime = now;
      orbit.update(elapsed);
      draw();
      if (!lost) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      cancelAnimationFrame(frame);
      lastTime = 0;
      if (!stopped && !lost && visible && !document.hidden && !motion.matches) {
        frame = requestAnimationFrame(tick);
      }
    };
    setPaused.current = (value) => { stopped = value; wake(); };
    const resize = () => {
      const {width,height} = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width,height);
      const halfWidth = Math.max(3.55, 2.7 * width / height);
      const halfHeight = halfWidth * height / width;
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      draw();
      setReady(!lost);
    };
    const contextLost = () => { lost = true; cancelAnimationFrame(frame); setReady(false); };
    const sizes = new ResizeObserver(resize);
    sizes.observe(element);
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
    visibility.observe(element);
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", wake);
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    resize();
    wake();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      setPaused.current = () => {};
      element.removeEventListener("pointermove", stir);
      element.removeEventListener("pointerdown", stir);
      element.removeEventListener("pointerleave", release);
      element.removeEventListener("pointercancel", release);

      orbit.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <>
    <figure className={styles.figure + (embedded ? " " + styles.embedded : "")} aria-label="Blush pink planet with a particle wake and a flowing glass ribbon">
      <div ref={host} className={styles.scene} data-renderer={ready ? "webgl" : "fallback"} aria-hidden="true" />
      {!ready && <div className={styles.fallback} aria-hidden="true"><i /></div>}
    </figure>
    {ready && <button className={styles.motion + (embedded ? " " + styles.embeddedMotion : "")} type="button" onClick={() => {
      setPaused.current(!paused);
      updatePaused(!paused);
    }}>{paused ? "▷ Play motion" : "Ⅱ Pause motion"}</button>}
  </>;
}
