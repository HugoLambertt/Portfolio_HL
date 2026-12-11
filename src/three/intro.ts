import { Vector3 } from 'three';
import { scrollState } from './scroll';

// Chorégraphie de l'intro, dérivée de la position de scroll entre les repères caméra :
// approche du mini-PC → le capot se soulève → plongée dans la puce → flash → réseau.
// Au contact, le chemin inverse : on ressort de la puce et la caméra recule dans la pièce.

// Le mini-PC posé sur le bureau, et le centre de sa puce (en coordonnées monde).
export const DESK_TOP = 0.74;
export const PC = { pos: new Vector3(-0.6, DESK_TOP, -0.2), w: 0.3, d: 0.22, h: 0.046 };
export const CHIP = new Vector3(PC.pos.x, DESK_TOP + 0.02, PC.pos.z - 0.015);

export const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

const idx = { h3: -1, d0: -1, d1: -1, cg: -1 };
let cached: unknown = null;

const refresh = () => {
  cached = scrollState.anchors;
  const find = (name: string) => scrollState.anchors.findIndex((a) => a.name === name);
  idx.h3 = find('hero-3');
  idx.d0 = find('dive-0');
  idx.d1 = find('dive-1');
  idx.cg = find('contact-gate');
};

export type IntroState = {
  lid: number; // 0 = capot fermé, 1 = capot retiré
  flash: number; // 0..1, voile lumineux du passage dans la puce
  chipGlow: number; // la puce s'illumine à l'approche
  roomVisible: boolean;
};

const state: IntroState = { lid: 0, flash: 0, chipGlow: 0, roomVisible: true };

export const introState = (): IntroState => {
  if (scrollState.anchors !== cached) refresh();
  const a = scrollState.anchorPos;
  if (idx.d1 < 0) {
    state.lid = 0;
    state.flash = 0;
    state.chipGlow = 0;
    state.roomVisible = true;
    return state;
  }
  const back = idx.cg >= 0;
  const close = back ? 1 - smooth(idx.cg + 0.3, idx.cg + 0.95, a) : 1;
  state.lid = smooth(idx.h3 - 0.1, idx.d0 + 0.6, a) * close;

  const inFlash = smooth(idx.d1 - 0.3, idx.d1 - 0.02, a) * (1 - smooth(idx.d1 + 0.04, idx.d1 + 0.55, a));
  const outFlash = back ? smooth(idx.cg - 0.6, idx.cg - 0.08, a) * (1 - smooth(idx.cg - 0.02, idx.cg + 0.4, a)) : 0;
  state.flash = Math.max(inFlash, outFlash);

  const glowIn = smooth(idx.d0, idx.d1, a) * (1 - smooth(idx.d1, idx.d1 + 0.3, a));
  const glowOut = back ? smooth(idx.cg - 0.5, idx.cg, a) * (1 - smooth(idx.cg, idx.cg + 0.5, a)) : 0;
  state.chipGlow = Math.max(glowIn, glowOut);

  state.roomVisible = a < idx.d1 + 0.02 || (back && a > idx.cg - 0.05);
  return state;
};
