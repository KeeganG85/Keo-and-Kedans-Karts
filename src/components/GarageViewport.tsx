import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectSoftwareWebGL } from '../game/glDetect';
import { KartRig, buildKartRig } from '../game/models';
import { PlayerCustomization } from '../game/types';

interface GarageViewportProps {
  customization: PlayerCustomization;
  reducedMotion: boolean;
  celebrateSignal: number;
}

/**
 * Interactive 3D Turbo Garage rotating turntable platform.
 * Supports pointer/touch drag rotation, instant live model updates,
 * and a playful celebratory bounce/spin animation when customization is saved.
 */
export function GarageViewport({
  customization,
  reducedMotion,
  celebrateSignal,
}: GarageViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rebuildRef = useRef<(c: PlayerCustomization) => void>(() => {});
  const celebrateRef = useRef<() => void>(() => {});
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    rebuildRef.current(customization);
  }, [customization]);

  useEffect(() => {
    if (celebrateSignal > 0) {
      celebrateRef.current();
    }
  }, [celebrateSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e3a8a);
    scene.fog = new THREE.Fog(0x1e3a8a, 18, 48);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3b82f6, 0.72);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff5db, 1.45);
    key.position.set(6, 10, 7);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x36d9a3, 0.78);
    rim.position.set(-7, 5, -6);
    scene.add(rim);

    // Camera framed slightly left-offset so bottom/right customization dock never obscures kart
    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 640) / (container.clientHeight || 480),
      0.1,
      100,
    );
    camera.position.set(0, 3.25, 9.2);
    camera.lookAt(0, 1.05, 0);

    // Rotating glossy toy turntable platform
    const turntable = new THREE.Group();
    scene.add(turntable);

    const platGeo = new THREE.CylinderGeometry(3.2, 3.55, 0.45, 36);
    const platMat = new THREE.MeshStandardMaterial({
      color: 0x14213d,
      roughness: 0.3,
      metalness: 0.35,
    });
    const platform = new THREE.Mesh(platGeo, platMat);
    platform.position.y = -0.225;
    platform.receiveShadow = true;
    turntable.add(platform);

    const ringGeo = new THREE.TorusGeometry(3.28, 0.08, 12, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffd447,
      emissive: 0xff6b00,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    turntable.add(ring);

    // Garage backdrop curved floor & playful pillar accents
    const floorGeo = new THREE.CircleGeometry(28, 32);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x172554,
      roughness: 0.8,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.45;
    scene.add(floor);

    let rig: KartRig | null = null;
    let userYaw = 0.58;
    let dragging = false;
    let lastX = 0;
    let celebrateTimer = 0;
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    const mountRig = (c: PlayerCustomization) => {
      if (rig) {
        turntable.remove(rig.root);
        rig.dispose();
      }
      rig = buildKartRig(c, { castShadow: !isSoftwareGl });
      rig.root.position.set(0, 0, 0);
      turntable.add(rig.root);
    };

    mountRig(customization);
    rebuildRef.current = mountRig;
    celebrateRef.current = () => {
      celebrateTimer = 0.95;
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      userYaw += dx * 0.011;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      if (!dragging && !reducedMotionRef.current) {
        userYaw += dt * 0.36;
      }

      let bounceY = 0;
      let extraSpin = 0;
      if (celebrateTimer > 0) {
        celebrateTimer = Math.max(0, celebrateTimer - dt);
        const progress = 1 - celebrateTimer / 0.95;
        bounceY = Math.sin(progress * Math.PI * 2) * (1 - progress) * 0.55;
        extraSpin = Math.sin(progress * Math.PI) * Math.PI * 2;
      }

      turntable.rotation.y = userYaw + extraSpin;
      if (rig) {
        rig.root.position.y = Math.max(0, bounceY);
        if (!reducedMotionRef.current) {
          rig.driverGroup.position.y = 1.04 + Math.sin(now * 0.004) * 0.035;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (rig) rig.dispose();
      platGeo.dispose();
      platMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="garage-canvas-mount"
      className="h-full w-full touch-none"
      aria-label="Interactive 3D racer and kart showcase. Drag left or right to rotate."
    />
  );
}
