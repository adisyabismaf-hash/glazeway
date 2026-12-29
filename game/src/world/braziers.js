// Fires in iron baskets on the snow, and the flickering light they throw on the people round them.
import { AdditiveBlending, Color, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PointLight, ShaderMaterial } from 'three';
import { randomFrom } from '../core/random-from-a-seed.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { snowHeight } from './snowbanks.js';

/** Where the fires stand, in feet along and across the sheet. The first two are in the judge's picture. */
export const FIRES = [[-23.4, -10.35], [4.9, 10.45], [-46, 10.6], [-71, -10.5], [-98, 10.4], [-121, -10.6]];
const BASKET = { bottom: 0.85, top: 1.75, narrow: 0.46, wide: 0.74 };
const FIRELIGHT = new Color('#ff8a3a');
const REAL_LIGHTS = 2;
const GLOW = 26;

function ironBasket() {
  const iron = startSewing();
  const black = '#1f1c1d';
  const hoop = (height, radius) => {
    const path = Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * radius, height, Math.sin((i / 16) * Math.PI * 2) * radius]);
    iron.tube({ path, wide: 0.035, side: [0, 1, 0], sides: 5, rings: 24, paint: black, roundEnds: false });
  };
  hoop(BASKET.bottom, BASKET.narrow);
  hoop((BASKET.bottom + BASKET.top) / 2, (BASKET.narrow + BASKET.wide) / 2);
  hoop(BASKET.top, BASKET.wide);
  for (let i = 0; i < 10; i++) {
    const [c, s] = [Math.cos((i / 10) * Math.PI * 2), Math.sin((i / 10) * Math.PI * 2)];
    iron.tube({ path: [[c * BASKET.narrow, BASKET.bottom, s * BASKET.narrow], [c * BASKET.wide, BASKET.top + 0.12, s * BASKET.wide]], wide: 0.028, paint: black, sides: 5, rings: 2 });
  }
  for (let i = 0; i < 3; i++) {
    const [c, s] = [Math.cos((i / 3) * Math.PI * 2 + 0.4), Math.sin((i / 3) * Math.PI * 2 + 0.4)];
    iron.tube({ path: [[c * 0.4, BASKET.bottom + 0.05, s * 0.4], [c * 0.66, -0.1, s * 0.66]], wide: 0.04, paint: black, sides: 5, rings: 2 });
  }
  return iron.finish();
}

function burningLogs() {
  const random = randomFrom(9);
  const logs = startSewing();
  const heat = ['#ffd27a', '#ff9a3c', '#e8541a', '#7a1f0c', '#2b1512'];
  for (let i = 0; i < 26; i++) {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * 0.56;
    logs.ball({ at: [Math.cos(angle) * away, 1.25 + random.between(-0.1, 0.32), Math.sin(angle) * away], size: [random.between(0.09, 0.17), 0.09, random.between(0.08, 0.15)], sides: 6, rings: 4, paint: random.oneOf(heat) });
  }
  return logs.finish();
}

/** Flames are upright cones, bright at the root and gone at the tip, that sway in the shader. */
function flames() {
  const random = randomFrom(5);
  const fire = startSewing();
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const away = i % 3 === 0 ? 0.08 : random.between(0.2, 0.4);
    const [x, z] = [Math.cos(angle) * away, Math.sin(angle) * away];
    fire.tube({ path: [[x, 1.3, z], [x * 0.8, 1.75, z * 0.8], [x * 0.3, random.between(2.2, 2.9), z * 0.3]], wide: [0.2, 0.17, 0.02], paint: (t) => (t < 0.35 ? '#ffe08a' : t < 0.7 ? '#ff9b35' : '#d6420f'), sides: 7, rings: 6 });
  }
  return fire.finish();
}

const swayingFire = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true, uniforms: { clock: { value: 0 } },
  vertexShader: /* glsl */`
    uniform float clock;
    varying vec3 heat;
    void main() {
      vec4 place = instanceMatrix * vec4(position, 1.0);
      float high = clamp((position.y - 1.3) / 1.4, 0.0, 1.0);
      float beat = clock * 7.0 + place.x * 3.1 + position.x * 9.0;
      place.xz += high * high * 0.24 * vec2(sin(beat), cos(beat * 0.83 + position.z * 7.0));
      place.y += high * 0.22 * sin(beat * 1.31);
      heat = color * (1.5 - 1.05 * high);
      gl_Position = projectionMatrix * viewMatrix * place;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 heat;
    void main() { gl_FragColor = vec4(heat * 0.42, 1.0); }`,
});

export function lightTheBraziers({ scene, lamps }) {
  const places = FIRES.map(([x, z]) => [x, snowHeight(x, z), z]);
  const everywhere = (shape, material, shadows) => {
    const copies = new InstancedMesh(shape, material, places.length);
    places.forEach((at, i) => copies.setMatrixAt(i, new Matrix4().makeTranslation(...at)));
    copies.castShadow = shadows;
    copies.receiveShadow = shadows;
    scene.add(copies);
    return copies;
  };
  const fire = swayingFire();
  everywhere(ironBasket(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), true);
  everywhere(burningLogs(), new MeshBasicMaterial({ vertexColors: true, color: new Color(1.9, 1.5, 1.3) }), false);
  everywhere(flames(), fire, false);

  const fireLamps = places.map(([x, y, z]) => ({ at: [x, y + 1.9, z], size: 0.72, colour: FIRELIGHT, brightness: 13, throwsItsOwnLight: true }));
  lamps.push(...fireLamps);
  const lights = Array.from({ length: REAL_LIGHTS }, () => new PointLight(FIRELIGHT, GLOW, 19, 2));
  scene.add(...lights);

  let clock = 0;
  return {
    update(game, seconds, focus) {
      clock += seconds;
      fire.uniforms.clock.value = clock;
      const flicker = (i) => 1 + 0.13 * Math.sin(clock * 11 + i * 4) + 0.09 * Math.sin(clock * 23.7 + i * 9);
      fireLamps.forEach((lamp, i) => { lamp.brightness = 13 * flicker(i); });
      const nearest = [...places].sort((a, b) => Math.abs(a[0] - focus.x) - Math.abs(b[0] - focus.x));
      lights.forEach((light, i) => {
        light.position.set(nearest[i][0], nearest[i][1] + 2.5, nearest[i][2]);
        light.intensity = GLOW * flicker(i);
      });
    },
  };
}
