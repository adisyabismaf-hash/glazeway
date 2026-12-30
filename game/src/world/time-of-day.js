// The light at each rink: a cold sky, a low sun with long shadows, and two lamps over the house.
import {
  AdditiveBlending, BackSide, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PMREMGenerator, Scene, ShaderMaterial,
  SphereGeometry, SpotLight, Vector3,
} from 'three';

/** sunFrom points at the sun: x along the sheet, height, z across it. */
const LATE_AFTERNOON = {
  sunFrom: [-0.62, 0.56, -0.52],
  sun: { colour: '#ffbe7d', strength: 4.0 },
  sky: { above: '#7fa9ee', below: '#b9a9a4', strength: 1.12 },
  air: { zenith: '#2f5cab', middle: '#8fb4e4', horizon: '#ffc48c', snow: '#c3d0e2' },
  houseLamps: { colour: '#ffe0b0', strength: 250, height: 15.5 },
  mist: { colour: '#a9bad4', from: 72, to: 190 },
};

/** The sun is all but gone: blue snow, a red sky low in the west, and the lamps and fires do the work. */
const EVENING = {
  sunFrom: [-0.72, 0.40, -0.50],
  sun: { colour: '#ff9a68', strength: 2.5 },
  sky: { above: '#5f7fe0', below: '#7a6a96', strength: 1.05 },
  air: { zenith: '#16296b', middle: '#4a62b4', horizon: '#ff8a55', snow: '#8696c6' },
  houseLamps: { colour: '#ffd79a', strength: 430, height: 15.5 },
  mist: { colour: '#5f6ca6', from: 72, to: 190 },
};

/** Afternoon and evening take turns from rink to rink; Riverbend is played in the evening. */
const LIGHTS = [LATE_AFTERNOON, EVENING];

const SHADOW_PIXELS = 2048;
const SHADOW_FEET = { along: 58, across: 46 };
const SUN_DISTANCE = 70;

/** The sky as polished things see it: stone, ice and lanterns take their reflections from this. */
function skyToReflect(renderer, light, towardsSun) {
  const { air, sun, houseLamps } = light;
  const sky = new Scene();
  sky.add(new Mesh(new SphereGeometry(50, 32, 24), new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new Color(air.zenith) }, middle: { value: new Color(air.middle) }, horizon: { value: new Color(air.horizon) },
      snow: { value: new Color(air.snow) }, sunColour: { value: new Color(sun.colour) }, towardsSun: { value: towardsSun },
    },
    vertexShader: /* glsl */`
      varying vec3 way;
      void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 zenith, middle, horizon, snow, sunColour, towardsSun;
      varying vec3 way;
      void main() {
        vec3 look = normalize(way);
        float height = look.y;
        float nearSun = 0.5 + 0.5 * dot(normalize(look.xz + 1e-4), normalize(towardsSun.xz));
        vec3 low = mix(middle, horizon, 0.25 + 0.75 * nearSun);
        vec3 light = mix(mix(low, middle, smoothstep(0.0, 0.35, height)), zenith, smoothstep(0.25, 0.95, height));
        light = mix(light, snow * 0.8, smoothstep(0.02, -0.08, height));
        float glare = max(dot(look, towardsSun), 0.0);
        light += sunColour * (0.7 * pow(glare, 14.0) + 9.0 * pow(glare, 420.0));
        gl_FragColor = vec4(light, 1.0);
      }`,
  })));
  const lampLight = new Color(houseLamps.colour).multiplyScalar(26);
  for (const [x, y, z] of [[-14, 34, -11], [12, 36, 10], [20, 30, -16], [-22, 28, 14]]) {
    const lamp = new Mesh(new SphereGeometry(1.7, 12, 8), new ShaderMaterial({
      blending: AdditiveBlending, uniforms: { light: { value: lampLight } },
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 light; void main() { gl_FragColor = vec4(light, 1.0); }',
    }));
    lamp.position.set(x, y, z);
    sky.add(lamp);
  }
  const generator = new PMREMGenerator(renderer);
  const reflected = generator.fromScene(sky, 0.01).texture;
  generator.dispose();
  return reflected;
}

function lowSun() {
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_FEET.along / 2, right: SHADOW_FEET.along / 2, bottom: -SHADOW_FEET.across / 2, top: SHADOW_FEET.across / 2, near: 10, far: 130,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.2;
  return sun;
}

export function lightTheRink({ scene, lamps, renderer }) {
  const towardsSun = new Vector3();
  const skies = new Map();
  const sun = lowSun();
  const sky = new HemisphereLight();
  scene.background = new Color();
  scene.fog = new Fog('#000000');
  scene.environmentIntensity = 0.5;
  scene.add(sky, sun, sun.target);

  const overTheHouse = [[-6.5, -5.2], [4.6, 5.4]].map(([x, z]) => {
    const { height } = LATE_AFTERNOON.houseLamps;
    const lamp = new SpotLight('#ffffff', 1, 0, 0.60, 0.85, 2);
    lamp.position.set(x, height, z);
    lamp.target.position.set(x * 0.25, 0, z * 0.25);
    scene.add(lamp, lamp.target);
    const mirrored = { at: [x, height, z], size: 1.0, colour: new Color(), brightness: 4.6, throwsItsOwnLight: true };
    lamps.push(mirrored);
    return { lamp, mirrored };
  });

  let shining = null;
  function turnTo(light) {
    shining = light;
    towardsSun.set(...light.sunFrom).normalize();
    if (!skies.has(light)) skies.set(light, skyToReflect(renderer, light, towardsSun.clone()));
    scene.environment = skies.get(light);
    scene.background.set(light.mist.colour);
    scene.fog.color.set(light.mist.colour);
    Object.assign(scene.fog, { near: light.mist.from, far: light.mist.to });
    sky.color.set(light.sky.above);
    sky.groundColor.set(light.sky.below);
    sky.intensity = light.sky.strength;
    sun.color.set(light.sun.colour);
    sun.intensity = light.sun.strength;
    for (const { lamp, mirrored } of overTheHouse) {
      lamp.color.set(light.houseLamps.colour);
      lamp.intensity = light.houseLamps.strength;
      mirrored.colour.set(light.houseLamps.colour);
    }
  }
  turnTo(LATE_AFTERNOON);

  return {
    /** The shadow picture is too small for the whole sheet, so it follows what the camera looks at. */
    update({ match }, seconds, focus) {
      const light = LIGHTS[match.rinkIndex % LIGHTS.length];
      if (light !== shining) turnTo(light);
      const step = SHADOW_FEET.along / SHADOW_PIXELS;
      const x = Math.round(focus.x / step) * step;
      sun.target.position.set(x, 0, 0);
      sun.position.copy(towardsSun).multiplyScalar(SUN_DISTANCE).add(sun.target.position);
    },
  };
}
