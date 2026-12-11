import { Vector3 } from 'three';
import { projectSide, projects, timeline } from '@/data/portfolio';
import { CHIP, PC } from './intro';

// Plan du monde 3D. La chambre du hacker est à l'origine, l'écran fait face à +z ;
// le « cyberespace » s'étend derrière le mur du fond, vers -z. On y entre en plongeant dans la puce du mini-PC.

export const COLORS = {
  bg: '#05080b',
  accent: '#7dd6ff',
  ink: '#e6ebec',
  muted: '#7f8c92',
  htb: '#9fef00',
  danger: '#ff5d5d',
  ok: '#5df2a6',
};

export const ROOM = {
  screen: { x: 0, y: 1.15, z: -0.5, w: 0.76, h: 0.43 },
};

export const TIMELINE_NODES = timeline.map(
  (_, k) => new Vector3(k % 2 === 0 ? 1.4 : -1.4, 1.5 + (k % 3) * 0.3, -11 - k * 5.5),
);

export const ARSENAL_CENTER = new Vector3(0, 2, -52);
export const HTB_CENTER = new Vector3(0, 2.2, -70);
export const CERTS_CENTER = new Vector3(0, 2, -88);
export const PROJECT_POSITIONS = projects.map(
  (_, k) => new Vector3(projectSide(k) * 1.8, 2, -104 - k * 12),
);

// Un plan caméra par repère [data-anchor] du DOM.
// `side` : +1 = l'objet doit apparaître à droite (texte à gauche), -1 = à gauche.
// `portraitDrop` : sur écran vertical, abaisse le point visé pour remonter la scène au-dessus du texte.
export type Shot = { pos: Vector3; focus: Vector3; side?: number; lateral?: number; portraitDrop?: number };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const SHOTS: Record<string, Shot> = {
  // Plan large de la pièce, puis approche par-dessus l'épaule jusqu'au mini-PC.
  'hero-0': { portraitDrop: 0.16, pos: v(1.55, 1.7, 2.55), focus: v(-0.15, 1.0, -0.35), side: 1, lateral: 0.75 },
  'hero-1': { portraitDrop: 0.16, pos: v(0.85, 1.5, 1.45), focus: v(-0.05, 1.05, -0.4), side: 1, lateral: 0.5 },
  'hero-2': { portraitDrop: 0.24, pos: v(-0.55, 1.6, 0.85), focus: v(-0.3, 0.82, -0.2), side: 1, lateral: 0.22 },
  'hero-3': { portraitDrop: 0.42, pos: v(-0.66, 1.0, 0.24), focus: v(-0.6, 0.78, -0.2), side: 1, lateral: 0.1 },
  // Le capot s'ouvre, puis la caméra descend à la verticale sur la puce.
  'dive-0': { portraitDrop: 0.2, pos: v(PC.pos.x + 0.05, 1.08, 0.3), focus: v(PC.pos.x, 0.82, -0.22) },
  'dive-1': { pos: v(CHIP.x, 0.84, CHIP.z + 0.01), focus: v(CHIP.x, 0.755, CHIP.z - 0.003) },
  'dive-2': { pos: v(0, 1.45, -3.4), focus: v(0, 1.55, -10) },
  'about-bio': { pos: v(0, 1.95, -5.2), focus: v(0.6, 1.6, -13), side: 1 },
  ...Object.fromEntries(
    TIMELINE_NODES.map((n, k) => [
      `about-${k}`,
      { pos: v(n.x * 0.45, n.y + 0.55, n.z + 3.4), focus: n.clone(), side: 1, lateral: 1.1 },
    ]),
  ),
  'arsenal-0': { pos: v(-0.6, 3.2, ARSENAL_CENTER.z + 8.5), focus: ARSENAL_CENTER.clone(), side: -1 },
  'arsenal-1': { pos: v(-0.2, 2.3, ARSENAL_CENTER.z + 6.2), focus: ARSENAL_CENTER.clone(), side: -1 },
  'htb-0': { pos: v(0.8, 2.6, HTB_CENTER.z + 8.5), focus: HTB_CENTER.clone(), side: 1, lateral: 2.4 },
  'htb-grid': { pos: v(0, 6, HTB_CENTER.z + 7), focus: v(0, 1.2, HTB_CENTER.z) },
  'certs-0': { pos: v(-0.4, 2.6, CERTS_CENTER.z + 7.5), focus: CERTS_CENTER.clone(), side: -1, lateral: 2 },
  'certs-1': { pos: v(-0.2, 2.2, CERTS_CENTER.z + 5.8), focus: CERTS_CENTER.clone(), side: -1, lateral: 1.8 },
  'projects-intro': { pos: v(0, 2.6, PROJECT_POSITIONS[0].z + 11), focus: v(0, 2, PROJECT_POSITIONS[0].z - 6) },
  ...Object.fromEntries(
    PROJECT_POSITIONS.map((p, k) => [
      `projects-${k}`,
      { pos: v(p.x * 0.25, 2.25, p.z + 4.6), focus: p.clone(), side: p.x > 0 ? 1 : -1, lateral: 1, portraitDrop: 0.2 },
    ]),
  ),
  exfil: { pos: v(0, 1.3, -5), focus: v(0, 1.2, -20) },
  // Retour : on ressort de la puce et la caméra recule dans la pièce.
  'contact-gate': { pos: v(CHIP.x, 0.84, CHIP.z + 0.01), focus: v(CHIP.x, 0.755, CHIP.z - 0.003) },
  'contact-0': { portraitDrop: 0.15, pos: v(1.2, 1.62, 1.95), focus: v(-0.1, 1.0, -0.35), side: 1, lateral: 0.6 },
};
