import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  createArtDecoBuilding,
  createFerrisWheel,
  createHelicopter,
  createHeroSportsCar,
  createLifeguardTower,
  createPalmTree,
  createPoliceCruiser,
  createSimpleTrafficCar,
  createSpeedboat,
  resetSharedModelCache,
  type FerrisWheelHandle,
  type HelicopterHandle,
  type HeroCarHandle,
  type PalmHandle,
  type PoliceCruiserHandle,
} from './models';

export interface SceneSnapshot {
  progress: number;
  velocity: number;
  mouseX: number;
  mouseY: number;
}

export interface ViceCityController {
  updateScroll: (progress: number, velocity: number) => void;
  updatePointer: (nx: number, ny: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

// Reusable scratch math objects (zero GC in render loop)
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _smoothPos = new THREE.Vector3(48, 66, 208);
const _smoothLook = new THREE.Vector3(-4, 16, -20);
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

// Grounded film-grade palette stops for sky/fog transitions
const SKY_SUNSET_ZENITH = new THREE.Color('#1b142c');
const SKY_SUNSET_MID = new THREE.Color('#8f3f5e');
const SKY_SUNSET_HORIZON = new THREE.Color('#de7844');

const SKY_DUSK_ZENITH = new THREE.Color('#090c1a');
const SKY_DUSK_MID = new THREE.Color('#362040');
const SKY_DUSK_HORIZON = new THREE.Color('#a8475a');

const SKY_STORM_ZENITH = new THREE.Color('#04060d');
const SKY_STORM_MID = new THREE.Color('#0c1324');
const SKY_STORM_HORIZON = new THREE.Color('#181d33');

const SKY_FINALE_ZENITH = new THREE.Color('#060916');
const SKY_FINALE_MID = new THREE.Color('#271c3a');
const SKY_FINALE_HORIZON = new THREE.Color('#c85a53');

const FOG_SUNSET = new THREE.Color('#2b182e');
const FOG_DUSK = new THREE.Color('#120e21');
const FOG_STORM = new THREE.Color('#070b17');
const FOG_FINALE = new THREE.Color('#0f0e1e');

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothRange(x: number, edge0: number, edge1: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function initViceCityScene(
  container: HTMLElement,
  onReady: (progress: number) => void,
  onContextLost: () => void,
): ViceCityController {
  const isSoftwareGl = detectSoftwareWebGL();
  const isMobile = window.innerWidth < 768;

  const initialW = container.clientWidth || window.innerWidth;
  const initialH = Math.max(1, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  // Cap DPR to keep fill-rate silky smooth on Retina/4K displays
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.25);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(initialW, initialH);
  renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(FOG_SUNSET.getHex(), 0.0029);
  scene.fog = fog;
  scene.background = new THREE.Color('#090810');

  const camera = new THREE.PerspectiveCamera(
    52,
    initialW / initialH,
    0.5,
    1400,
  );
  camera.position.copy(_smoothPos);
  camera.lookAt(_smoothLook);

  // GPU-only half-resolution subtle bloom & ACES output pass (~75% faster than full-res bloom)
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(initialW, initialH);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(initialW * 0.5)), Math.max(1, Math.floor(initialH * 0.5))),
      0.32,
      0.55,
      0.9,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  // Custom Miami dusk/neon equirectangular PMREM environment for believable metallic car & glass reflections
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const ectx = envCanvas.getContext('2d')!;
  const envGrad = ectx.createLinearGradient(0, 0, 0, 256);
  envGrad.addColorStop(0.0, '#0a0f21');
  envGrad.addColorStop(0.28, '#281d38');
  envGrad.addColorStop(0.46, '#9c4c58');
  envGrad.addColorStop(0.51, '#e68c55');
  envGrad.addColorStop(0.56, '#232030');
  envGrad.addColorStop(1.0, '#090c14');
  ectx.fillStyle = envGrad;
  ectx.fillRect(0, 0, 512, 256);

  // Soft city neon & tungsten reflection streaks along the horizon band
  const streaks = [
    { x: 40, y: 122, w: 68, h: 12, color: 'rgba(232, 74, 130, 0.52)' },
    { x: 165, y: 120, w: 92, h: 10, color: 'rgba(255, 194, 130, 0.65)' },
    { x: 300, y: 124, w: 74, h: 12, color: 'rgba(64, 186, 224, 0.48)' },
    { x: 420, y: 121, w: 56, h: 10, color: 'rgba(240, 152, 92, 0.55)' },
    { x: 100, y: 92, w: 120, h: 18, color: 'rgba(255, 148, 102, 0.22)' },
    { x: 340, y: 84, w: 110, h: 16, color: 'rgba(110, 155, 220, 0.20)' },
  ];
  streaks.forEach((s) => {
    const sg = ectx.createRadialGradient(
      s.x + s.w / 2,
      s.y + s.h / 2,
      1,
      s.x + s.w / 2,
      s.y + s.h / 2,
      s.w * 0.65,
    );
    sg.addColorStop(0, s.color);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ectx.fillStyle = sg;
    ectx.fillRect(s.x - 16, s.y - 16, s.w + 32, s.h + 32);
  });

  const envCanvasTex = new THREE.CanvasTexture(envCanvas);
  envCanvasTex.colorSpace = THREE.SRGBColorSpace;
  envCanvasTex.mapping = THREE.EquirectangularReflectionMapping;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envRT = pmremGenerator.fromEquirectangular(envCanvasTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;
  envCanvasTex.dispose();
  pmremGenerator.dispose();

  onReady(0.2);

  // Procedural textures
  const textures: ProceduralTextureSet = createProceduralTextures(renderer);
  const texLoader = new THREE.TextureLoader();

  const loadImagePlate = (url: string) => {
    const tex = texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  // User-attached authentic Vice City artwork plates embedded tastefully inside 3D parallax depth frames
  const plateArrivalTex = loadImagePlate('/assets/aistudio/image_18cfdf25.png');
  const plateFinaleTex = loadImagePlate('/assets/aistudio/image_12a47b04.png');
  const plateCharactersTex = loadImagePlate('/assets/aistudio/image_7afa673c.png');
  const plateBeachTex = loadImagePlate('/assets/aistudio/image_79776880.png');
  const plateNightlifeTex = loadImagePlate('/assets/aistudio/image_e2e3cfae.png');

  onReady(0.45);

  // ── 1. Custom GLSL Sunset/Storm Sky Dome ──────────────────────────────────
  const skyGeo = new THREE.SphereGeometry(950, 32, 20);
  const skyUniforms = {
    uZenith: { value: SKY_SUNSET_ZENITH.clone() },
    uMid: { value: SKY_SUNSET_MID.clone() },
    uHorizon: { value: SKY_SUNSET_HORIZON.clone() },
    uSunDir: { value: new THREE.Vector3(-0.32, 0.14, -0.94).normalize() },
    uSunGlow: { value: 1.0 },
    uStars: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform float uSunGlow;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.72, h));

        // Sunset disc & atmospheric glow
        float sunAmt = max(dot(normalize(vDir), uSunDir), 0.0);
        float sunHalo = pow(sunAmt, 14.0) * 0.55 * uSunGlow;
        float sunCore = smoothstep(0.996, 0.9992, sunAmt) * 1.45 * uSunGlow;
        col += vec3(1.0, 0.52, 0.36) * sunHalo;
        col += vec3(1.0, 0.92, 0.72) * sunCore;

        // Subtle high-altitude band clouds
        float cloudBand = smoothstep(0.03, 0.3, h) * (1.0 - smoothstep(0.32, 0.65, h));
        float wave = sin(vDir.x * 16.0 + uTime * 0.03) * cos(vDir.z * 11.0 - uTime * 0.02);
        col += mix(uMid, uHorizon, 0.5) * max(0.0, wave) * cloudBand * 0.13;

        // Stars at dusk/night
        if (uStars > 0.01 && h > 0.12) {
          vec2 starUv = floor(vDir.xz / max(h, 0.1) * 95.0);
          float star = step(0.993, hash21(starUv)) * smoothstep(0.12, 0.55, h);
          col += vec3(0.85, 0.9, 1.0) * star * uStars * 0.85;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // ── 2. Custom GLSL Reflective Ocean Bay (40x40 grid for smooth FPS) ───────
  const waterGeo = new THREE.PlaneGeometry(1600, 1600, 40, 40);
  waterGeo.rotateX(-Math.PI / 2);
  const waterUniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color('#09132b') },
    uReflect: { value: new THREE.Color('#ff5d8f') },
    uHorizon: { value: new THREE.Color('#ff9d57') },
    uSunIntensity: { value: 1.0 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.045 + uTime * 1.1) * 0.28 + cos(p.z * 0.065 + uTime * 0.85) * 0.22;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uReflect;
      uniform vec3 uHorizon;
      uniform float uSunIntensity;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition - vWorldPos);
        float ripple = sin(vWorldPos.x * 0.25 + uTime * 2.0) * cos(vWorldPos.z * 0.19 - uTime * 1.5);
        vec3 n = normalize(vec3(ripple * 0.08, 1.0, (vWave) * 0.12));
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);

        vec3 col = mix(uDeep, uReflect, clamp(fresnel * 1.15, 0.0, 1.0));
        // Sun reflection glitter column toward -Z horizon
        float sunColumn = exp(-pow((vWorldPos.x + 120.0) * 0.0085, 2.0)) * smoothstep(20.0, 420.0, -vWorldPos.z + 200.0);
        float sparkle = smoothstep(0.3, 0.9, sin(vWorldPos.z * 0.55 + uTime * 3.1 + ripple * 4.0));
        col += uHorizon * sunColumn * (0.28 + 0.5 * sparkle) * uSunIntensity;

        // Shoreline surf glow near beach X ~ 76
        float shoreDist = abs(vWorldPos.x - 78.0);
        float surf = exp(-shoreDist * shoreDist * 0.035) * (0.4 + 0.6 * smoothstep(-0.2, 0.6, sin(vWorldPos.z * 0.08 + uTime * 1.7)));
        col += vec3(0.76, 0.84, 0.90) * surf * 0.32;

        // Horizon atmospheric fade
        float fogAmt = smoothstep(220.0, 780.0, dist);
        col = mix(col, mix(uDeep, uReflect, 0.35), fogAmt * 0.65);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(waterGeo, waterMat);
  ocean.position.y = -0.35;
  scene.add(ocean);

  // ── 3. Lighting Rig (Warm Sunset Key + Twilight Fill + Cool Ocean Rim) ───
  const hemiLight = new THREE.HemisphereLight(0x9fa8cc, 0x1c1824, 0.78);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffa066, 1.85);
  keyLight.position.set(-70, 48, -140);
  if (renderer.shadowMap.enabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 420;
    keyLight.shadow.camera.left = -120;
    keyLight.shadow.camera.right = 120;
    keyLight.shadow.camera.top = 120;
    keyLight.shadow.camera.bottom = -120;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x5d8fc4, 0.95);
  rimLight.position.set(85, 36, 95);
  scene.add(rimLight);

  // ── 4. Ocean Boulevard Road, Sidewalks, Beach & Ground ────────────────────
  const roadLength = 560;
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAlbedo,
    roughnessMap: textures.roadRoughness,
    bumpMap: textures.roadBump,
    bumpScale: 0.045,
    roughness: 0.34,
    metalness: 0.35,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(22, roadLength), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.0, -165);
  road.receiveShadow = true;
  scene.add(road);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkAlbedo,
    color: 0x8c8791,
    roughness: 0.74,
    metalness: 0.05,
  });
  const westSidewalk = new THREE.Mesh(new THREE.BoxGeometry(18, 0.24, roadLength), sidewalkMat);
  westSidewalk.position.set(-20, 0.05, -165);
  westSidewalk.receiveShadow = true;
  const eastSidewalk = new THREE.Mesh(new THREE.BoxGeometry(12, 0.24, roadLength), sidewalkMat);
  eastSidewalk.position.set(17, 0.05, -165);
  eastSidewalk.receiveShadow = true;
  scene.add(westSidewalk, eastSidewalk);

  // Solid west land plinth so no buildings ever float
  const westGround = new THREE.Mesh(
    new THREE.BoxGeometry(260, 0.6, 860),
    new THREE.MeshStandardMaterial({ color: 0x141319, roughness: 0.86, metalness: 0.05 }),
  );
  westGround.position.set(-155, -0.32, -165);
  scene.add(westGround);

  // Sandy tropical beach strip along east edge
  const beachGeo = new THREE.BoxGeometry(58, 0.7, 500);
  const beachMat = new THREE.MeshStandardMaterial({
    map: textures.beachSand,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const beach = new THREE.Mesh(beachGeo, beachMat);
  beach.position.set(50, -0.28, -145);
  beach.receiveShadow = true;
  scene.add(beach);

  // Coastal Vice Beach wooden lifeguard towers
  [
    { x: 49, z: -20, rotY: 0.14 },
    { x: 53, z: -90, rotY: -0.08 },
    { x: 50, z: -165, rotY: 0.12 },
  ].forEach((cfg) => {
    const tower = createLifeguardTower();
    tower.position.set(cfg.x, 0.05, cfg.z);
    tower.rotation.y = cfg.rotY;
    scene.add(tower);
  });

  // Waterfront pier deck under Ferris Wheel
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(48, 0.9, 54),
    new THREE.MeshStandardMaterial({ color: 0x2a2730, roughness: 0.82, metalness: 0.12 }),
  );
  pier.position.set(92, -0.1, -110);
  scene.add(pier);

  // ── 5. Art Deco Strip, Distant Skyline & Streetlamps ──────────────────────
  const palms: PalmHandle[] = [];
  const signKeys = ['malibu', 'oceanView', 'hotelDixon', 'vice', 'boardwalk'];
  const coastalColors = [0xbab2ad, 0x8e9aa6, 0xc7b9a8, 0x908c99, 0x403e4a];
  const neonColors = [0xe83b7a, 0x32b8d9, 0xe69a52, 0x9e6bd4];
  const windowAtlases = [
    textures.buildingWindowsWarm,
    textures.buildingWindowsCool,
    textures.buildingWindowsNeon,
  ];

  // West Boulevard Art Deco strip (front row facing road +X)
  for (let i = 0; i < 16; i++) {
    const z = 82 - i * 31;
    const h = 22 + ((i * 19) % 38);
    const w = 18 + (i % 3) * 4;
    const d = 16 + (i % 2) * 5;
    const signTex = i < 10 ? textures.neonSigns[signKeys[i % signKeys.length]] : undefined;
    const vertical = signKeys[i % signKeys.length] === 'hotelDixon' || signKeys[i % signKeys.length] === 'boardwalk';
    const b = createArtDecoBuilding(
      d,
      h,
      w,
      coastalColors[i % coastalColors.length],
      windowAtlases[i % windowAtlases.length],
      neonColors[i % neonColors.length],
      signTex,
      vertical,
      textures.stuccoFacade,
    );
    b.rotation.y = Math.PI / 2;
    b.position.set(-34, 0, z);
    scene.add(b);
  }

  // Towering background Miami skyline (west & north horizon, no shadow casting)
  for (let i = 0; i < 34; i++) {
    const angle = i * 0.62;
    const isNorth = i % 3 === 0;
    const x = isNorth ? -140 + (i * 23) % 240 : -72 - (i % 5) * 28 - Math.sin(angle) * 18;
    const z = isNorth ? -415 - (i % 4) * 24 : 95 - i * 16;
    const h = 48 + ((i * 29) % 92);
    const w = 18 + (i % 4) * 6;
    const d = 18 + ((i * 3) % 4) * 5;
    const b = createArtDecoBuilding(
      w,
      h,
      d,
      0x262834,
      windowAtlases[(i + 1) % windowAtlases.length],
      neonColors[(i + 2) % neonColors.length],
      undefined,
      false,
      textures.stuccoFacade,
      false,
    );
    b.position.set(x, 0, z);
    scene.add(b);
  }

  // Coastal glowing streetlamps via InstancedMesh (108 draw calls -> 5 draw calls!)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1d26, metalness: 0.8, roughness: 0.36 });
  const lampBulbMats = [
    new THREE.MeshBasicMaterial({ color: 0xe85a98 }),
    new THREE.MeshBasicMaterial({ color: 0x4ec4e6 }),
    new THREE.MeshBasicMaterial({ color: 0xffcb8a }),
  ];
  const lampCount = 18 * 2;
  const polesInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 8.8, 6), poleMat, lampCount);
  const armsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), poleMat, lampCount);
  const bulbGeo = new THREE.BoxGeometry(0.9, 0.16, 0.32);
  const bulbsInst = lampBulbMats.map((m) => new THREE.InstancedMesh(bulbGeo, m, 12));
  const bulbCounts = [0, 0, 0];
  const _lampDummy = new THREE.Object3D();
  let lampIdx = 0;

  for (let i = 0; i < 18; i++) {
    const z = 80 - i * 28;
    const colorGroup = i % 3;
    [-12.2, 12.2].forEach((lx, sideIdx) => {
      _lampDummy.position.set(lx, 4.4, z);
      _lampDummy.updateMatrix();
      polesInst.setMatrixAt(lampIdx, _lampDummy.matrix);

      _lampDummy.position.set(lx + (sideIdx === 0 ? 1.0 : -1.0), 8.75, z);
      _lampDummy.updateMatrix();
      armsInst.setMatrixAt(lampIdx, _lampDummy.matrix);

      _lampDummy.position.set(lx + (sideIdx === 0 ? 1.85 : -1.85), 8.62, z);
      _lampDummy.updateMatrix();
      bulbsInst[colorGroup].setMatrixAt(bulbCounts[colorGroup]++, _lampDummy.matrix);

      lampIdx++;
    });
  }
  polesInst.instanceMatrix.needsUpdate = true;
  armsInst.instanceMatrix.needsUpdate = true;
  bulbsInst.forEach((b) => {
    b.instanceMatrix.needsUpdate = true;
    scene.add(b);
  });
  scene.add(polesInst, armsInst);

  // Rhythmic palm trees along both sidewalks + sandy beach
  for (let i = 0; i < 24; i++) {
    const z = 84 - i * 21;
    const pWest = createPalmTree(10 + (i % 4) * 1.4, 1.15, i * 1.3, textures);
    pWest.group.position.set(-14.6, 0.14, z);
    pWest.group.rotation.y = i * 0.5;
    scene.add(pWest.group);
    palms.push(pWest);

    const pEast = createPalmTree(10.5 + (i % 3) * 1.8, -1.25, i * 2.1, textures);
    pEast.group.position.set(14.8, 0.14, z - 6);
    pEast.group.rotation.y = i * 0.8 + 1.2;
    scene.add(pEast.group);
    palms.push(pEast);

    if (i % 2 === 0 && z > -240) {
      const pBeach = createPalmTree(9.5 + (i % 3) * 1.6, 1.5, i * 3.0, textures);
      pBeach.group.position.set(34 + (i % 5) * 6, 0.05, z - 10);
      scene.add(pBeach.group);
      palms.push(pBeach);
    }
  }

  // Fixed lean light rig: 2 roving neon pools that follow the boulevard action
  const neonPoolLights: THREE.PointLight[] = [
    new THREE.PointLight(0xe83b7a, 24, 62, 1.6),
    new THREE.PointLight(0x32b8d9, 22, 62, 1.6),
  ];
  neonPoolLights[0].position.set(-10, 7.5, 10);
  neonPoolLights[1].position.set(10, 7.5, -25);
  neonPoolLights.forEach((l) => scene.add(l));

  // Shared pursuit strobe lights (always visible so zero mid-scroll shader recompilation!)
  const chaseRedLight = new THREE.PointLight(0xff1e45, 0, 44, 1.45);
  const chaseBlueLight = new THREE.PointLight(0x1f82ff, 0, 44, 1.45);
  chaseRedLight.position.set(2, 2.2, -180);
  chaseBlueLight.position.set(-5, 2.2, -180);
  scene.add(chaseRedLight, chaseBlueLight);

  onReady(0.65);

  // ── 6. Hero Vehicles, Traffic, Ferris Wheel, Boats & Helicopters ──────────
  const heroCar: HeroCarHandle = createHeroSportsCar(
    0x181c2e,
    textures.contactShadow,
    0xff2e88,
    textures,
    textures.plateVice,
    0xff2442,
  );
  heroCar.group.position.set(-2.4, 0, 18);
  scene.add(heroCar.group);

  // Showcase exotic parked cars for Scene 04 nightlife strip (no extra dynamic SpotLights)
  const parkedWhite = createHeroSportsCar(
    0xf5f5f8,
    textures.contactShadow,
    0x24d8ff,
    textures,
    textures.plateCheetah,
    0xe62040,
    false,
  );
  parkedWhite.group.position.set(-8.2, 0.02, -196);
  parkedWhite.group.rotation.y = 0.25;
  scene.add(parkedWhite.group);

  const parkedCyan = createHeroSportsCar(
    0x268cb8,
    textures.contactShadow,
    0xe83b7a,
    textures,
    textures.plateVice,
    0xe6b438,
    false,
  );
  parkedCyan.group.position.set(-8.2, 0.02, -206);
  parkedCyan.group.rotation.y = 0.2;
  scene.add(parkedCyan.group);

  // Police Pursuit Cruisers (Scene 05)
  const cruisers: PoliceCruiserHandle[] = [];
  const cruiserOffsets = [
    { x: 2.2, zBack: 11.5 },
    { x: -5.4, zBack: 18.0 },
    { x: 4.8, zBack: 26.5 },
  ];
  cruiserOffsets.forEach(() => {
    const c = createPoliceCruiser(textures.contactShadow, textures);
    scene.add(c.group);
    cruisers.push(c);
  });

  // Passing ambient traffic with varied body silhouettes & metallic automotive paints
  const trafficCars: Array<{ mesh: THREE.Group; speed: number; baseZ: number; laneX: number }> = [];
  const trafficColors = [0x9e1f33, 0x2d6d96, 0xc8bcaa, 0x4a3d5e, 0x21232b, 0xb35c32];
  const trafficVariants: Array<'sedan' | 'coupe' | 'suv'> = ['coupe', 'sedan', 'suv'];
  for (let i = 0; i < 8; i++) {
    const isOncoming = i % 2 === 0;
    const laneX = isOncoming ? 3.2 + (i % 2) * 3.5 : -6.2;
    const mesh = createSimpleTrafficCar(
      trafficColors[i % trafficColors.length],
      trafficVariants[i % trafficVariants.length],
      textures,
    );
    if (isOncoming) mesh.rotation.y = Math.PI;
    const baseZ = 60 - i * 52;
    mesh.position.set(laneX, 0, baseZ);
    scene.add(mesh);
    trafficCars.push({ mesh, speed: isOncoming ? 18 + (i % 3) * 4 : -14 - (i % 2) * 5, baseZ, laneX });
  }

  // Waterfront Ferris Wheel
  const ferrisWheel: FerrisWheelHandle = createFerrisWheel();
  ferrisWheel.group.position.set(92, 0.3, -110);
  ferrisWheel.group.rotation.y = -Math.PI * 0.42;
  scene.add(ferrisWheel.group);

  // Speedboats gliding on bay
  const boats: Array<{ mesh: THREE.Group; zStart: number; x: number; speed: number }> = [];
  [
    { x: 118, zStart: 80, speed: -9 },
    { x: 158, zStart: -20, speed: -12 },
    { x: 136, zStart: -155, speed: 7.5 },
    { x: 185, zStart: 120, speed: -11 },
  ].forEach((cfg) => {
    const boat = createSpeedboat();
    boat.position.set(cfg.x, -0.25, cfg.zStart);
    if (cfg.speed > 0) boat.rotation.y = Math.PI;
    scene.add(boat);
    boats.push({ mesh: boat, zStart: cfg.zStart, x: cfg.x, speed: cfg.speed });
  });

  // Helicopters
  const chaseChopper: HelicopterHandle = createHelicopter();
  chaseChopper.group.position.set(14, 34, -180);
  scene.add(chaseChopper.group);

  const arrivalChopper: HelicopterHandle = createHelicopter();
  arrivalChopper.beamMesh.visible = false;
  arrivalChopper.group.position.set(-18, 42, 82);
  scene.add(arrivalChopper.group);

  // Nightclub rooftop sky-sweep spotlight beams (Scene 04)
  const skyBeams: THREE.Mesh[] = [];
  const skyBeamGeo = new THREE.CylinderGeometry(0.45, 7.5, 160, 12, 1, true);
  skyBeamGeo.translate(0, 80, 0);
  [
    { x: -34, z: -185, color: 0xe83b7a },
    { x: -34, z: -215, color: 0x32b8d9 },
    { x: -34, z: -245, color: 0xe6b45c },
  ].forEach((b) => {
    const mesh = new THREE.Mesh(
      skyBeamGeo,
      new THREE.MeshBasicMaterial({
        color: b.color,
        transparent: true,
        opacity: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    mesh.position.set(b.x, 32, b.z);
    scene.add(mesh);
    skyBeams.push(mesh);
  });

  // ── 7. Volumetric Arrival Cloud Layers ────────────────────────────────────
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    map: textures.cloudPuff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    fog: false,
  });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(78 + (i % 4) * 28, 36 + (i % 3) * 14), cloudMat);
    c.position.set(
      -55 + (i * 29) % 150,
      44 + (i % 4) * 10,
      140 + (i % 5) * 16 - i * 4,
    );
    cloudGroup.add(c);
  }
  scene.add(cloudGroup);

  // ── 8. Embedded High-Fidelity Cinematic Depth Plates (User Artwork) ───────
  // Plate A: Scene 01 Arrival ultra-wide aerial sunset skyline behind bay horizon
  const arrivalVistaMat = new THREE.MeshBasicMaterial({
    map: plateArrivalTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: false,
  });
  const arrivalVista = new THREE.Mesh(new THREE.PlaneGeometry(680, 382), arrivalVistaMat);
  arrivalVista.position.set(-40, 86, -470);
  scene.add(arrivalVista);

  // Plate B: Scene 06 Final Reveal night bay skyline
  const finaleVistaMat = new THREE.MeshBasicMaterial({
    map: plateFinaleTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const finaleVista = new THREE.Mesh(new THREE.PlaneGeometry(720, 410), finaleVistaMat);
  finaleVista.position.set(-30, 88, -480);
  scene.add(finaleVista);

  // Plate C: Scene 03 Lucia & Jason 3D Rain-Drenched Depth Stage
  const characterStage = new THREE.Group();
  characterStage.position.set(0, 5.2, -158);
  const charPlateMat = new THREE.MeshBasicMaterial({
    map: plateCharactersTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const charPlate = new THREE.Mesh(new THREE.PlaneGeometry(25.6, 14.4), charPlateMat);
  characterStage.add(charPlate);
  scene.add(characterStage);

  // Plate D: Scene 04 Beachfront & Sunset vista on East Coast
  const beachVistaMat = new THREE.MeshBasicMaterial({
    map: plateBeachTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const beachVista = new THREE.Mesh(new THREE.PlaneGeometry(140, 78), beachVistaMat);
  beachVista.position.set(165, 24, -185);
  beachVista.rotation.y = -Math.PI * 0.36;
  scene.add(beachVista);

  // Plate E: Scene 04 Nightlife Boulevard vista tucked behind palms
  const nightlifeVistaMat = new THREE.MeshBasicMaterial({
    map: plateNightlifeTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    fog: false,
  });
  const nightlifeVista = new THREE.Mesh(new THREE.PlaneGeometry(66, 37), nightlifeVistaMat);
  nightlifeVista.position.set(-46, 17, -210);
  nightlifeVista.rotation.y = Math.PI * 0.25;
  scene.add(nightlifeVista);

  // ── 9. GPU Vertex-Shader Rain Streaks (zero CPU loop, zero uploads/frame!) ─
  const rainCount = isMobile ? 350 : 700;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainTopFlag = new Float32Array(rainCount * 2);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 90;
    const ry = Math.random() * 54;
    const rz = (Math.random() - 0.5) * 110;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx;
    rainPositions[i * 6 + 4] = ry;
    rainPositions[i * 6 + 5] = rz;
    rainTopFlag[i * 2] = 0.0;
    rainTopFlag[i * 2 + 1] = 1.0;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rainTopFlag, 1));
  const rainUniforms = {
    uTime: { value: 0 },
    uFallSpeed: { value: 38 },
    uStreakLen: { value: 2.2 },
    uOpacity: { value: 0 },
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aEnd;
      uniform float uTime;
      uniform float uFallSpeed;
      uniform float uStreakLen;
      void main() {
        vec3 p = position;
        float ry = mod(p.y - uTime * uFallSpeed, 54.0);
        p.y = ry - aEnd * uStreakLen;
        p.x -= aEnd * 0.32;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(0.81, 0.91, 1.0, uOpacity);
      }
    `,
  });
  const rainSystem = new THREE.LineSegments(rainGeo, rainMat);
  rainSystem.frustumCulled = false;
  scene.add(rainSystem);

  onReady(0.88);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  onReady(1.0);

  // ── Runtime State & Animation Loop ────────────────────────────────────────
  let targetProgress = 0;
  let currentProgress = 0;
  let scrollVelocity = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;
  let reducedMotion = false;
  let disposed = false;
  let frameId = 0;
  let elapsed = 0;
  let lastTime = performance.now();

  const updateCameraTarget = (p: number) => {
    // Seamless interconnected camera spline keyframes across all 6 scenes
    if (p < 0.16) {
      // Scene 01 — The Arrival: fly slowly through sunset clouds toward the skyline & bay
      const t = p / 0.16;
      const ease = t * t * (3 - 2 * t);
      _camPos.set(
        THREE.MathUtils.lerp(48, 8, ease),
        THREE.MathUtils.lerp(66, 13.5, ease),
        THREE.MathUtils.lerp(208, 62, ease),
      );
      _camLook.set(
        THREE.MathUtils.lerp(-4, -2, ease),
        THREE.MathUtils.lerp(18, 5.5, ease),
        THREE.MathUtils.lerp(-120, -25, ease),
      );
    } else if (p < 0.34) {
      // Scene 02 — The Streets: rear chase -> sweeping low side profile -> overhead drone
      const t = (p - 0.16) / 0.18;
      const carZ = heroCar.group.position.z;
      const angle = t * Math.PI * 0.92;
      if (t < 0.42) {
        const st = t / 0.42;
        _camPos.set(
          THREE.MathUtils.lerp(8, -8.5, st),
          THREE.MathUtils.lerp(13.5, 2.5, st),
          carZ + THREE.MathUtils.lerp(44, 9.5, st),
        );
      } else if (t < 0.76) {
        const st = (t - 0.42) / 0.34;
        _camPos.set(
          THREE.MathUtils.lerp(-8.5, 9.2, st),
          THREE.MathUtils.lerp(2.5, 2.8, st),
          carZ + Math.cos(angle) * 7.8,
        );
      } else {
        const st = (t - 0.76) / 0.24;
        _camPos.set(
          THREE.MathUtils.lerp(9.2, 1.5, st),
          THREE.MathUtils.lerp(2.8, 12.8, st),
          carZ + THREE.MathUtils.lerp(3.5, 13.5, st),
        );
      }
      _camLook.set(-1.5, 1.6, carZ - 8);
    } else if (p < 0.52) {
      // Scene 03 — The Characters: slow-mo framing around Lucia & Jason depth stage
      const t = (p - 0.34) / 0.18;
      const swayX = Math.sin(t * Math.PI * 2) * 3.2;
      // Individual Lucia focus (left side), Jason focus (right side), then united wide
      if (t < 0.33) {
        const st = t / 0.33;
        _camPos.set(THREE.MathUtils.lerp(-4.5, -5.8, st), 5.4, THREE.MathUtils.lerp(-134, -141.5, st));
        _camLook.set(-4.2, 5.1, -158);
      } else if (t < 0.66) {
        const st = (t - 0.33) / 0.33;
        _camPos.set(THREE.MathUtils.lerp(-5.8, 5.2, st), 5.3, THREE.MathUtils.lerp(-141.5, -141.0, st));
        _camLook.set(THREE.MathUtils.lerp(-4.2, 4.0, st), 5.1, -158);
      } else {
        const st = (t - 0.66) / 0.34;
        _camPos.set(THREE.MathUtils.lerp(5.2, 0, st) + swayX * 0.2, THREE.MathUtils.lerp(5.3, 5.8, st), THREE.MathUtils.lerp(-141.0, -135.5, st));
        _camLook.set(0, 5.2, -158);
      }
    } else if (p < 0.72) {
      // Scene 04 — The Lifestyle: beach sunset -> neon nightlife -> marina Ferris wheel
      const t = (p - 0.52) / 0.2;
      if (t < 0.36) {
        const st = t / 0.36;
        _camPos.set(
          THREE.MathUtils.lerp(4, 62, st),
          THREE.MathUtils.lerp(10, 14, st),
          THREE.MathUtils.lerp(-128, -96, st),
        );
        _camLook.set(
          THREE.MathUtils.lerp(10, 128, st),
          THREE.MathUtils.lerp(6, 12, st),
          THREE.MathUtils.lerp(-165, -165, st),
        );
      } else if (t < 0.7) {
        const st = (t - 0.36) / 0.34;
        _camPos.set(
          THREE.MathUtils.lerp(62, 16, st),
          THREE.MathUtils.lerp(14, 11.5, st),
          THREE.MathUtils.lerp(-96, -182, st),
        );
        _camLook.set(
          THREE.MathUtils.lerp(128, -32, st),
          THREE.MathUtils.lerp(12, 12, st),
          THREE.MathUtils.lerp(-165, -214, st),
        );
      } else {
        const st = (t - 0.7) / 0.3;
        _camPos.set(
          THREE.MathUtils.lerp(16, 42, st),
          THREE.MathUtils.lerp(11.5, 22, st),
          THREE.MathUtils.lerp(-182, -148, st),
        );
        _camLook.set(
          THREE.MathUtils.lerp(-32, 86, st),
          THREE.MathUtils.lerp(12, 22, st),
          THREE.MathUtils.lerp(-214, -110, st),
        );
      }
    } else if (p < 0.88) {
      // Scene 05 — The Underworld: tense rain-soaked police pursuit!
      const t = (p - 0.72) / 0.16;
      const carZ = heroCar.group.position.z;
      const angleX = Math.sin(t * Math.PI * 1.4) * 6.5;
      _camPos.set(
        THREE.MathUtils.lerp(5.5, -2.5, t) + angleX * 0.45,
        THREE.MathUtils.lerp(3.2, 5.8, t),
        carZ + THREE.MathUtils.lerp(15.5, 21.5, t),
      );
      _camLook.set(0, 1.8, carZ - 14);
    } else {
      // Scene 06 — The Final Reveal: high sweeping panorama of Vice City at night
      const t = (p - 0.88) / 0.12;
      const ease = t * t * (3 - 2 * t);
      _camPos.set(
        THREE.MathUtils.lerp(4, 138, ease),
        THREE.MathUtils.lerp(14, 78, ease),
        THREE.MathUtils.lerp(-220, 146, ease),
      );
      _camLook.set(
        THREE.MathUtils.lerp(0, -18, ease),
        THREE.MathUtils.lerp(6, 18, ease),
        THREE.MathUtils.lerp(-310, -160, ease),
      );
    }
  };

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function stepFrame() {
    if (disposed) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const slowMoFactor = smoothRange(currentProgress, 0.33, 0.37) * (1 - smoothRange(currentProgress, 0.49, 0.54));
    const dt = reducedMotion ? rawDt * 0.2 : rawDt * THREE.MathUtils.lerp(1.0, 0.32, slowMoFactor);
    elapsed += dt;

    // Exponentially damp scroll progress & pointer parallax
    currentProgress = THREE.MathUtils.damp(currentProgress, targetProgress, 5.2, rawDt);
    scrollVelocity *= Math.exp(-6.5 * rawDt);
    smoothPointerX = THREE.MathUtils.damp(smoothPointerX, pointerX, 4.5, rawDt);
    smoothPointerY = THREE.MathUtils.damp(smoothPointerY, pointerY, 4.5, rawDt);

    // ── Atmosphere & Sky Color Grading across the 6 scenes ──────────────────
    const duskMix = smoothRange(currentProgress, 0.14, 0.30);
    const lifestyleMix = smoothRange(currentProgress, 0.50, 0.60) * (1 - smoothRange(currentProgress, 0.68, 0.75));
    const stormMix = smoothRange(currentProgress, 0.68, 0.78) * (1 - smoothRange(currentProgress, 0.87, 0.94));
    const finaleMix = smoothRange(currentProgress, 0.86, 0.95);

    // Sky zenith
    _tmpColorA.copy(SKY_SUNSET_ZENITH).lerp(SKY_DUSK_ZENITH, duskMix);
    _tmpColorA.lerp(SKY_SUNSET_ZENITH, lifestyleMix * 0.45);
    _tmpColorA.lerp(SKY_STORM_ZENITH, stormMix);
    _tmpColorA.lerp(SKY_FINALE_ZENITH, finaleMix);
    skyUniforms.uZenith.value.copy(_tmpColorA);

    // Sky mid
    _tmpColorA.copy(SKY_SUNSET_MID).lerp(SKY_DUSK_MID, duskMix);
    _tmpColorA.lerp(SKY_SUNSET_MID, lifestyleMix * 0.55);
    _tmpColorA.lerp(SKY_STORM_MID, stormMix);
    _tmpColorA.lerp(SKY_FINALE_MID, finaleMix);
    skyUniforms.uMid.value.copy(_tmpColorA);

    // Sky horizon
    _tmpColorA.copy(SKY_SUNSET_HORIZON).lerp(SKY_DUSK_HORIZON, duskMix);
    _tmpColorA.lerp(SKY_SUNSET_HORIZON, lifestyleMix * 0.55);
    _tmpColorA.lerp(SKY_STORM_HORIZON, stormMix);
    _tmpColorA.lerp(SKY_FINALE_HORIZON, finaleMix);
    skyUniforms.uHorizon.value.copy(_tmpColorA);

    skyUniforms.uSunGlow.value = THREE.MathUtils.clamp(1.0 - duskMix * 0.78 - stormMix * 0.9 + lifestyleMix * 0.55 - finaleMix * 0.35, 0.05, 1.0);
    skyUniforms.uStars.value = THREE.MathUtils.clamp(duskMix * 0.65 + finaleMix * 0.95 - stormMix * 0.7, 0.0, 1.0);
    skyUniforms.uTime.value = elapsed;

    // Water colors follow sky mood
    waterUniforms.uTime.value = elapsed;
    waterUniforms.uReflect.value.copy(skyUniforms.uMid.value);
    waterUniforms.uHorizon.value.copy(skyUniforms.uHorizon.value);
    waterUniforms.uSunIntensity.value = skyUniforms.uSunGlow.value;

    // Horizon-matched Fog
    _tmpColorB.copy(FOG_SUNSET).lerp(FOG_DUSK, duskMix);
    _tmpColorB.lerp(FOG_SUNSET, lifestyleMix * 0.35);
    _tmpColorB.lerp(FOG_STORM, stormMix);
    _tmpColorB.lerp(FOG_FINALE, finaleMix);
    fog.color.copy(_tmpColorB);
    fog.density = 0.0024 + stormMix * 0.0038 + slowMoFactor * 0.0014 - finaleMix * 0.0007;

    // Dynamic light mood
    keyLight.intensity = THREE.MathUtils.lerp(1.85, 0.42, stormMix) + lifestyleMix * 0.55;
    hemiLight.intensity = THREE.MathUtils.lerp(0.78, 0.32, stormMix) + lifestyleMix * 0.2;

    // ── Hero Car Journey & Wheels ───────────────────────────────────────────
    let targetCarZ = 18;
    if (currentProgress < 0.16) {
      targetCarZ = 22;
    } else if (currentProgress < 0.34) {
      targetCarZ = THREE.MathUtils.lerp(18, -108, (currentProgress - 0.16) / 0.18);
    } else if (currentProgress < 0.72) {
      targetCarZ = THREE.MathUtils.lerp(-108, -195, (currentProgress - 0.34) / 0.38);
    } else if (currentProgress < 0.88) {
      targetCarZ = THREE.MathUtils.lerp(-195, -338, (currentProgress - 0.72) / 0.16);
    } else {
      targetCarZ = -345 + Math.sin(elapsed * 0.12) * 14;
    }
    heroCar.group.position.z = targetCarZ;
    heroCar.group.position.x = -2.4 + Math.sin(elapsed * 0.8) * (stormMix > 0.2 ? 0.55 : 0.14);
    heroCar.group.rotation.z = Math.sin(elapsed * 1.4) * (stormMix > 0.2 ? 0.018 : 0.004);
    heroCar.group.position.y = Math.sin(elapsed * 14.0) * 0.018 * (stormMix > 0.2 ? 1.5 : 0.6);

    const wheelSpin = elapsed * (8.5 + stormMix * 7.0);
    heroCar.wheels.forEach((w) => {
      w.rotation.x = -wheelSpin;
    });

    // Roving neon pool lights hug the hero car along Ocean Boulevard
    neonPoolLights[0].position.set(-10, 7.5, targetCarZ - 8);
    neonPoolLights[1].position.set(10, 7.5, targetCarZ - 32);

    // Police Cruisers chase right behind heroCar (using 2 shared strobes)
    const pursuitActive = currentProgress > 0.64 && currentProgress < 0.99;
    let strobeOn = false;
    cruisers.forEach((c, idx) => {
      const cfg = cruiserOffsets[idx];
      const weave = Math.sin(elapsed * 2.1 + idx * 1.9) * (stormMix > 0.15 ? 0.9 : 0.2);
      c.group.position.set(cfg.x + weave, 0, targetCarZ + cfg.zBack + Math.sin(elapsed * 1.3 + idx) * 1.5);
      c.group.visible = pursuitActive;

      const strobe = Math.sin(elapsed * 18.0 + idx * 2.2) > 0;
      if (idx === 0) strobeOn = strobe;
      c.redBarMat.color.setHex(strobe ? 0xff1e45 : 0x260810);
      c.blueBarMat.color.setHex(!strobe ? 0x2492ff : 0x071a38);
      c.wheels.forEach((w) => {
        w.rotation.x = -wheelSpin;
      });
    });
    if (pursuitActive) {
      const lead = cruisers[0].group.position;
      chaseRedLight.position.set(lead.x - 0.8, 2.2, lead.z);
      chaseBlueLight.position.set(lead.x + 0.8, 2.2, lead.z);
      const peak = 46 * (0.35 + stormMix * 0.9);
      chaseRedLight.intensity = strobeOn ? peak : 4;
      chaseBlueLight.intensity = !strobeOn ? peak : 4;
    } else {
      chaseRedLight.intensity = 0;
      chaseBlueLight.intensity = 0;
    }

    // Traffic flowing smoothly down Ocean Boulevard
    trafficCars.forEach((tc) => {
      let z = tc.baseZ + elapsed * tc.speed;
      // Wrap continuously between +100 and -380
      z = ((((z + 380) % 480) + 480) % 480) - 380;
      tc.mesh.position.set(tc.laneX, 0, z);
    });

    // Ferris wheel & boats & palm breeze
    ferrisWheel.wheelRim.rotation.z = elapsed * 0.085;
    boats.forEach((b) => {
      let z = b.zStart + elapsed * b.speed;
      z = ((((z + 240) % 440) + 440) % 440) - 240;
      b.mesh.position.set(b.x, -0.22 + Math.sin(elapsed * 2.0 + b.x) * 0.14, z);
    });
    palms.forEach((p) => {
      const sway = Math.sin(elapsed * (1.2 + stormMix * 1.4) + p.phase) * (0.04 + stormMix * 0.05);
      p.crown.rotation.z = sway;
      p.crown.rotation.x = sway * 0.6;
    });

    // Helicopters + cursor-responsive volumetric searchlight
    arrivalChopper.mainRotor.rotation.y = elapsed * 24.0;
    arrivalChopper.tailRotor.rotation.x = elapsed * 32.0;
    arrivalChopper.group.position.set(
      -20 + Math.sin(elapsed * 0.35) * 28,
      40 + Math.cos(elapsed * 0.4) * 3,
      78 + Math.cos(elapsed * 0.28) * 18,
    );

    chaseChopper.mainRotor.rotation.y = elapsed * 28.0;
    chaseChopper.tailRotor.rotation.x = elapsed * 38.0;
    chaseChopper.group.position.set(
      10 + Math.sin(elapsed * 0.65) * 11,
      28 + Math.sin(elapsed * 0.9) * 2.2,
      targetCarZ + (slowMoFactor > 0.2 ? 12 : 4),
    );
    chaseChopper.beamMesh.rotation.z = smoothPointerX * 0.28 + Math.sin(elapsed * 0.85) * 0.12;
    chaseChopper.beamMesh.rotation.x = -0.25 + smoothPointerY * 0.18;
    chaseChopper.beamMesh.visible = currentProgress > 0.30;

    // Nightlife sweeping spotlight beams
    skyBeams.forEach((beam, i) => {
      beam.rotation.z = Math.sin(elapsed * 0.55 + i * 2.1) * 0.42;
      beam.rotation.x = Math.cos(elapsed * 0.42 + i * 1.4) * 0.24;
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.035 + lifestyleMix * 0.065 + finaleMix * 0.035;
    });

    // Volumetric clouds drifting gently in Arrival
    cloudGroup.position.x = Math.sin(elapsed * 0.05) * 16;
    cloudMat.opacity = Math.max(0.0, (1 - smoothRange(currentProgress, 0.14, 0.24)) * 0.72);

    // ── Embedded Cinematic Depth Plates Smooth Crossfades ───────────────────
    arrivalVistaMat.opacity = (1 - smoothRange(currentProgress, 0.15, 0.26)) * 0.48;
    finaleVistaMat.opacity = smoothRange(currentProgress, 0.85, 0.96) * 0.56;

    const charFade = smoothRange(currentProgress, 0.33, 0.39) * (1 - smoothRange(currentProgress, 0.48, 0.54));
    charPlateMat.opacity = charFade * 0.96;
    characterStage.visible = charFade > 0.01;
    characterStage.rotation.y = smoothPointerX * 0.06;
    characterStage.rotation.x = -smoothPointerY * 0.03;

    beachVistaMat.opacity = smoothRange(currentProgress, 0.50, 0.56) * (1 - smoothRange(currentProgress, 0.63, 0.69)) * 0.58;
    nightlifeVistaMat.opacity = smoothRange(currentProgress, 0.58, 0.63) * (1 - smoothRange(currentProgress, 0.68, 0.74)) * 0.48;

    // ── GPU Rain Streak Uniform Update (zero CPU loop!) ─────────────────────
    const rainOpacity = Math.max(slowMoFactor * 0.32, stormMix * 0.62);
    rainUniforms.uOpacity.value = rainOpacity;
    if (rainOpacity > 0.02) {
      rainSystem.visible = true;
      rainSystem.position.set(camera.position.x, 0, camera.position.z - 28);
      rainUniforms.uTime.value = elapsed;
      rainUniforms.uFallSpeed.value = 38 + stormMix * 26;
      rainUniforms.uStreakLen.value = slowMoFactor > 0.2 ? 1.15 : 2.55;
    } else {
      rainSystem.visible = false;
    }

    // ── Camera Choreography + Mouse Parallax + Pursuit Energy ───────────────
    updateCameraTarget(currentProgress);

    // Subtle pursuit adrenaline camera shake in Scene 05
    const shake = stormMix * (reducedMotion ? 0 : 0.14);
    const sx = shake * Math.sin(elapsed * 29.0);
    const sy = shake * Math.cos(elapsed * 33.0);

    _camPos.x += smoothPointerX * 2.8 + sx;
    _camPos.y += smoothPointerY * 1.4 + sy;

    _smoothPos.x = THREE.MathUtils.damp(_smoothPos.x, _camPos.x, 4.4, rawDt);
    _smoothPos.y = THREE.MathUtils.damp(_smoothPos.y, _camPos.y, 4.4, rawDt);
    _smoothPos.z = THREE.MathUtils.damp(_smoothPos.z, _camPos.z, 4.4, rawDt);

    _smoothLook.x = THREE.MathUtils.damp(_smoothLook.x, _camLook.x, 5.0, rawDt);
    _smoothLook.y = THREE.MathUtils.damp(_smoothLook.y, _camLook.y, 5.0, rawDt);
    _smoothLook.z = THREE.MathUtils.damp(_smoothLook.z, _camLook.z, 5.0, rawDt);

    camera.position.copy(_smoothPos);
    camera.lookAt(_smoothLook);

    // Subtle FOV breathing on speed / scroll velocity / pursuit
    const targetFov = THREE.MathUtils.clamp(50 + Math.abs(scrollVelocity) * 6 + stormMix * 7 - slowMoFactor * 5, 44, 62);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.0, rawDt);
      camera.updateProjectionMatrix();
    }

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(stepFrame);
    } else {
      frameId = requestAnimationFrame(stepFrame);
    }
  }

  frameId = requestAnimationFrame(stepFrame);

  return {
    updateScroll: (progress: number, velocity: number) => {
      targetProgress = clamp01(progress);
      scrollVelocity = velocity;
    },
    updatePointer: (nx: number, ny: number) => {
      pointerX = THREE.MathUtils.clamp(nx, -1, 1);
      pointerY = THREE.MathUtils.clamp(ny, -1, 1);
    },
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
    },
    resize: (width: number, height: number) => {
      const w = Math.max(1, width);
      const h = Math.max(1, height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      textures.dispose();
      plateArrivalTex.dispose();
      plateFinaleTex.dispose();
      plateCharactersTex.dispose();
      plateBeachTex.dispose();
      plateNightlifeTex.dispose();
      envRT.dispose();
      composer?.dispose();
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((obj) => {
        const geo = (obj as THREE.Mesh).geometry;
        if (geo && !disposedGeos.has(geo)) {
          disposedGeos.add(geo);
          geo.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          mat.dispose();
        }
      });
      resetSharedModelCache();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
