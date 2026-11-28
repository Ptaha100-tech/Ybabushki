/** Инструменты для картинок в браузере (используются в админ-панели). Работают только на веб-версии. */
import { Image } from 'react-native';

export const isWebEnv = typeof document !== 'undefined';

/** Загружает картинку (адрес или data-URI) в элемент Image. */
function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new (window as any).Image() as HTMLImageElement;
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Не удалось открыть картинку'));
    im.src = src;
  });
}

/** Любой источник → PNG data-URI, не больше maxSide по длинной стороне (для референсов). */
export async function toPngDataUri(src: string, maxSide = 768): Promise<string> {
  const im = await loadImg(src);
  const k = Math.min(1, maxSide / Math.max(im.width, im.height));
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * k);
  c.height = Math.round(im.height * k);
  c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

/** Ресурс приложения (require) → data-URI. */
export const assetToDataUri = (asset: any, maxSide = 768) => toPngDataUri(Image.resolveAssetSource(asset).uri, maxSide);

/** Выбор файла с устройства → data-URI. */
export function pickImageFile(): Promise<string | null> {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) return res(null);
      const r = new FileReader();
      r.onload = () => toPngDataUri(String(r.result)).then(res, () => res(null));
      r.readAsDataURL(f);
    };
    inp.click();
  });
}

/**
 * Вырезание однотонного фона (зелёного, голубого и т. п.):
 * 1) заливка от краёв цветом углов; 2) «подъедаем» светлый ободок и смешанные с фоном пиксели вдоль края (волосы, рюкзаки);
 * 3) убираем мелкие островки; 4) краям возвращаем честный цвет изнутри (без белой/цветной каймы) и чуть смягчаем.
 */
export async function removeBackground(src: string, tol = 60): Promise<string> {
  const im = await loadImg(src);
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(im, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const px = d.data;
  const W = c.width;
  const H = c.height;
  const N = W * H;
  const at = (x: number, y: number) => (y * W + x) * 4;
  const corners = [at(1, 1), at(W - 2, 1), at(1, H - 2), at(W - 2, H - 2)];
  const bg = [0, 1, 2].map((k) => corners.reduce((s, i) => s + px[i + k], 0) / 4);
  const dist = (k: number) => Math.hypot(px[k * 4] - bg[0], px[k * 4 + 1] - bg[1], px[k * 4 + 2] - bg[2]);
  const whitish = (k: number) => {
    const r = px[k * 4], g = px[k * 4 + 1], b = px[k * 4 + 2];
    const mn = Math.min(r, g, b);
    return mn > 190 && Math.max(r, g, b) - mn < 50;
  };
  const HALO = 8; // насколько глубоко съедаем белый ободок
  const BLEND = 3; // и пиксели, смешанные с цветом фона

  // 1. заливка от краёв
  const removed = new Uint8Array(N);
  const depth = new Int16Array(N); // «глубина» от удалённой области (для удалённых — шаг, на котором убраны)
  let queue: number[] = [];
  const tryFill = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = y * W + x;
    if (removed[k] || dist(k) > tol) return;
    removed[k] = 1;
    queue.push(k);
  };
  for (let x = 0; x < W; x++) {
    tryFill(x, 0);
    tryFill(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    tryFill(0, y);
    tryFill(W - 1, y);
  }
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i];
    const x = k % W;
    const y = (k - x) / W;
    tryFill(x + 1, y);
    tryFill(x - 1, y);
    tryFill(x, y + 1);
    tryFill(x, y - 1);
  }

  // 2. поэтапно съедаем светлый ободок и «смешанные с фоном» пиксели
  let layer = queue;
  for (let step = 0; step < Math.max(HALO, BLEND) && layer.length; step++) {
    const next: number[] = [];
    for (const k of layer) {
      const x = k % W;
      const y = (k - x) / W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const n of nb) {
        if (n < 0 || removed[n]) continue;
        if ((step < HALO && whitish(n)) || (step < BLEND && dist(n) <= tol * 1.9)) {
          removed[n] = 1;
          next.push(n);
        }
      }
    }
    layer = next;
  }

  // 3. мелкие островки (остатки фона, «висящие» кусочки) убираем
  const label = new Int32Array(N);
  let id = 0;
  const minSize = Math.round(N * 0.002);
  for (let s0 = 0; s0 < N; s0++) {
    if (removed[s0] || label[s0]) continue;
    id++;
    const comp: number[] = [s0];
    label[s0] = id;
    for (let i = 0; i < comp.length; i++) {
      const k = comp[i];
      const x = k % W;
      const y = (k - x) / W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const n of nb) {
        if (n >= 0 && !removed[n] && !label[n]) {
          label[n] = id;
          comp.push(n);
        }
      }
    }
    if (comp.length < minSize) for (const k of comp) removed[k] = 1;
  }

  // 4. расстояние оставшихся пикселей до края (1, 2, …) и честный цвет для краевой полосы
  depth.fill(0);
  let front: number[] = [];
  for (let k = 0; k < N; k++) {
    if (removed[k]) continue;
    const x = k % W;
    const y = (k - x) / W;
    if ((x > 0 && removed[k - 1]) || (x < W - 1 && removed[k + 1]) || (y > 0 && removed[k - W]) || (y < H - 1 && removed[k + W]) || x === 0 || y === 0 || x === W - 1 || y === H - 1) {
      depth[k] = 1;
      front.push(k);
    }
  }
  const BAND = 2;
  for (let step = 1; step < BAND + 1; step++) {
    const next: number[] = [];
    for (const k of front) {
      const x = k % W;
      const y = (k - x) / W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const n of nb) {
        if (n >= 0 && !removed[n] && !depth[n]) {
          depth[n] = step + 1;
          next.push(n);
        }
      }
    }
    front = next;
  }
  // пиксели глубже BAND — «внутренние»; краевые берут цвет ближайшего внутреннего (по цепочке соседей)
  const src2 = new Uint8ClampedArray(px); // исходные цвета
  const fixed = new Uint8Array(N);
  let wave: number[] = [];
  for (let k = 0; k < N; k++) if (!removed[k] && depth[k] === 0) {
    fixed[k] = 1;
    wave.push(k);
  }
  // (depth 0 среди неудалённых = внутренние, глубже BAND)
  while (wave.length) {
    const next: number[] = [];
    for (const k of wave) {
      const x = k % W;
      const y = (k - x) / W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const n of nb) {
        if (n >= 0 && !removed[n] && !fixed[n] && depth[n] > 0) {
          fixed[n] = 1;
          px[n * 4] = src2[k * 4];
          px[n * 4 + 1] = src2[k * 4 + 1];
          px[n * 4 + 2] = src2[k * 4 + 2];
          next.push(n);
        }
      }
    }
    wave = next;
  }
  for (let k = 0; k < N; k++) {
    if (removed[k]) px[k * 4 + 3] = 0;
    else if (depth[k] === 1) px[k * 4 + 3] = 170; // самый край чуть прозрачный — мягче
  }
  ctx.putImageData(d, 0, 0);
  return c.toDataURL('image/png');
}

/** Скачивание картинки как файла. */
export function downloadDataUri(uri: string, name: string) {
  const a = document.createElement('a');
  a.href = uri;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
