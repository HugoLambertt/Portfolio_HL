import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RectAreaLight,
  SpotLight,
} from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { scrollState } from './scroll';
import { ROOM } from './layout';
import { Screen, ScreenPhase, drawMain } from './screens';
import { DESK_TOP, introState } from './intro';
import { nightTexture, plasterTexture, radialGlow, tileTexture, woodTexture } from './textures';
import Hacker from './Hacker';
import MiniPC from './MiniPC';

RectAreaLightUniformsLib.init();

// La chambre du hacker, de nuit : bureau, grand écran, lampe, étagère, fenêtre sur la ville.
// L'écran raconte l'intrusion (refusé → scan → autorisé) ; la caméra plonge ensuite dans le mini-PC.

const phaseFor = (): { phase: ScreenPhase; scan: number } => {
  const chapter = scrollState.activeChapter;
  const p = scrollState.chapterSticky[0];
  if (chapter >= 7) return { phase: 'contact', scan: 1 };
  if (chapter >= 1) return { phase: 'dive', scan: 1 };
  if (p < 0.1) return { phase: 'locked', scan: 0 };
  if (p < 0.6) return { phase: 'scanning', scan: (p - 0.1) / 0.5 };
  return { phase: 'granted', scan: 1 };
};

const PHASE_LIGHT: Record<ScreenPhase, string> = {
  locked: '#ff8a8a',
  scanning: '#8fd9ff',
  granted: '#86f5bd',
  dive: '#8fd9ff',
  contact: '#8fd9ff',
};

const WALL_Z = -0.95;
const LEFT_X = -1.75;
const RIGHT_X = 2.6;
const CEIL = 2.7;
const DESK = { x: 0, z: -0.3, w: 1.9, d: 0.85, t: 0.04 };
const LAMP = { x: 0.78, z: -0.52 };

const rnd = (k: number) => Math.abs(Math.sin(k * 127.1 + 311.7) * 43758.5453) % 1;

// Livres alignés sur trois étagères, contre le mur de gauche.
const Bookshelf = ({ wood }: { wood: MeshStandardMaterial }) => {
  const books = useRef<InstancedMesh>(null);
  const list = useMemo(() => {
    const out: { y: number; z: number; h: number; w: number; tilt: number; c: string }[] = [];
    const palette = ['#3c4a3e', '#566053', '#6b6656', '#2f3a44', '#7a6f5a', '#4b4f57', '#8b8170', '#3a3530'];
    [1.02, 1.42, 1.82].forEach((y, s) => {
      let z = -0.86;
      let k = s * 40;
      while (z < -0.02) {
        const w = 0.025 + rnd(k) * 0.03;
        const h = 0.2 + rnd(k + 7) * 0.12;
        const gap = rnd(k + 3) < 0.1 ? 0.06 : 0.002;
        out.push({ y, z: z + w / 2, h, w, tilt: rnd(k + 5) < 0.08 ? 0.25 : 0, c: palette[Math.floor(rnd(k + 9) * palette.length)] });
        z += w + gap;
        k++;
      }
    });
    return out;
  }, []);

  useEffect(() => {
    const o = new Object3D();
    const color = new Color();
    list.forEach((b, i) => {
      o.position.set(LEFT_X + 0.14, b.y + 0.012 + b.h / 2, b.z);
      o.rotation.set(b.tilt, 0, 0);
      o.scale.set(0.18, b.h, b.w);
      o.updateMatrix();
      books.current?.setMatrixAt(i, o.matrix);
      books.current?.setColorAt(i, color.set(b.c));
    });
    if (books.current) {
      books.current.instanceMatrix.needsUpdate = true;
      if (books.current.instanceColor) books.current.instanceColor.needsUpdate = true;
    }
  }, [list]);

  return (
    <group>
      {[1.02, 1.42, 1.82].map((y) => (
        <mesh key={y} material={wood} position={[LEFT_X + 0.14, y, -0.45]}>
          <boxGeometry args={[0.26, 0.024, 0.95]} />
        </mesh>
      ))}
      <instancedMesh ref={books} args={[undefined, undefined, list.length]}>
        <boxGeometry />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
};

// Voile lumineux plaqué devant la caméra pendant le passage pièce ↔ réseau.
const PortalFlash = () => {
  const camera = useThree((s) => s.camera);
  const mesh = useRef<Mesh>(null);
  const mat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: radialGlow('rgba(215,245,255,1)', 'rgba(20,60,80,1)'),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        opacity: 0,
      }),
    [],
  );
  useEffect(
    () => () => {
      mat.map?.dispose();
      mat.dispose();
    },
    [mat],
  );
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const { flash } = introState();
    m.visible = flash > 0.002;
    if (!m.visible) return;
    mat.opacity = Math.min(1, flash * 1.15);
    m.position.copy(camera.position);
    m.quaternion.copy(camera.quaternion);
    m.translateZ(-0.05);
  });
  return (
    <mesh ref={mesh} material={mat} renderOrder={999} scale={[0.4, 0.4, 1]}>
      <planeGeometry />
    </mesh>
  );
};

export default function Room({ shadows = true }: { shadows?: boolean }) {
  const group = useRef<Group>(null);
  const screenLight = useRef<RectAreaLight>(null);
  const lamp = useRef<SpotLight>(null);
  const lastDraw = useRef('');
  const { screen } = ROOM;

  const main = useMemo(() => new Screen(), []);
  const mats = useMemo(
    () => ({
      screen: new MeshBasicMaterial({ map: main.texture, toneMapped: false }),
      bezel: new MeshStandardMaterial({ color: '#0e1114', roughness: 0.45, metalness: 0.5 }),
      plastic: new MeshStandardMaterial({ color: '#1a1e22', roughness: 0.5, metalness: 0.3 }),
      desk: new MeshStandardMaterial({ map: woodTexture(), roughness: 0.55, metalness: 0.05 }),
      deskDark: new MeshStandardMaterial({ color: '#1b1511', roughness: 0.7 }),
      wall: new MeshStandardMaterial({ map: plasterTexture(), color: '#8a9088', roughness: 0.95 }),
      floor: new MeshStandardMaterial({ map: tileTexture(), roughness: 0.4, metalness: 0.2 }),
      ceil: new MeshStandardMaterial({ color: '#0b0d0f', roughness: 1 }),
      shelf: new MeshStandardMaterial({ color: '#2a221c', roughness: 0.7 }),
      night: new MeshBasicMaterial({ map: nightTexture() }),
      frame: new MeshStandardMaterial({ color: '#15181b', roughness: 0.6 }),
      keyBase: new MeshStandardMaterial({ color: '#121518', roughness: 0.5, metalness: 0.4 }),
      key: new MeshStandardMaterial({ color: '#1f252b', roughness: 0.55 }),
      keyGlow: new MeshBasicMaterial({ color: '#2b8fb8', transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false }),
      lampMetal: new MeshStandardMaterial({ color: '#23292e', roughness: 0.35, metalness: 0.8, side: 2 }),
      bulb: new MeshBasicMaterial({ color: '#ffe1b0', toneMapped: false }),
      mug: new MeshStandardMaterial({ color: '#33414a', roughness: 0.35, metalness: 0.2 }),
      coffee: new MeshStandardMaterial({ color: '#1a0f08', roughness: 0.15 }),
      glow: new MeshBasicMaterial({ map: radialGlow('rgba(125,214,255,0.5)', 'rgba(125,214,255,0)'), transparent: true, depthWrite: false, blending: AdditiveBlending }),
      warm: new MeshBasicMaterial({ map: radialGlow('rgba(255,190,120,0.35)', 'rgba(255,190,120,0)'), transparent: true, depthWrite: false, blending: AdditiveBlending }),
    }),
    [main],
  );

  // Les touches du clavier, en instances (la dernière rangée laisse la place à la barre d'espace).
  const keys = useRef<InstancedMesh>(null);
  const keyGeo = useMemo(() => new RoundedBoxGeometry(0.023, 0.011, 0.023, 2, 0.003), []);
  const keyLayout = useMemo(() => {
    const list: { x: number; z: number; w: number }[] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 16; c++) {
        if (r === 4 && c > 4 && c < 11) continue;
        list.push({ x: -0.2 + c * 0.0265 + (r % 2) * 0.006, z: -0.075 + r * 0.0265, w: 1 });
      }
    }
    list.push({ x: -0.01, z: -0.075 + 4 * 0.0265, w: 6.4 });
    return list;
  }, []);
  useEffect(() => {
    const o = new Object3D();
    keyLayout.forEach((k, n) => {
      o.position.set(k.x, DESK_TOP + 0.024, k.z);
      o.scale.set(k.w, 1, 1);
      o.updateMatrix();
      keys.current?.setMatrixAt(n, o.matrix);
    });
    if (keys.current) keys.current.instanceMatrix.needsUpdate = true;
  }, [keyLayout]);

  useEffect(() => {
    screenLight.current?.lookAt(0, screen.y, 2);
    if (lamp.current) {
      lamp.current.target.position.set(0.45, DESK_TOP, -0.15);
      lamp.current.target.updateMatrixWorld();
    }
    // Tout le décor projette et reçoit des ombres (sauf les surfaces auto-éclairées).
    group.current?.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const basic = (m.material as MeshBasicMaterial).type === 'MeshBasicMaterial';
      m.castShadow = shadows && !basic;
      m.receiveShadow = shadows && !basic;
    });
    return () => {
      main.dispose();
      Object.values(mats).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      keyGeo.dispose();
    };
  }, [mats, main, screen.y, shadows, keyGeo]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    g.visible = introState().roomVisible;
    if (!g.visible) return;
    const t = state.clock.elapsedTime;
    const { phase, scan } = phaseFor();

    const key = `${phase}:${Math.round(scan * 100)}:${Math.floor(t * 2)}`;
    if (key !== lastDraw.current) {
      lastDraw.current = key;
      drawMain(main, phase, scan, t);
    }

    const tint = new Color(PHASE_LIGHT[phase]);
    const light = screenLight.current;
    if (light) {
      light.color.lerp(tint, 0.06);
      light.intensity = 7 + Math.sin(t * 9) * 0.2;
    }
    mats.glow.color.lerp(tint, 0.06);
    mats.keyGlow.opacity = 0.35 + Math.sin(t * 1.4) * 0.08;
  });

  const deskBottom = DESK_TOP - DESK.t;

  return (
    <>
      <group ref={group}>
        <ambientLight intensity={0.32} color="#8aa3b5" />
        <hemisphereLight args={['#4d6a80', '#120d0a', 0.35]} />
        <rectAreaLight ref={screenLight} position={[0, screen.y, screen.z + 0.03]} width={screen.w} height={screen.h} intensity={7} />
        <spotLight
          ref={lamp}
          position={[LAMP.x - 0.12, 1.24, LAMP.z + 0.2]}
          angle={0.85}
          penumbra={0.7}
          intensity={4.5}
          distance={3.2}
          decay={1.6}
          color="#ffb36e"
          castShadow={shadows}
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.01}
        />
        <pointLight position={[LAMP.x - 0.12, 1.22, LAMP.z + 0.2]} intensity={0.9} distance={1.8} decay={1.6} color="#ffb36e" />
        <pointLight position={[1.25, 1.6, WALL_Z + 0.4]} intensity={0.5} distance={2.5} color="#7fa8d6" />

        {/* Murs, sol, plafond */}
        <mesh material={mats.wall} position={[(LEFT_X + RIGHT_X) / 2, CEIL / 2, WALL_Z]}>
          <planeGeometry args={[RIGHT_X - LEFT_X, CEIL]} />
        </mesh>
        <mesh material={mats.wall} position={[LEFT_X, CEIL / 2, 1.2]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, CEIL]} />
        </mesh>
        <mesh material={mats.wall} position={[RIGHT_X, CEIL / 2, 1.2]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, CEIL]} />
        </mesh>
        <mesh material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[(LEFT_X + RIGHT_X) / 2, 0, 1.2]}>
          <planeGeometry args={[RIGHT_X - LEFT_X, 4.4]} />
        </mesh>
        <mesh material={mats.ceil} rotation={[Math.PI / 2, 0, 0]} position={[(LEFT_X + RIGHT_X) / 2, CEIL, 1.2]}>
          <planeGeometry args={[RIGHT_X - LEFT_X, 4.4]} />
        </mesh>

        {/* Fenêtre sur la ville */}
        <group position={[1.35, 1.55, WALL_Z + 0.005]}>
          <mesh material={mats.night}>
            <planeGeometry args={[0.66, 0.92]} />
          </mesh>
          {[-0.34, 0.34].map((x) => (
            <mesh key={x} material={mats.frame} position={[x, 0, 0.02]}>
              <boxGeometry args={[0.04, 1.0, 0.05]} />
            </mesh>
          ))}
          {[-0.48, 0.48].map((y) => (
            <mesh key={y} material={mats.frame} position={[0, y, 0.02]}>
              <boxGeometry args={[0.72, 0.04, 0.05]} />
            </mesh>
          ))}
          {[-0.11, 0.11].map((x) => (
            <mesh key={x} material={mats.frame} position={[x, 0, 0.015]}>
              <boxGeometry args={[0.014, 0.92, 0.02]} />
            </mesh>
          ))}
        </group>

        <Bookshelf wood={mats.shelf} />

        {/* Bureau */}
        <mesh material={mats.desk} position={[DESK.x, DESK_TOP - DESK.t / 2, DESK.z]}>
          <boxGeometry args={[DESK.w, DESK.t, DESK.d]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={mats.deskDark} position={[s * (DESK.w / 2 - 0.03), deskBottom / 2, DESK.z]}>
            <boxGeometry args={[0.04, deskBottom, DESK.d - 0.06]} />
          </mesh>
        ))}
        <mesh material={mats.deskDark} position={[0, deskBottom - 0.15, DESK.z - DESK.d / 2 + 0.05]}>
          <boxGeometry args={[DESK.w - 0.1, 0.3, 0.02]} />
        </mesh>

        {/* Écran */}
        <group position={[screen.x, 0, screen.z]}>
          <mesh material={mats.bezel} position={[0, screen.y, -0.012]}>
            <boxGeometry args={[screen.w + 0.03, screen.h + 0.03, 0.022]} />
          </mesh>
          <mesh material={mats.screen} position={[0, screen.y, 0.0005]}>
            <planeGeometry args={[screen.w, screen.h]} />
          </mesh>
          <mesh material={mats.plastic} position={[0, screen.y - 0.02, -0.05]}>
            <boxGeometry args={[screen.w * 0.55, screen.h * 0.55, 0.05]} />
          </mesh>
          <mesh material={mats.plastic} position={[0, DESK_TOP + 0.17, -0.085]} rotation={[-0.08, 0, 0]}>
            <boxGeometry args={[0.06, 0.34, 0.022]} />
          </mesh>
          <mesh material={mats.plastic} position={[0, DESK_TOP + 0.006, -0.05]}>
            <boxGeometry args={[0.3, 0.012, 0.2]} />
          </mesh>
        </group>
        {/* Reflet de l'écran sur le bureau */}
        <mesh material={mats.glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, DESK_TOP + 0.002, -0.2]} scale={[1.3, 0.8, 1]}>
          <planeGeometry />
        </mesh>

        {/* Clavier et souris */}
        <mesh material={mats.keyBase} position={[0, DESK_TOP + 0.009, -0.02]}>
          <boxGeometry args={[0.45, 0.018, 0.16]} />
        </mesh>
        <mesh material={mats.keyGlow} rotation={[-Math.PI / 2, 0, 0]} position={[0, DESK_TOP + 0.0185, -0.02]}>
          <planeGeometry args={[0.44, 0.15]} />
        </mesh>
        <instancedMesh ref={keys} args={[keyGeo, mats.key, keyLayout.length]} />
        <mesh material={mats.keyBase} position={[0.34, DESK_TOP + 0.014, 0.05]} scale={[0.032, 0.018, 0.052]}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>

        {/* Lampe de bureau, bien à droite de l'écran */}
        <group position={[LAMP.x, DESK_TOP, LAMP.z]}>
          <mesh material={mats.lampMetal} position={[0, 0.008, 0]}>
            <cylinderGeometry args={[0.075, 0.085, 0.016, 28]} />
          </mesh>
          <mesh material={mats.lampMetal} position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.52, 10]} />
          </mesh>
          <mesh material={mats.lampMetal} position={[-0.06, 0.52, 0.1]} rotation={[0.9, 0, 0.45]}>
            <cylinderGeometry args={[0.007, 0.007, 0.26, 10]} />
          </mesh>
          <group position={[-0.12, 0.53, 0.2]} rotation={[0.25, 0, 0.2]}>
            <mesh material={mats.lampMetal} position={[0, 0.02, 0]}>
              <coneGeometry args={[0.12, 0.15, 32, 1, true]} />
            </mesh>
            <mesh material={mats.bulb} position={[0, -0.03, 0]}>
              <sphereGeometry args={[0.03, 16, 12]} />
            </mesh>
          </group>
        </group>
        <mesh material={mats.warm} position={[LAMP.x - 0.12, 1.3, WALL_Z + 0.01]} scale={[1.1, 0.9, 1]}>
          <planeGeometry />
        </mesh>
        <mesh material={mats.warm} rotation={[-Math.PI / 2, 0, 0]} position={[0.55, DESK_TOP + 0.003, -0.2]} scale={[0.9, 0.7, 1]}>
          <planeGeometry />
        </mesh>

        {/* Tasse */}
        <group position={[-0.84, DESK_TOP, 0.03]}>
          <mesh material={mats.mug} position={[0, 0.048, 0]}>
            <cylinderGeometry args={[0.042, 0.038, 0.095, 28, 1, true]} />
          </mesh>
          <mesh material={mats.mug} position={[0, 0.003, 0]}>
            <cylinderGeometry args={[0.038, 0.038, 0.006, 28]} />
          </mesh>
          <mesh material={mats.coffee} position={[0, 0.075, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.04, 28]} />
          </mesh>
          <mesh material={mats.mug} position={[-0.05, 0.05, 0]}>
            <torusGeometry args={[0.025, 0.007, 10, 20]} />
          </mesh>
        </group>

        <MiniPC />
        <Hacker />
      </group>
      <PortalFlash />
    </>
  );
}
