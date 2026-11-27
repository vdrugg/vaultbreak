import * as THREE from 'three';

export interface PbrMaterialBundle {
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  tile: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  carpet: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
  van: THREE.MeshStandardMaterial;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeNoiseTex(
  size: number,
  baseRgb: [number, number, number],
  variance: number,
  pattern: 'asphalt' | 'concrete' | 'brick' | 'tile' | 'steel' | 'crate' | 'carpet',
  repeat = 1
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  const [bc, bctx] = makeCanvas(size);

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = pattern === 'asphalt' ? 'rgb(165,165,165)' : pattern === 'tile' ? 'rgb(85,85,85)' : 'rgb(185,185,185)';
  rctx.fillRect(0, 0, size, size);

  bctx.fillStyle = 'rgb(128,128,128)';
  bctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random grain
  let s = 1337;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const specks = Math.floor(size * size * 0.08);
  for (let i = 0; i < specks; i++) {
    const x = Math.floor(rnd() * size);
    const y = Math.floor(rnd() * size);
    const d = Math.floor((rnd() - 0.5) * variance);
    const r = Math.max(0, Math.min(255, baseRgb[0] + d));
    const g = Math.max(0, Math.min(255, baseRgb[1] + d));
    const b = Math.max(0, Math.min(255, baseRgb[2] + d));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);

    const bv = Math.max(0, Math.min(255, 128 + d * 2));
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  if (pattern === 'asphalt') {
    // Wet puddle glossy patches
    for (let i = 0; i < 6; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      const pr = size * (0.08 + rnd() * 0.14);
      const grad = rctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      grad.addColorStop(0, 'rgba(30,30,30,0.95)');
      grad.addColorStop(1, 'rgba(165,165,165,0)');
      rctx.fillStyle = grad;
      rctx.beginPath();
      rctx.arc(px, py, pr, 0, Math.PI * 2);
      rctx.fill();

      ctx.fillStyle = 'rgba(10, 14, 18, 0.25)';
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'concrete' || pattern === 'tile') {
    const step = size / (pattern === 'tile' ? 8 : 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = Math.max(1, size / 256);
    bctx.strokeStyle = 'rgb(60,60,60)';
    bctx.lineWidth = Math.max(1, size / 256);
    for (let g = 0; g <= size; g += step) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(g, 0);
      bctx.lineTo(g, size);
      bctx.moveTo(0, g);
      bctx.lineTo(size, g);
      bctx.stroke();
    }
  } else if (pattern === 'brick') {
    const rows = 8;
    const h = size / rows;
    ctx.strokeStyle = 'rgba(15,18,22,0.45)';
    ctx.lineWidth = Math.max(2, size / 180);
    bctx.strokeStyle = 'rgb(45,45,45)';
    bctx.lineWidth = Math.max(2, size / 180);
    for (let r = 0; r < rows; r++) {
      const y = r * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(size, y);
      bctx.stroke();
      const offset = (r % 2) * (size / 8);
      for (let x = offset; x < size; x += size / 4) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
        ctx.stroke();
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x, y + h);
        bctx.stroke();
      }
    }
  } else if (pattern === 'steel') {
    // Diamond plate ribs
    const step = size / 12;
    bctx.fillStyle = 'rgb(210,210,210)';
    rctx.fillStyle = 'rgb(95,95,95)';
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        bctx.fillRect(x + step * 0.25, y + step * 0.4, step * 0.5, step * 0.16);
        rctx.fillRect(x + step * 0.25, y + step * 0.4, step * 0.5, step * 0.16);
      }
    }
  } else if (pattern === 'crate') {
    ctx.strokeStyle = 'rgba(18,14,10,0.55)';
    ctx.lineWidth = Math.max(4, size / 64);
    ctx.strokeRect(4, 4, size - 8, size - 8);
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(size - 6, size - 6);
    ctx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: setup(c, true),
    roughnessMap: setup(rc, false),
    bumpMap: setup(bc, false),
  };
}

export class TextureLibrary {
  private currentDetail: 'low' | 'medium' | 'high' = 'high';
  private bundle: PbrMaterialBundle | null = null;

  public getBundle(detail: 'low' | 'medium' | 'high', reflections: boolean): PbrMaterialBundle {
    if (this.bundle && this.currentDetail === detail) {
      this.bundle.asphalt.roughness = reflections ? 0.52 : 0.85;
      this.bundle.tile.roughness = reflections ? 0.32 : 0.72;
      return this.bundle;
    }

    this.dispose();
    this.currentDetail = detail;
    const size = detail === 'low' ? 128 : detail === 'medium' ? 256 : 512;

    const asphaltT = makeNoiseTex(size, [32, 37, 43], 24, 'asphalt', 12);
    const concreteT = makeNoiseTex(size, [72, 78, 84], 22, 'concrete', 6);
    const wallT = makeNoiseTex(size, [86, 92, 99], 26, 'brick', 2);
    const tileT = makeNoiseTex(size, [118, 124, 130], 14, 'tile', 4);
    const steelT = makeNoiseTex(size, [66, 75, 84], 18, 'steel', 3);
    const carpetT = makeNoiseTex(size, [68, 52, 48], 18, 'carpet', 4);
    const crateT = makeNoiseTex(size, [112, 86, 56], 24, 'crate', 1);

    this.bundle = {
      asphalt: new THREE.MeshStandardMaterial({
        map: asphaltT.map,
        roughnessMap: asphaltT.roughnessMap,
        bumpMap: asphaltT.bumpMap,
        bumpScale: 0.04,
        roughness: reflections ? 0.52 : 0.85,
        metalness: 0.14,
      }),
      concrete: new THREE.MeshStandardMaterial({
        map: concreteT.map,
        roughnessMap: concreteT.roughnessMap,
        bumpMap: concreteT.bumpMap,
        bumpScale: 0.03,
        roughness: 0.82,
        metalness: 0.08,
      }),
      wall: new THREE.MeshStandardMaterial({
        map: wallT.map,
        bumpMap: wallT.bumpMap,
        bumpScale: 0.06,
        roughness: 0.78,
        metalness: 0.1,
      }),
      tile: new THREE.MeshStandardMaterial({
        map: tileT.map,
        roughnessMap: tileT.roughnessMap,
        bumpMap: tileT.bumpMap,
        bumpScale: 0.02,
        roughness: reflections ? 0.32 : 0.72,
        metalness: 0.18,
      }),
      steel: new THREE.MeshStandardMaterial({
        map: steelT.map,
        roughnessMap: steelT.roughnessMap,
        bumpMap: steelT.bumpMap,
        bumpScale: 0.05,
        roughness: 0.42,
        metalness: 0.76,
      }),
      carpet: new THREE.MeshStandardMaterial({
        map: carpetT.map,
        bumpMap: carpetT.bumpMap,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.02,
      }),
      crate: new THREE.MeshStandardMaterial({
        map: crateT.map,
        bumpMap: crateT.bumpMap,
        bumpScale: 0.04,
        roughness: 0.75,
        metalness: 0.12,
      }),
      van: new THREE.MeshStandardMaterial({
        color: '#2c343d',
        roughness: 0.36,
        metalness: 0.72,
      }),
    };

    return this.bundle;
  }

  public dispose(): void {
    if (!this.bundle) return;
    for (const mat of Object.values(this.bundle)) {
      mat.map?.dispose();
      mat.roughnessMap?.dispose();
      mat.bumpMap?.dispose();
      mat.dispose();
    }
    this.bundle = null;
  }
}
