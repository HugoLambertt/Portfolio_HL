import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { scrollState } from './scroll';
import { COLORS } from './layout';
import { smooth } from './intro';

// Le hacker vu de dos : casquette, casque audio, masque, sweat. Assis dans son fauteuil, il tape au clavier.
// Les bras sont résolus par IK à deux segments, chaque doigt frappe ses touches à son propre rythme,
// la main droite part de temps en temps sur la souris.

const UP = new Vector3(0, 1, 0);
const UPPER_ARM = 0.29;
const FOREARM = 0.27;

export const SEAT = new Vector3(0, 0.47, 0.55);
const HIP = new Vector3(0, 0.53, 0.5);
const LEAN_WORK = -0.24;
const LEAN_RELAX = -0.1;
const SHOULDER_LOCAL = [new Vector3(-0.19, 0.49, 0.05), new Vector3(0.19, 0.49, 0.05)];
const HEAD_LOCAL = new Vector3(0, 0.67, -0.035);
const WRISTS = [new Vector3(-0.12, 0.79, 0.02), new Vector3(0.11, 0.79, 0.02)];
const MOUSE_WRIST = new Vector3(0.34, 0.78, 0.07);
const POLES = [new Vector3(-1, -0.8, 0.6).normalize(), new Vector3(1, -0.8, 0.6).normalize()];
const FINGERS = [
  { x: -0.027, len: 0.04 },
  { x: -0.009, len: 0.05 },
  { x: 0.009, len: 0.054 },
  { x: 0.027, len: 0.048 },
];

const rotX = (v: Vector3, a: number, out: Vector3) =>
  out.set(v.x, v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a));

const solveElbow = (a: Vector3, target: Vector3, pole: Vector3, out: Vector3, wrist: Vector3) => {
  const dir = target.clone().sub(a);
  const d = Math.min(dir.length(), (UPPER_ARM + FOREARM) * 0.999);
  dir.normalize();
  const along = (UPPER_ARM ** 2 - FOREARM ** 2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along ** 2));
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  out.copy(a).addScaledVector(dir, along).addScaledVector(bend, h);
  wrist.copy(a).addScaledVector(dir, d);
};

const placeLimb = (mesh: Mesh, a: Vector3, b: Vector3) => {
  const dir = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, dir.length(), 1);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
};

/* ---------- Géométries ---------- */

// Torse du sweat : profil de révolution aplati, dos voûté.
const hoodieGeometry = () => {
  const profile = [
    [0.158, 0], [0.175, 0.03], [0.175, 0.08], [0.166, 0.17], [0.172, 0.27],
    [0.188, 0.37], [0.194, 0.44], [0.182, 0.5], [0.15, 0.55], [0.1, 0.585], [0.065, 0.6],
  ].map(([r, y]) => new Vector2(r, y));
  const g = new LatheGeometry(profile, 48);
  g.scale(1.18, 1, 0.78);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.6;
    p.setZ(i, p.getZ(i) + 0.08 * y * y);
  }
  g.computeVertexNormals();
  return g;
};

// Mèche blonde : cône aplati, pointe vers le bas, qui se recourbe vers l'extérieur.
const lockGeometry = (h: number, w: number) => {
  const g = new ConeGeometry(w, h, 8, 5);
  g.rotateX(Math.PI);
  g.translate(0, -h / 2, 0);
  g.scale(1, 1, 0.4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = -p.getY(i) / h;
    p.setZ(i, p.getZ(i) + 0.4 * h * k * k);
  }
  g.computeVertexNormals();
  return g;
};

// Fauteuil de bureau : assise, dossier haut, vérin, piètement étoile à roulettes.
const Chair = ({ mat, metal }: { mat: MeshStandardMaterial; metal: MeshStandardMaterial }) => {
  const seat = useMemo(() => new RoundedBoxGeometry(0.5, 0.08, 0.48, 4, 0.03), []);
  const back = useMemo(() => {
    const g = new RoundedBoxGeometry(0.48, 0.62, 0.075, 4, 0.035);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getX(i) / 0.24) ** 2 * 0.05);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group position={[SEAT.x, 0, SEAT.z]}>
      <mesh geometry={seat} material={mat} position={[0, SEAT.y, 0]} />
      <mesh geometry={back} material={mat} position={[0, 0.93, 0.27]} rotation={[0.12, 0, 0]} />
      <mesh material={metal} position={[0, 0.66, 0.27]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.06, 0.2, 0.025]} />
      </mesh>
      <mesh material={metal} position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.34, 16]} />
      </mesh>
      {Array.from({ length: 5 }, (_, k) => {
        const a = (k / 5) * Math.PI * 2 + 0.3;
        return (
          <group key={k} rotation={[0, a, 0]}>
            <mesh material={metal} position={[0, 0.075, 0.15]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.04, 0.025, 0.3]} />
            </mesh>
            <mesh material={mat} position={[0, 0.028, 0.29]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.026, 0.026, 0.03, 14]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

type ArmRig = { shoulder: Mesh | null; upper: Mesh | null; elbow: Mesh | null; fore: Mesh | null; cuff: Mesh | null; hand: Group | null; fingers: (Group | null)[] };
const emptyArm = (): ArmRig => ({ shoulder: null, upper: null, elbow: null, fore: null, cuff: null, hand: null, fingers: [] });

export default function Hacker() {
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const arms = useRef<ArmRig[]>([emptyArm(), emptyArm()]);
  const legs = useRef<(Mesh | null)[]>([]);
  const state = useRef({ lean: LEAN_WORK, mouse: 0, yaw: 0, pitch: -0.18 });

  const mats = useMemo(
    () => ({
      hoodie: new MeshStandardMaterial({ color: '#232a31', roughness: 0.92 }),
      rib: new MeshStandardMaterial({ color: '#171c21', roughness: 0.95 }),
      pants: new MeshStandardMaterial({ color: '#2b3036', roughness: 0.9 }),
      mask: new MeshStandardMaterial({ color: '#d3cfc8', roughness: 0.38, metalness: 0.05 }),
      skin: new MeshStandardMaterial({ color: '#cdbba8', roughness: 0.6 }),
      slit: new MeshStandardMaterial({ color: '#07090b', roughness: 0.3 }),
      cap: new MeshStandardMaterial({ color: '#2a3138', roughness: 0.8 }),
      phones: new MeshStandardMaterial({ color: '#101316', roughness: 0.35, metalness: 0.3 }),
      cushion: new MeshStandardMaterial({ color: '#0a0b0d', roughness: 0.85 }),
      led: new MeshStandardMaterial({ color: '#0b1a22', emissive: new Color(COLORS.accent), emissiveIntensity: 2.2 }),
      hair: [
        new MeshStandardMaterial({ color: '#d4ad57', roughness: 0.5 }),
        new MeshStandardMaterial({ color: '#e6cd8a', roughness: 0.5 }),
        new MeshStandardMaterial({ color: '#b88f45', roughness: 0.55 }),
      ],
      shoe: new MeshStandardMaterial({ color: '#16181b', roughness: 0.55 }),
      sole: new MeshStandardMaterial({ color: '#d9dcdf', roughness: 0.6 }),
      chair: new MeshStandardMaterial({ color: '#15181c', roughness: 0.75 }),
      chairMetal: new MeshStandardMaterial({ color: '#2a2e33', roughness: 0.35, metalness: 0.8 }),
    }),
    [],
  );

  const geo = useMemo(
    () => ({
      hoodie: hoodieGeometry(),
      joint: new SphereGeometry(1, 18, 14),
      head: new SphereGeometry(1, 40, 28),
      upper: new CylinderGeometry(0.052, 0.06, 1, 16),
      fore: new CylinderGeometry(0.044, 0.052, 1, 16),
      cuff: new CylinderGeometry(0.041, 0.044, 1, 14),
      thigh: new CylinderGeometry(0.07, 0.082, 1, 16),
      shin: new CylinderGeometry(0.056, 0.064, 1, 16),
      palm: new RoundedBoxGeometry(0.072, 0.024, 0.075, 3, 0.01),
      finger: (() => {
        const g = new CapsuleGeometry(0.0085, 1, 4, 8);
        g.rotateX(Math.PI / 2);
        g.translate(0, 0, 0.5);
        return g;
      })(),
      capDome: new SphereGeometry(0.104, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
      brim: new CylinderGeometry(0.088, 0.088, 0.007, 32, 1, false, Math.PI / 2, Math.PI),
      band: new TorusGeometry(0.122, 0.009, 8, 40, Math.PI),
      cup: new CylinderGeometry(0.043, 0.043, 0.032, 28),
      cupPad: new TorusGeometry(0.032, 0.011, 10, 28),
      ledRing: new TorusGeometry(0.03, 0.0025, 6, 28),
      hoodRoll: new TorusGeometry(0.098, 0.03, 12, 32),
      shoe: (() => {
        const g = new CapsuleGeometry(0.046, 0.13, 6, 14);
        g.rotateX(Math.PI / 2);
        return g;
      })(),
      string: new CylinderGeometry(0.0045, 0.0045, 1, 6),
    }),
    [],
  );

  // Quelques mèches blondes qui dépassent sous la casquette, à l'arrière.
  const locks = useMemo(
    () =>
      Array.from({ length: 9 }, (_, k) => ({
        a: -1.2 + (k / 8) * 2.4,
        geometry: lockGeometry(0.03 + Math.abs(Math.sin(k * 1.3)) * 0.012, 0.02),
        mat: k % 3,
      })),
    [],
  );

  // Jambes assises : statiques, placées une fois.
  const legPose = useMemo(
    () =>
      [-1, 1].map((side) => ({
        hip: new Vector3(side * 0.1, 0.5, 0.52),
        knee: new Vector3(side * 0.13, 0.5, 0.1),
        ankle: new Vector3(side * 0.14, 0.09, 0.14),
      })),
    [],
  );

  useEffect(() => {
    legPose.forEach(({ hip, knee, ankle }, i) => {
      const thigh = legs.current[i * 2];
      const shin = legs.current[i * 2 + 1];
      if (thigh) placeLimb(thigh, hip, knee);
      if (shin) placeLimb(shin, knee, ankle);
    });
  }, [legPose]);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mats)
        .flat()
        .forEach((m) => m.dispose());
    },
    [geo, mats],
  );

  const tmp = useMemo(
    () => ({ elbow: new Vector3(), wrist: new Vector3(), target: new Vector3(), shoulder: new Vector3(), dir: new Vector3(), look: new Vector3(), cuff: new Vector3(), obj: new Group() }),
    [],
  );

  useFrame((frame, dt) => {
    const t = frame.clock.elapsedTime;
    const s = state.current;
    const heroP = scrollState.chapterSticky[0];
    const granted = scrollState.activeChapter === 0 && heroP > 0.6;
    const urgency = scrollState.activeChapter === 0 && heroP > 0.1 && heroP < 0.6 ? 1.5 : 1;
    const damp = (cur: number, target: number, speed: number) => cur + (target - cur) * (1 - Math.exp(-Math.min(dt, 0.1) * speed));
    const breath = Math.sin(t * 1.6);

    // Cycle de 11 s : clavier, puis la main droite part sur la souris pendant ~2 s.
    const cycle = t % 11;
    s.mouse = damp(s.mouse, smooth(7.2, 7.7, cycle) * (1 - smooth(9.4, 9.9, cycle)), 7);
    s.lean = damp(s.lean, granted ? LEAN_RELAX : LEAN_WORK, 2.2);
    const typing = granted ? 0.35 : 1;

    const tr = torso.current;
    if (tr) {
      tr.rotation.x = s.lean + breath * 0.008;
      tr.scale.set(1 + breath * 0.006, 1, 1 + breath * 0.01);
    }

    // Tête : regarde l'écran, petits mouvements, un coup d'œil vers la souris.
    const hd = head.current;
    if (hd) {
      s.yaw = damp(s.yaw, Math.sin(t * 0.45) * 0.08 - s.mouse * 0.25, 3);
      s.pitch = damp(s.pitch, (granted ? 0.02 : 0.1) + Math.sin(t * 0.7) * 0.03 + s.mouse * 0.12, 3);
      hd.rotation.set(s.pitch - s.lean * 0.6, s.yaw, Math.sin(t * 0.33) * 0.04, 'YXZ');
    }

    [0, 1].forEach((i) => {
      const side = i === 0 ? -1 : 1;
      const rig = arms.current[i];
      rotX(SHOULDER_LOCAL[i], s.lean, tmp.shoulder).add(HIP);
      tmp.shoulder.y += breath * 0.004;

      tmp.target.copy(WRISTS[i]);
      tmp.target.x += typing * 0.018 * Math.sin(t * (1.1 + i * 0.4) + side);
      tmp.target.z += typing * 0.01 * Math.sin(t * 0.8 + i);
      tmp.target.y += typing * 0.005 * Math.pow(Math.max(0, Math.sin(t * 6 * urgency + i * 2)), 3);
      if (i === 1) tmp.target.lerp(MOUSE_WRIST, s.mouse);
      solveElbow(tmp.shoulder, tmp.target, POLES[i], tmp.elbow, tmp.wrist);

      if (!rig.upper || !rig.elbow || !rig.fore || !rig.hand || !rig.shoulder || !rig.cuff) return;
      rig.shoulder.position.copy(tmp.shoulder);
      placeLimb(rig.upper, tmp.shoulder, tmp.elbow);
      rig.elbow.position.copy(tmp.elbow);
      tmp.dir.subVectors(tmp.wrist, tmp.elbow).normalize();
      tmp.cuff.copy(tmp.wrist).addScaledVector(tmp.dir, -0.04);
      placeLimb(rig.fore, tmp.elbow, tmp.cuff);
      placeLimb(rig.cuff, tmp.cuff, tmp.wrist);

      // Main à plat au-dessus des touches, dans l'axe de l'avant-bras.
      const hand = rig.hand;
      hand.position.copy(tmp.wrist);
      tmp.look.copy(tmp.wrist).add(tmp.dir.setY(0).normalize());
      hand.lookAt(tmp.look);
      hand.rotateZ(side * 0.12);

      const onMouse = i === 1 ? s.mouse : 0;
      rig.fingers.forEach((f, k) => {
        if (!f) return;
        const rate = (5.2 + k * 1.3 + i * 0.7) * urgency;
        const tap = Math.pow(Math.max(0, Math.sin(t * rate + k * 1.9 + i * 3.1)), 10) * 0.45 * typing * (1 - onMouse);
        f.rotation.x = 0.3 + tap + onMouse * 0.25;
      });
    });
  });

  const arm = (i: number) => {
    const rig = arms.current[i];
    const side = i === 0 ? -1 : 1;
    return (
      <group key={i}>
        <mesh ref={(m) => (rig.shoulder = m)} geometry={geo.joint} material={mats.hoodie} scale={0.068} />
        <mesh ref={(m) => (rig.upper = m)} geometry={geo.upper} material={mats.hoodie} />
        <mesh ref={(m) => (rig.elbow = m)} geometry={geo.joint} material={mats.hoodie} scale={0.054} />
        <mesh ref={(m) => (rig.fore = m)} geometry={geo.fore} material={mats.hoodie} />
        <mesh ref={(m) => (rig.cuff = m)} geometry={geo.cuff} material={mats.rib} />
        <group ref={(g) => (rig.hand = g)}>
          <mesh geometry={geo.palm} material={mats.skin} position={[0, 0, 0.035]} />
          {FINGERS.map((f, k) => (
            <group key={k} ref={(g) => (rig.fingers[k] = g)} position={[f.x, -0.002, 0.068]}>
              <mesh geometry={geo.finger} material={mats.skin} scale={[1, 1, f.len]} />
            </group>
          ))}
          <group position={[side * -0.04, -0.004, 0.03]} rotation={[0.45, side * 0.7, 0]}>
            <mesh geometry={geo.finger} material={mats.skin} scale={[1.1, 1.1, 0.042]} />
          </group>
        </group>
      </group>
    );
  };

  return (
    <group>
      <Chair mat={mats.chair} metal={mats.chairMetal} />

      {/* Jambes */}
      {legPose.map(({ ankle }, i) => (
        <group key={i}>
          <mesh ref={(m) => (legs.current[i * 2] = m)} geometry={geo.thigh} material={mats.pants} />
          <mesh ref={(m) => (legs.current[i * 2 + 1] = m)} geometry={geo.shin} material={mats.pants} />
          <mesh geometry={geo.shoe} material={mats.shoe} position={[ankle.x, 0.05, ankle.z - 0.06]} />
          <mesh material={mats.sole} position={[ankle.x, 0.012, ankle.z - 0.06]}>
            <boxGeometry args={[0.09, 0.016, 0.24]} />
          </mesh>
        </group>
      ))}

      {/* Torse, capuche baissée, cordons */}
      <group ref={torso} position={HIP}>
        <mesh geometry={geo.hoodie} material={mats.hoodie} />
        <mesh geometry={geo.hoodRoll} material={mats.hoodie} position={[0, 0.55, 0.03]} rotation={[Math.PI / 2 - 0.3, 0, 0]} scale={[1.12, 1, 1]} />
        <mesh geometry={geo.joint} material={mats.hoodie} position={[0, 0.5, 0.135]} scale={[0.12, 0.07, 0.055]} />
        <mesh geometry={geo.joint} material={mats.rib} position={[0, 0.02, 0.02]} scale={[0.205, 0.035, 0.15]} />
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={geo.string} material={mats.rib} position={[s * 0.035, 0.47, -0.135]} scale={[1, 0.13, 1]} />
        ))}
        <mesh geometry={geo.joint} material={mats.mask} position={[0, 0.61, -0.015]} scale={[0.045, 0.06, 0.045]} />

        {/* Tête : masque, casquette, casque audio, mèches */}
        <group ref={head} position={HEAD_LOCAL} scale={1.14}>
          <mesh geometry={geo.head} material={mats.mask} scale={[0.088, 0.106, 0.098]} />
          {[-1, 1].map((s) => (
            <mesh key={s} material={mats.slit} position={[s * 0.034, 0.004, -0.091]} rotation={[0, s * 0.35, s * -0.14]}>
              <boxGeometry args={[0.032, 0.007, 0.012]} />
            </mesh>
          ))}
          {locks.map(({ a, geometry, mat }, k) => (
            <mesh
              key={k}
              geometry={geometry}
              material={mats.hair[mat]}
              position={[Math.sin(a) * 0.084, 0.028, Math.cos(a) * 0.09]}
              rotation={[0.45, a, 0]}
            />
          ))}
          <mesh geometry={geo.capDome} material={mats.cap} position={[0, 0.014, 0.004]} scale={[0.95, 0.98, 1.02]} />
          <mesh geometry={geo.brim} material={mats.cap} position={[0, 0.036, -0.062]} rotation={[-0.12, 0, 0]} />
          <mesh geometry={geo.joint} material={mats.cap} position={[0, 0.118, 0.004]} scale={0.011} />
          <mesh geometry={geo.band} material={mats.phones} position={[0, -0.006, 0.012]} scale={[0.93, 1.02, 1]} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.1, -0.012, 0.012]}>
              <mesh geometry={geo.cup} material={mats.phones} rotation={[0, 0, Math.PI / 2]} />
              <mesh geometry={geo.cupPad} material={mats.cushion} position={[-s * 0.018, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
              <mesh geometry={geo.ledRing} material={mats.led} position={[s * 0.0165, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
            </group>
          ))}
        </group>
      </group>

      {arm(0)}
      {arm(1)}
    </group>
  );
}
