import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, Layers, Orbit, SunMoon } from 'lucide-react';
import type { StreetlightAsset } from '../types/nightpulse';

interface NightPulse3DSceneProps {
  streetlights: StreetlightAsset[];
}

interface InspectedNode {
  title: string;
  category: string;
  detail: string;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181A28';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 22 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Lane markings
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(124, 16, 8, 56);
  ctx.fillRect(124, 144, 8, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#15142B';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 12; row < 244; row += 22) {
    for (let col = 14; col < 242; col += 24) {
      const lit = Math.random() > 0.58;
      ctx.fillStyle = lit
        ? Math.random() > 0.35
          ? '#FDE68A'
          : '#5EEAD4'
        : '#1E1B3A';
      ctx.fillRect(col, row, 14, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function NightPulse3DScene({ streetlights }: NightPulse3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<'overview' | 'corridor' | 'hub'>('overview');
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [nightDepth, setNightDepth] = useState<'dusk' | 'midnight' | 'dawn'>('midnight');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [inspected, setInspected] = useState<InspectedNode>({
    title: 'MG Road Illuminated Corridor',
    category: 'Digital Twin Urban Stretch',
    detail: 'Click any streetlight pole, transit hub, or moving vehicle to inspect live digital twin metadata.',
  });

  const presetRef = useRef(preset);
  const autoOrbitRef = useRef(autoOrbit);
  const nightDepthRef = useRef(nightDepth);

  useEffect(() => {
    presetRef.current = preset;
  }, [preset]);
  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);
  useEffect(() => {
    nightDepthRef.current = nightDepth;
  }, [nightDepth]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 560;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    // Software WebGL / SwiftShader guard
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererString = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererString);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090814');
    scene.fog = new THREE.FogExp2('#090814', 0.018);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 220);
    camera.position.set(16, 11, 22);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 7;
    controls.maxDistance = 52;
    controls.target.set(0, 1.5, 0);

    // Three-point + hemisphere lighting
    const hemiLight = new THREE.HemisphereLight('#A78BFA', '#110E24', 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FEF3C7', 1.35);
    keyLight.position.set(18, 28, 16);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#2DD4BF', 0.65);
    rimLight.position.set(-16, 12, -18);
    scene.add(rimLight);

    // Ground & Roadway
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#0E0D1E',
      roughness: 0.92,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = !isSoftwareGl;
    scene.add(ground);

    const asphaltTex = createAsphaltTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.82,
      metalness: 0.12,
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 64), roadMat);
    road.position.y = 0.04;
    road.receiveShadow = !isSoftwareGl;
    scene.add(road);

    // Raised Pedestrian Sidewalks
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: '#252346',
      roughness: 0.85,
      metalness: 0.1,
    });
    [-4.8, 4.8].forEach((x) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 64), sidewalkMat);
      walk.position.set(x, 0.09, 0);
      walk.receiveShadow = !isSoftwareGl;
      scene.add(walk);
    });

    // InstancedMesh City Buildings
    const facadeTex = createBuildingFacadeTexture();
    const buildingMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.68,
      metalness: 0.25,
    });
    const buildingCount = 26;
    const buildingMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      buildingMat,
      buildingCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < buildingCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idx = Math.floor(i / 2);
      const h = 4 + ((i * 7) % 10);
      const w = 3.2 + (i % 3) * 0.9;
      const d = 4.2 + (i % 2) * 1.1;
      dummy.position.set(side * (9.5 + (i % 3) * 1.6), h / 2, -26 + idx * 4.4);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buildingMesh.setMatrixAt(i, dummy.matrix);
    }
    buildingMesh.instanceMatrix.needsUpdate = true;
    scene.add(buildingMesh);

    const inspectableMeshes: THREE.Object3D[] = [];

    // Composite Smart Streetlights (5-part THREE.Group)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.3 });
    const baseMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.5 });

    const lightAssets = streetlights.slice(0, 8);
    lightAssets.forEach((asset, idx) => {
      const group = new THREE.Group();
      const side = idx % 2 === 0 ? -1 : 1;
      const zPos = -21 + idx * 6;
      const isOperational = asset.status === 'operational';

      // 1. Concrete plinth
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.35, 10), baseMat);
      base.position.y = 0.25;
      // 2. Vertical pole
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 10), poleMat);
      mast.position.y = 2.4;
      // 3. Cantilever arm
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat);
      arm.position.set(-side * 0.5, 4.5, 0);
      // 4. Lamp housing
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.22), baseMat);
      housing.position.set(-side * 0.95, 4.46, 0);
      // 5. Luminaire emitter
      const bulbMat = new THREE.MeshStandardMaterial({
        color: isOperational ? '#FDE68A' : '#F97316',
        emissive: isOperational ? '#FBBF24' : '#EA580C',
        emissiveIntensity: isOperational ? 2.4 : 0.45,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), bulbMat);
      bulb.position.set(-side * 0.95, 4.37, 0);

      group.add(base, mast, arm, housing, bulb);
      if (isOperational) {
        const pool = new THREE.PointLight('#FDE68A', 2.4, 10, 1.8);
        pool.position.set(-side * 0.95, 4.1, 0);
        group.add(pool);
      }
      group.position.set(side * 4.2, 0.08, zPos);
      group.userData = {
        meta: {
          title: `Pole ${asset.poleCode}`,
          category: isOperational ? 'Operational Smart Streetlight' : 'Reported Lighting Outage',
          detail: `${asset.corridor} · Status: ${asset.status.replace(/_/g, ' ')}`,
        },
      };
      scene.add(group);
      inspectableMeshes.push(group);
    });

    // Composite Guardian Transit Hub (6-part THREE.Group)
    const hubGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.22, 6.2),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 })
    );
    deck.position.y = 0.25;
    hubGroup.add(deck);

    const pillarMat = new THREE.MeshStandardMaterial({ color: '#64748B', metalness: 0.7, roughness: 0.25 });
    [
      [-1.1, -2.2],
      [-1.1, 2.2],
      [1.1, -2.2],
      [1.1, 2.2],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 10), pillarMat);
      p.position.set(px, 1.6, pz);
      hubGroup.add(p);
    });

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.14, 6.4),
      new THREE.MeshStandardMaterial({ color: '#0F766E', metalness: 0.35, roughness: 0.4 })
    );
    canopy.position.y = 3.0;
    hubGroup.add(canopy);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.9, 12),
      new THREE.MeshStandardMaterial({
        color: '#2DD4BF',
        emissive: '#14B8A6',
        emissiveIntensity: 2.0,
      })
    );
    beacon.position.set(0, 3.6, 0);
    hubGroup.add(beacon);
    const hubLight = new THREE.PointLight('#2DD4BF', 3.0, 12);
    hubLight.position.set(0, 2.8, 0);
    hubGroup.add(hubLight);

    hubGroup.position.set(5.4, 0, -2);
    hubGroup.userData = {
      meta: {
        title: 'Trinity / Metro Guardian Hub',
        category: '24x7 Transit Refuge & Check-in Node',
        detail: 'Mapped active shelter lighting, emergency assistance beacon, and transit boarding bay.',
      },
    };
    scene.add(hubGroup);
    inspectableMeshes.push(hubGroup);

    // Composite Moving Commuter Vehicle (8-part THREE.Group)
    const cabGroup = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.45, 3.1),
      new THREE.MeshStandardMaterial({ color: '#14B8A6', metalness: 0.55, roughness: 0.25 })
    );
    chassis.position.y = 0.42;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.48, 1.6),
      new THREE.MeshStandardMaterial({ color: '#0F172A', metalness: 0.7, roughness: 0.15 })
    );
    cabin.position.set(0, 0.85, -0.15);
    cabGroup.add(chassis, cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.85 });
    [
      [-0.75, 0.24, 0.95],
      [0.75, 0.24, 0.95],
      [-0.75, 0.24, -0.95],
      [0.75, 0.24, -0.95],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      cabGroup.add(w);
    });

    const headMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FDE047',
      emissiveIntensity: 3.0,
    });
    [-0.45, 0.45].forEach((hx) => {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), headMat);
      h.position.set(hx, 0.46, 1.56);
      cabGroup.add(h);
    });

    cabGroup.position.set(1.5, 0.05, -20);
    cabGroup.userData = {
      meta: {
        title: 'Active Verified Ride (KA-03-MN-4821)',
        category: 'Journey Guardian Tracked Vehicle',
        detail: 'Travelling northbound along illuminated corridor with milestone check-in enabled.',
      },
    };
    scene.add(cabGroup);
    inspectableMeshes.push(cabGroup);

    // Raycasting for object click inspection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(inspectableMeshes, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.meta) {
          obj = obj.parent;
        }
        if (obj?.userData?.meta) {
          setInspected(obj.userData.meta);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(300, entry.contentRect.width);
      const h = Math.max(360, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop with software GL pacing
    let animId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let cabZ = -22;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Update vehicle motion
      cabZ += dt * 4.5;
      if (cabZ > 24) cabZ = -24;
      cabGroup.position.z = cabZ;

      // Camera presets
      const currentPreset = presetRef.current;
      const targetPos =
        currentPreset === 'hub'
          ? new THREE.Vector3(12, 6, 6)
          : currentPreset === 'corridor'
          ? new THREE.Vector3(0.5, 4.5, 18)
          : new THREE.Vector3(16, 11, 22);

      if (!autoOrbitRef.current) {
        camera.position.lerp(targetPos, 0.04);
      } else if (currentPreset === 'overview') {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.55;
      } else {
        controls.autoRotate = false;
      }

      // Lighting mood
      const depth = nightDepthRef.current;
      if (depth === 'dusk') {
        scene.background = new THREE.Color('#1A1635');
        hemiLight.intensity = 0.85;
      } else if (depth === 'dawn') {
        scene.background = new THREE.Color('#1E293B');
        hemiLight.intensity = 0.95;
      } else {
        scene.background = new THREE.Color('#090814');
        hemiLight.intensity = 0.5;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        window.setTimeout(() => {
          if (!disposed) animId = requestAnimationFrame(tick);
        }, 45);
      } else {
        animId = requestAnimationFrame(tick);
      }
    };
    animId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      asphaltTex.dispose();
      facadeTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [streetlights]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            3D Urban Corridor Digital Twin
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Interactive WebGL model of mapped streetlights, transit hubs, and active corridor traffic.
          </p>
        </div>
      </div>

      {/* Full-bleed WebGL Stage with solid-backed inspect card & single bottom dock (no backdrop-filter) */}
      <div className="relative w-full h-[580px] rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#090814]">
        <div ref={containerRef} className="w-full h-full" />

        {/* Selected Object Inspector (solid surface, no backdrop-filter) */}
        <div className="absolute top-4 left-4 max-w-xs rounded-xl border border-violet-500/30 bg-[#110E24] p-3.5 shadow-xl text-white">
          <div className="text-[11px] font-mono uppercase tracking-wider text-teal-400">
            {inspected.category}
          </div>
          <div className="text-sm font-bold mt-0.5">{inspected.title}</div>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{inspected.detail}</p>
        </div>

        {/* Single Collapsible Bottom Control Dock (solid background, no backdrop-filter) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-violet-500/30 bg-[#110E24] px-4 py-3 shadow-2xl text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Layers className="h-4 w-4 text-teal-400" />
              3D Corridor Controls
            </div>
            <button
              type="button"
              onClick={() => setDockExpanded((v) => !v)}
              className="text-xs text-teal-400 hover:underline font-medium"
            >
              {dockExpanded ? 'Minimize' : 'Expand'}
            </button>
          </div>

          {dockExpanded && (
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-slate-400" />
                {(
                  [
                    ['overview', 'Overview'],
                    ['corridor', 'Corridor'],
                    ['hub', 'Transit Hub'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreset(id)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      preset === id ? 'bg-teal-500 text-slate-950' : 'bg-[#1B1836] text-slate-200 hover:bg-[#252148]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <SunMoon className="h-3.5 w-3.5 text-slate-400" />
                {(
                  [
                    ['dusk', 'Dusk'],
                    ['midnight', 'Late Night'],
                    ['dawn', 'Dawn'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setNightDepth(id)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition ${
                      nightDepth === id ? 'bg-violet-600 text-white' : 'bg-[#1B1836] text-slate-200 hover:bg-[#252148]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAutoOrbit((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium ${
                  autoOrbit ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-[#1B1836] text-slate-300'
                }`}
              >
                <Orbit className="h-3.5 w-3.5" />
                {autoOrbit ? 'Auto-Orbit On' : 'Auto-Orbit Off'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
