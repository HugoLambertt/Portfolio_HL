import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

// Textures procédurales de la pièce, dessinées une fois sur des canvas.

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d')! };
};

// Générateur pseudo-aléatoire déterministe : la pièce est identique à chaque visite.
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const finish = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
};

// Plateau de bureau : veinage sombre, quelques nœuds.
export const woodTexture = () => {
  const { c, ctx } = canvas(1024, 512);
  const r = rng(7);
  ctx.fillStyle = '#3b2a1f';
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) {
    const y = r() * 512;
    const light = r() > 0.5;
    ctx.strokeStyle = light ? `rgba(120, 88, 60, ${0.08 + r() * 0.12})` : `rgba(20, 12, 8, ${0.12 + r() * 0.2})`;
    ctx.lineWidth = 0.6 + r() * 2.2;
    ctx.beginPath();
    const amp = 2 + r() * 6;
    const freq = 0.004 + r() * 0.01;
    const phase = r() * 10;
    for (let x = 0; x <= 1024; x += 16) ctx.lineTo(x, y + Math.sin(x * freq + phase) * amp);
    ctx.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const x = 150 + r() * 700;
    const y = 80 + r() * 350;
    for (let ring = 1; ring < 9; ring++) {
      ctx.strokeStyle = `rgba(25, 15, 9, ${0.25 - ring * 0.02})`;
      ctx.beginPath();
      ctx.ellipse(x, y, ring * 9, ring * 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return finish(c);
};

// Mur peint au rouleau : bruit doux.
export const plasterTexture = () => {
  const { c, ctx } = canvas(512);
  const r = rng(11);
  ctx.fillStyle = '#4a4d44';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,240,${(v - 0.5) * 0.06})` : `rgba(0,0,0,${(0.5 - v) * 0.1})`;
    const s = 1 + r() * 3;
    ctx.fillRect(r() * 512, r() * 512, s, s);
  }
  return finish(c, [4, 2]);
};

// Sol en grands carreaux sombres.
export const tileTexture = () => {
  const { c, ctx } = canvas(512);
  const r = rng(23);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const v = 18 + Math.floor(r() * 8);
      ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 6})`;
      ctx.fillRect(x * 256, y * 256, 256, 256);
    }
  }
  ctx.strokeStyle = '#07090b';
  ctx.lineWidth = 5;
  for (let k = 0; k <= 512; k += 256) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, 512);
    ctx.moveTo(0, k);
    ctx.lineTo(512, k);
    ctx.stroke();
  }
  return finish(c, [5, 5]);
};

// Aluminium brossé : fines stries horizontales.
export const brushedTexture = (base = 150) => {
  const { c, ctx } = canvas(512, 256);
  const r = rng(base);
  ctx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 8})`;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1400; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.18})` : `rgba(0,0,0,${(0.5 - v) * 0.18})`;
    ctx.fillRect(r() * 512 - 100, r() * 256, 60 + r() * 260, 1);
  }
  return finish(c);
};

// Capot du mini-PC : métal sombre, grille d'aération et logo.
export const lidTexture = () => {
  const { c, ctx } = canvas(1024, 768);
  const r = rng(5);
  const g = ctx.createLinearGradient(0, 0, 1024, 768);
  g.addColorStop(0, '#30363b');
  g.addColorStop(0.55, '#4b5258');
  g.addColorStop(1, '#2a2f33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
    ctx.fillRect(r() * 1024 - 100, r() * 768, 80 + r() * 300, 1);
  }
  // Ouïes d'aération.
  for (let k = 0; k < 17; k++) {
    const y = 110 + k * 30;
    ctx.fillStyle = '#0b0d0f';
    ctx.fillRect(560, y, 360, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(560, y + 14, 360, 2);
  }
  ctx.font = '600 54px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(125, 214, 255, 0.85)';
  ctx.fillText('HL', 120, 400);
  ctx.font = '500 26px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(125, 214, 255, 0.55)';
  ctx.fillText('LAMBERT // SEC', 120, 445);
  return finish(c);
};

// Dessus du dissipateur de la puce : métal brossé gravé.
export const chipTexture = () => {
  const { c, ctx } = canvas(512);
  const r = rng(3);
  ctx.fillStyle = '#b8bec4';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.5})` : `rgba(40,45,50,${(0.5 - v) * 0.4})`;
    ctx.fillRect(r() * 512 - 60, r() * 512, 30 + r() * 200, 1.5);
  }
  ctx.font = '600 120px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(30, 36, 42, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('HL', 256, 230);
  ctx.font = '500 34px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('SEC-26 · X1', 256, 310);
  return finish(c);
};

// Ciel nocturne derrière la fenêtre, avec quelques immeubles éclairés.
export const nightTexture = () => {
  const { c, ctx } = canvas(512, 640);
  const r = rng(17);
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, '#02050b');
  g.addColorStop(0.7, '#0a1a2c');
  g.addColorStop(1, '#13283a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(200, 225, 255, ${0.2 + r() * 0.7})`;
    const s = r() < 0.9 ? 1 : 2;
    ctx.fillRect(r() * 512, r() * 420, s, s);
  }
  let x = 0;
  while (x < 512) {
    const w = 40 + r() * 70;
    const h = 60 + r() * 180;
    ctx.fillStyle = '#04080d';
    ctx.fillRect(x, 640 - h, w, h);
    for (let wy = 640 - h + 10; wy < 630; wy += 14) {
      for (let wx = x + 6; wx < x + w - 6; wx += 11) {
        if (r() < 0.18) {
          ctx.fillStyle = r() < 0.7 ? 'rgba(255, 196, 120, 0.7)' : 'rgba(125, 214, 255, 0.6)';
          ctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
    x += w + 4;
  }
  return finish(c);
};

// Halo radial (flaques de lumière, lueurs).
export const radialGlow = (inner: string, outer: string) => {
  const { c, ctx } = canvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
};
