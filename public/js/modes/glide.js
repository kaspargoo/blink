// Glide: follow a 3D target along a path, or let it jump between points.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { selectRow, rangeRow } from '../ui.js';

export const TRAJECTORIES = [
  ['circle', 'Circle'],
  ['eight', 'Eight'],
  ['horizontal', 'Horizontal'],
  ['vertical', 'Vertical'],
  ['diagonal', 'Diagonal'],
  ['rectangle', 'Rectangle'],
  ['random', 'Random'],
  ['jump', 'Jump'],
];

const THEMES = {
  default: { label: 'Classic', background: '#000000', material: () => new THREE.MeshNormalMaterial() },
  ocean:   { label: 'Ocean',   background: '#0a1929', material: () => new THREE.MeshPhongMaterial({ color: 0x4ecdc4, emissive: 0x2a7c74, shininess: 100, specular: 0x88fff8 }) },
  sunset:  { label: 'Sunset',  background: '#1a0f1a', material: () => new THREE.MeshPhongMaterial({ color: 0xffa94d, emissive: 0xff6b35, shininess: 80,  specular: 0xffdd88 }) },
  forest:  { label: 'Forest',  background: '#0d1f1a', material: () => new THREE.MeshPhongMaterial({ color: 0x95e1d3, emissive: 0x3da68a, shininess: 90,  specular: 0xccfff0 }) },
  space:   { label: 'Space',   background: '#0b0e1f', material: () => new THREE.MeshPhongMaterial({ color: 0xc7ceea, emissive: 0x7b83eb, shininess: 120, specular: 0xeef0ff }) },
};

// Phase advances in radians per second, so speed is the same on 60 Hz and 144 Hz screens.
const BASE_RATE = 0.6;            // rad/s at 1.0x
const RANDOM_INTERVAL = 2;        // seconds (at 1.0x) between new random targets
const RANDOM_RESPONSIVENESS = 3;  // higher = reaches the random target faster
const JUMP_INTERVAL = 1.5;        // seconds (at 1.0x) between jumps
const FRUSTUM = 8;

const ease = (t) => t * t * (3 - 2 * t);

// options override saved settings without changing them (used by the guided routine)
export function mount({ stage, controls, settings, save, options = {} }) {
  const cfg = { ...settings.glide, ...options };

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  camera.position.z = 5;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  stage.append(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const light = new THREE.DirectionalLight(0xffffff, 0.8);
  light.position.set(5, 5, 5);
  scene.add(light);

  const geometry = new THREE.TorusGeometry(0.5, 0.2, 16, 100);
  const torus = new THREE.Mesh(geometry, new THREE.MeshNormalMaterial());
  scene.add(torus);

  function resize() {
    const aspect = stage.clientWidth / stage.clientHeight;
    camera.left = FRUSTUM * aspect / -2;
    camera.right = FRUSTUM * aspect / 2;
    camera.top = FRUSTUM / 2;
    camera.bottom = FRUSTUM / -2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight);
  }
  resize();
  window.addEventListener('resize', resize);

  function applyTheme(name) {
    const theme = THEMES[name] || THEMES.default;
    scene.background = new THREE.Color(theme.background);
    torus.material.dispose();
    torus.material = theme.material();
  }
  applyTheme(cfg.theme);

  const bounds = () => {
    const aspect = stage.clientWidth / stage.clientHeight;
    // 85% of the view keeps the torus fully visible
    return { w: FRUSTUM * aspect * 0.85, h: FRUSTUM * 0.85 };
  };

  let phase = 0;
  let timer = 0;
  let target = { x: 0, y: 0 };
  const multiplier = () => cfg.speed / 10;

  function randomPoint(minDistanceFraction = 0) {
    const b = bounds();
    for (let i = 0; i < 20; i++) {
      const p = { x: (Math.random() - 0.5) * b.w, y: (Math.random() - 0.5) * b.h };
      if (Math.hypot(p.x - torus.position.x, p.y - torus.position.y) >= minDistanceFraction * b.w) return p;
    }
    return { x: -torus.position.x, y: -torus.position.y };
  }

  // Constant speed around the rectangle: time on each edge is proportional to its length
  function rectanglePoint(progress, w, h) {
    let d = progress * 2 * (w + h);
    if (d < w) return { x: -w / 2 + d, y: h / 2 };
    d -= w;
    if (d < h) return { x: w / 2, y: h / 2 - d };
    d -= h;
    if (d < w) return { x: w / 2 - d, y: -h / 2 };
    d -= w;
    return { x: -w / 2, y: -h / 2 + d };
  }

  // Points on the continuous paths; null for random and jump, which move by their own rules
  function pathPoint(trajectory, b) {
    switch (trajectory) {
      case 'circle':     return { x: Math.cos(phase) * b.w / 2, y: Math.sin(phase) * b.h / 2 };
      case 'eight':      return { x: Math.sin(phase) * b.w / 2, y: Math.sin(phase * 2) * b.h / 3 };
      case 'horizontal': return { x: Math.sin(phase) * b.w / 2, y: 0 };
      case 'vertical':   return { x: 0, y: Math.sin(phase) * b.h / 2 };
      case 'diagonal':   return { x: Math.sin(phase) * b.w / 2, y: Math.sin(phase) * b.h / 2 };
      case 'rectangle':  return rectanglePoint((phase / (Math.PI * 2)) % 1, b.w, b.h);
      default:           return null;
    }
  }

  // When the path changes (or the mode starts), glide from where the target is onto the new path
  // instead of jumping: blend from the old position to the moving path point over BLEND_SECONDS.
  const BLEND_SECONDS = 1.2;
  let blend = null; // { from: {x, y}, t }

  function resetMotion() {
    phase = 0;
    timer = 0;
    blend = { from: { x: torus.position.x, y: torus.position.y }, t: 0 };
    if (cfg.trajectory === 'random') target = randomPoint();
  }
  resetMotion();

  function update(dt) {
    const b = bounds();
    const p = torus.position;
    const m = multiplier();
    phase += BASE_RATE * m * dt;

    const point = pathPoint(cfg.trajectory, b);
    if (point) {
      if (blend && blend.t < BLEND_SECONDS) {
        blend.t += dt;
        const k = ease(Math.min(blend.t / BLEND_SECONDS, 1));
        p.set(blend.from.x + (point.x - blend.from.x) * k, blend.from.y + (point.y - blend.from.y) * k, 0);
      } else {
        p.set(point.x, point.y, 0);
      }
    } else if (cfg.trajectory === 'random') {
      timer += dt * m;
      if (timer >= RANDOM_INTERVAL) { timer = 0; target = randomPoint(); }
      const k = 1 - Math.exp(-RANDOM_RESPONSIVENESS * dt * m); // frame-rate independent easing
      p.set(p.x + (target.x - p.x) * k, p.y + (target.y - p.y) * k, 0);
    } else if (cfg.trajectory === 'jump') {
      timer += dt * m;
      if (timer >= JUMP_INTERVAL) {
        timer = 0;
        const next = randomPoint(0.3); // jump far enough that the eyes really move
        p.set(next.x, next.y, 0);
      }
    }
    torus.rotation.x += 0.6 * dt;
    torus.rotation.y += 1.2 * dt;
  }

  let paused = false;
  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1); // clamp: no jump after a background tab
    last = now;
    if (!paused) update(dt);
    renderer.render(scene, camera);
  });

  if (controls) {
    controls.append(
      selectRow('Trajectory', TRAJECTORIES, cfg.trajectory, (v) => {
        cfg.trajectory = settings.glide.trajectory = v;
        resetMotion();
        save();
      }),
      selectRow('Theme', Object.entries(THEMES).map(([k, t]) => [k, t.label]), cfg.theme, (v) => {
        cfg.theme = settings.glide.theme = v;
        applyTheme(v);
        save();
      }),
      rangeRow('Speed', { min: 1, max: 50, value: cfg.speed, format: (v) => (v / 10).toFixed(1) + 'x' }, (v) => {
        cfg.speed = settings.glide.speed = v;
        save();
      }),
    );
  }

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      geometry.dispose();
      torus.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers cap live WebGL contexts; free ours when switching modes
      renderer.domElement.remove();
    },
  };
}
