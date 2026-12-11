import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { COLORS } from './layout';
import { PC, introState, smooth } from './intro';
import { brushedTexture, chipTexture, lidTexture } from './textures';

// Le mini-PC « HL » posé sur le bureau. Au scroll, les vis se dévissent, le capot se soulève
// puis s'efface pour révéler la carte mère ; la caméra plonge ensuite dans la puce centrale.

const { w: W, d: D, h: H } = PC;
const WALL = 0.006;
const LID_T = 0.006;

const ICS = [-1, 1].flatMap((side) => [-0.062, -0.03, 0.002, 0.034].map((z) => ({ x: side * 0.098, z })));
const TRACES = Array.from({ length: 15 }, (_, k) => -0.07 + (k * 0.14) / 14);
const SCREWS = [
  [-W / 2 + 0.012, -D / 2 + 0.012],
  [W / 2 - 0.012, -D / 2 + 0.012],
  [-W / 2 + 0.012, D / 2 - 0.012],
  [W / 2 - 0.012, D / 2 - 0.012],
];

export default function MiniPC() {
  const lid = useRef<Group>(null);
  const screws = useRef<Group>(null);
  const chipTop = useRef<Mesh>(null);
  const pins = useRef<InstancedMesh>(null);
  const pads = useRef<InstancedMesh>(null);

  const mats = useMemo(() => {
    const lidTop = new MeshStandardMaterial({ map: lidTexture(), roughness: 0.38, metalness: 0.75, transparent: true });
    const silver = new MeshStandardMaterial({ map: brushedTexture(170), color: '#d5dbe0', roughness: 0.3, metalness: 0.9, transparent: true });
    const chipMap = chipTexture();
    return {
      lidTop,
      lidSide: silver,
      body: new MeshStandardMaterial({ color: '#111518', roughness: 0.35, metalness: 0.7 }),
      rail: new MeshStandardMaterial({ map: brushedTexture(120), color: '#9aa3aa', roughness: 0.32, metalness: 0.85 }),
      pcb: new MeshStandardMaterial({ color: '#0d2b2e', roughness: 0.55, metalness: 0.15 }),
      substrate: new MeshStandardMaterial({ color: '#0c0f11', roughness: 0.4, metalness: 0.3 }),
      chip: new MeshStandardMaterial({ map: chipMap, roughness: 0.28, metalness: 0.85, emissive: new Color(COLORS.accent), emissiveMap: chipMap, emissiveIntensity: 0 }),
      ic: new MeshStandardMaterial({ color: '#191c1f', roughness: 0.45, metalness: 0.2 }),
      pin: new MeshStandardMaterial({ color: '#e6e8ea', roughness: 0.3, metalness: 0.8 }),
      gold: new MeshStandardMaterial({ color: '#d49a45', roughness: 0.3, metalness: 1, emissive: new Color('#5a3a10'), emissiveIntensity: 0.4 }),
      cap: new MeshStandardMaterial({ map: brushedTexture(200), color: '#e8edf2', roughness: 0.25, metalness: 0.9 }),
      screw: new MeshStandardMaterial({ color: '#c9cfd4', roughness: 0.25, metalness: 0.95, transparent: true }),
    };
  }, []);

  // Le dessus du capot porte la texture ; les tranches sont en aluminium brossé.
  const lidMaterials = useMemo(() => [mats.lidSide, mats.lidSide, mats.lidTop, mats.lidSide, mats.lidSide, mats.lidSide], [mats]);

  // Broches des circuits et pastilles du connecteur, en instances.
  useEffect(() => {
    const o = new Object3D();
    const m = new Matrix4();
    let n = 0;
    ICS.forEach(({ x, z }) => {
      for (let k = 0; k < 5; k++) {
        o.position.set(x - 0.012 + k * 0.006, 0.017, z + 0.012);
        o.updateMatrix();
        pins.current?.setMatrixAt(n++, o.matrix);
      }
    });
    if (pins.current) pins.current.instanceMatrix.needsUpdate = true;
    TRACES.forEach((x, k) => {
      m.makeTranslation(x, 0.0155, 0.079);
      pads.current?.setMatrixAt(k, m);
    });
    if (pads.current) pads.current.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((mat) => {
        mat.map?.dispose();
        mat.dispose();
      });
    },
    [mats],
  );

  useFrame((state) => {
    const { lid: p, chipGlow } = introState();
    const g = lid.current;
    if (g) {
      // 1) dévissage, 2) le capot monte, 3) il recule, bascule et s'efface.
      const lift = smooth(0.12, 0.45, p);
      const away = smooth(0.45, 1, p);
      g.position.set(0, H + LID_T / 2 + lift * 0.05 + away * 0.12, -away * 0.13);
      g.rotation.x = -away * 0.4;
      g.visible = p < 0.995;
      const fade = 1 - smooth(0.72, 0.98, p);
      mats.lidTop.opacity = fade;
      mats.lidSide.opacity = fade;
      mats.screw.opacity = fade;
    }
    const s = screws.current;
    if (s) {
      const unscrew = smooth(0, 0.14, p);
      s.position.y = LID_T / 2 + 0.002 + unscrew * 0.012;
      s.children.forEach((c) => (c.rotation.y = unscrew * 9));
    }
    mats.chip.emissiveIntensity = chipGlow * 1.6 + Math.sin(state.clock.elapsedTime * 3) * 0.04 * chipGlow;
  });

  return (
    <group position={PC.pos}>
      {/* Châssis : fond, parois et rails supérieurs */}
      <mesh material={mats.body} position={[0, 0.003, 0]}>
        <boxGeometry args={[W, 0.006, D]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh material={mats.body} position={[0, H / 2, s * (D / 2 - WALL / 2)]}>
            <boxGeometry args={[W, H, WALL]} />
          </mesh>
          <mesh material={mats.body} position={[s * (W / 2 - WALL / 2), H / 2, 0]}>
            <boxGeometry args={[WALL, H, D]} />
          </mesh>
          <mesh material={mats.rail} position={[0, H - 0.002, s * (D / 2 - WALL / 2)]}>
            <boxGeometry args={[W + 0.002, 0.004, WALL + 0.002]} />
          </mesh>
          <mesh material={mats.rail} position={[s * (W / 2 - WALL / 2), H - 0.002, 0]}>
            <boxGeometry args={[WALL + 0.002, 0.004, D + 0.002]} />
          </mesh>
        </group>
      ))}

      {/* Carte mère */}
      <mesh material={mats.pcb} position={[0, 0.011, 0]}>
        <boxGeometry args={[W - 2 * WALL - 0.004, 0.003, D - 2 * WALL - 0.004]} />
      </mesh>
      <mesh material={mats.substrate} position={[0, 0.0145, -0.015]}>
        <boxGeometry args={[0.086, 0.004, 0.086]} />
      </mesh>
      <mesh ref={chipTop} material={mats.chip} position={[0, 0.0185, -0.015]}>
        <boxGeometry args={[0.064, 0.004, 0.064]} />
      </mesh>
      {ICS.map(({ x, z }) => (
        <mesh key={`${x}:${z}`} material={mats.ic} position={[x, 0.0155, z]}>
          <boxGeometry args={[0.034, 0.006, 0.022]} />
        </mesh>
      ))}
      <instancedMesh ref={pins} args={[new BoxGeometry(0.0028, 0.0022, 0.003), mats.pin, ICS.length * 5]} />
      {TRACES.map((x) => (
        <mesh key={x} material={mats.gold} position={[x, 0.0128, 0.052]}>
          <boxGeometry args={[0.0014, 0.0008, 0.046]} />
        </mesh>
      ))}
      <instancedMesh ref={pads} args={[new BoxGeometry(0.0065, 0.0032, 0.011), mats.cap, TRACES.length]} />
      <mesh material={mats.cap} position={[0, 0.0145, 0.093]}>
        <boxGeometry args={[W - 0.05, 0.004, 0.012]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.cap} position={[s * 0.118, 0.019, 0.088]}>
          <cylinderGeometry args={[0.0065, 0.0065, 0.014, 20]} />
        </mesh>
      ))}

      {/* Capot amovible et ses vis */}
      <group ref={lid}>
        <mesh material={lidMaterials}>
          <boxGeometry args={[W - 0.006, LID_T, D - 0.006]} />
        </mesh>
        <mesh material={mats.lidSide} position={[0, -LID_T / 2 - 0.0015, 0]}>
          <boxGeometry args={[W + 0.004, 0.003, D + 0.004]} />
        </mesh>
        <group ref={screws}>
          {SCREWS.map(([x, z]) => (
            <mesh key={`${x}:${z}`} material={mats.screw} position={[x, 0, z]}>
              <cylinderGeometry args={[0.0042, 0.0042, 0.003, 14]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
