// Gabor patch on a grey disc: a grating seen through a Gaussian window that blends into the mid-grey disc
// well before its rim, like the classic patches in vision research. Static drawing only (no flicker).
// Contrast 1 is black and white at the centre. `cycles` counts stripe pairs across the whole disc;
// about half of them stay visible inside the window.
export function drawGabor(canvas, { orientation, contrast, phase = Math.random() * Math.PI * 2, cycles = 7 }) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const mean = 127.5; // mid grey, so contrast 1 spans black to white
  const radius = size / 2;
  const scale = size / (parseFloat(canvas.style.width) || size); // device px per CSS px
  const theta = (orientation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const freq = (2 * Math.PI * cycles) / size;
  const sigma = radius / 3.5; // the pattern has faded into the grey by about 85% of the radius
  const k = Math.max(0, Math.min(1, contrast));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius + 0.5;
      const dy = y - radius + 0.5;
      const r2 = dx * dx + dy * dy;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = mean * (1 + k * Math.exp(-r2 / (2 * sigma * sigma)) * Math.sin(freq * (dx * cos + dy * sin) + phase));
      // Soft rim: a two-pixel fade to transparent at the edge
      const edge = (radius - Math.sqrt(r2)) / (2 * scale);
      img.data[i + 3] = 255 * Math.max(0, Math.min(1, edge));
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function createPatch(cssSize) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.round(cssSize * dpr);
  canvas.style.width = canvas.style.height = `${cssSize}px`;
  canvas.className = 'focus-patch';
  return canvas;
}

// Brief feedback animations on a patch: 'pop' for correct, 'shake' for a miss
export function flash(el, kind) {
  el.classList.remove('pop', 'shake');
  void el.offsetWidth; // restart the animation
  el.classList.add(kind);
}
