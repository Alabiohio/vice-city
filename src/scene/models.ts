import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface HeroCarHandle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  tailGlow: THREE.MeshBasicMaterial;
  headlightLeft?: THREE.SpotLight;
  headlightRight?: THREE.SpotLight;
}

export interface PoliceCruiserHandle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  redBarMat: THREE.MeshBasicMaterial;
  blueBarMat: THREE.MeshBasicMaterial;
  redLight: THREE.PointLight;
  blueLight: THREE.PointLight;
}

export interface HelicopterHandle {
  group: THREE.Group;
  mainRotor: THREE.Object3D;
  tailRotor: THREE.Object3D;
  searchlightTarget: THREE.Object3D;
  beamMesh: THREE.Mesh;
}

export interface FerrisWheelHandle {
  group: THREE.Group;
  wheelRim: THREE.Group;
}

export interface PalmHandle {
  group: THREE.Group;
  crown: THREE.Group;
  phase: number;
}

// Module-level shared GPU resources to minimize allocations & shader switches
let _sharedTrafficGlassMat = new THREE.MeshStandardMaterial({ color: 0x090c18, roughness: 0.08, metalness: 0.34 });
let _sharedTrafficTireMat = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.9 });
let _sharedTrafficRimMat = new THREE.MeshStandardMaterial({ color: 0xc8ceda, metalness: 0.9, roughness: 0.22 });
let _sharedTrafficTrimMat = new THREE.MeshStandardMaterial({ color: 0x111219, roughness: 0.65 });

let _sharedPalmTexturesRef: ProceduralTextureSet | undefined;
let _sharedPalmTrunkMat: THREE.MeshStandardMaterial | null = null;
let _sharedPalmFrondMat: THREE.MeshStandardMaterial | null = null;
let _sharedPalmFrondGeo: THREE.BufferGeometry | null = null;
let _sharedCoconutGeo = new THREE.SphereGeometry(0.32, 6, 6);
let _sharedCoconutMat = new THREE.MeshStandardMaterial({ color: 0x3b3324, roughness: 0.85 });

let _sharedBuildingStuccoRef: THREE.Texture | undefined;
let _sharedBuildingConcreteMat: THREE.MeshStandardMaterial | null = null;
let _sharedBuildingTrimMat = new THREE.MeshStandardMaterial({ color: 0x16141e, roughness: 0.46, metalness: 0.58 });

export function resetSharedModelCache(): void {
  _sharedTrafficGlassMat = new THREE.MeshStandardMaterial({ color: 0x090c18, roughness: 0.08, metalness: 0.34 });
  _sharedTrafficTireMat = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.9 });
  _sharedTrafficRimMat = new THREE.MeshStandardMaterial({ color: 0xc8ceda, metalness: 0.9, roughness: 0.22 });
  _sharedTrafficTrimMat = new THREE.MeshStandardMaterial({ color: 0x111219, roughness: 0.65 });
  _sharedPalmTexturesRef = undefined;
  _sharedPalmTrunkMat = null;
  _sharedPalmFrondMat = null;
  _sharedPalmFrondGeo = null;
  _sharedCoconutGeo = new THREE.SphereGeometry(0.32, 6, 6);
  _sharedCoconutMat = new THREE.MeshStandardMaterial({ color: 0x3b3324, roughness: 0.85 });
  _sharedBuildingStuccoRef = undefined;
  _sharedBuildingConcreteMat = null;
  _sharedBuildingTrimMat = new THREE.MeshStandardMaterial({ color: 0x16141e, roughness: 0.46, metalness: 0.58 });
}

interface WheelBuildOptions {
  radius: number;
  width: number;
  tireTex: THREE.Texture;
  rotorTex: THREE.Texture;
  rimColorHex: number;
  caliperColorHex: number;
  isLeftSide: boolean;
  spokePairs?: number;
}

function createDetailedWheelAssembly(opts: WheelBuildOptions): {
  root: THREE.Group;
  spinner: THREE.Group;
} {
  const root = new THREE.Group();
  const spinner = new THREE.Group();
  root.add(spinner);

  const sideSign = opts.isLeftSide ? -1 : 1;

  // Rubber tire with tread texture
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18191e,
    map: opts.tireTex,
    roughness: 0.88,
    metalness: 0.05,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x111216,
    roughness: 0.78,
    metalness: 0.08,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x151720,
    roughness: 0.38,
    metalness: 0.75,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: opts.rimColorHex,
    roughness: 0.16,
    metalness: 0.94,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d4,
    map: opts.rotorTex,
    roughness: 0.32,
    metalness: 0.88,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: opts.caliperColorHex,
    roughness: 0.28,
    metalness: 0.65,
  });

  // Main tire tread cylinder
  const tireGeo = new THREE.CylinderGeometry(opts.radius, opts.radius, opts.width, 28, 1, true);
  tireGeo.rotateZ(Math.PI / 2);
  spinner.add(new THREE.Mesh(tireGeo, tireMat));

  // Rounded tire shoulder sidewalls (outer & inner)
  const shoulderGeo = new THREE.TorusGeometry(opts.radius - 0.055, 0.056, 10, 28);
  shoulderGeo.rotateY(Math.PI / 2);
  [-1, 1].forEach((s) => {
    const sh = new THREE.Mesh(shoulderGeo, sidewallMat);
    sh.position.x = s * (opts.width * 0.5 - 0.048);
    spinner.add(sh);
  });

  // Alloy wheel barrel & outer polished lip
  const rimRadius = opts.radius * 0.7;
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, opts.width * 0.94, 24, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  spinner.add(new THREE.Mesh(barrelGeo, barrelMat));

  const outerLipGeo = new THREE.TorusGeometry(rimRadius, 0.026, 8, 28);
  outerLipGeo.rotateY(Math.PI / 2);
  const outerLip = new THREE.Mesh(outerLipGeo, rimMat);
  outerLip.position.x = sideSign * (opts.width * 0.46);
  spinner.add(outerLip);

  // Twin-spoke machined alloy face
  const pairs = opts.spokePairs ?? 5;
  const spokeLen = rimRadius * 0.92;
  const spokeGeo = new THREE.BoxGeometry(0.028, spokeLen, 0.024);
  for (let i = 0; i < pairs; i++) {
    const baseAngle = (i / pairs) * Math.PI * 2;
    [-0.085, 0.085].forEach((offset) => {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      const a = baseAngle + offset;
      spoke.position.set(
        sideSign * (opts.width * 0.36),
        Math.cos(a) * spokeLen * 0.48,
        Math.sin(a) * spokeLen * 0.48,
      );
      spoke.rotation.x = a;
      spinner.add(spoke);
    });
  }

  // Center hub & center-lock nut
  const hubGeo = new THREE.CylinderGeometry(0.082, 0.095, 0.07, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  hub.position.x = sideSign * (opts.width * 0.34);
  spinner.add(hub);

  const capGeo = new THREE.CylinderGeometry(0.042, 0.048, 0.09, 12);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, caliperMat);
  cap.position.x = sideSign * (opts.width * 0.36);
  spinner.add(cap);

  // Cross-drilled brake rotor disc (spins with wheel)
  const rotorGeo = new THREE.CylinderGeometry(rimRadius * 0.78, rimRadius * 0.78, 0.032, 24);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = sideSign * (opts.width * 0.14);
  spinner.add(rotor);

  // Non-spinning painted brake caliper mounted inside rim!
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.19, 0.115), caliperMat);
  caliper.position.set(sideSign * (opts.width * 0.18), 0.04, rimRadius * 0.56);
  caliper.rotation.x = -0.18;
  root.add(caliper);

  return { root, spinner };
}

export interface HeroCarOptions {
  paintHex: number;
  textures: ProceduralTextureSet;
  underglowHex?: number;
  caliperHex?: number;
  plateTexture?: THREE.Texture;
}

export function createHeroSportsCar(
  paintHex: number,
  contactShadowTex: THREE.Texture,
  underglowHex?: number,
  textures?: ProceduralTextureSet,
  plateTexOverride?: THREE.Texture,
  caliperHex = 0xe62040,
  addDynamicLights = true,
): HeroCarHandle {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.88,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
  const accentDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c12,
    metalness: 0.45,
    roughness: 0.52,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x151720,
    map: textures?.carbonWeave,
    metalness: 0.48,
    roughness: 0.28,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x0a0b10,
    map: textures?.grilleMesh,
    metalness: 0.65,
    roughness: 0.42,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x090c18,
    metalness: 0.32,
    roughness: 0.06,
    transparent: true,
    opacity: 0.84,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1b1822,
    roughness: 0.85,
    metalness: 0.05,
  });
  const seatAccentMat = new THREE.MeshStandardMaterial({
    color: caliperHex,
    roughness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e9f2,
    metalness: 0.96,
    roughness: 0.14,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff7e2 });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xff8b24 });
  const tailGlow = new THREE.MeshBasicMaterial({ color: 0xff1638 });

  // Ground contact shadow hugging low stance
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.35, 6.45),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // Dark solid underbody floor pan so car never looks hollow from low angles
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 4.55), accentDarkMat);
  underbody.position.set(0, 0.2, 0.02);
  group.add(underbody);

  // ── 1. Sculpted Central Low-Slung Wedge Body (facing -Z) ──────────────────
  const mainProfile = new THREE.Shape();
  mainProfile.moveTo(-2.32, 0.22);
  mainProfile.lineTo(2.36, 0.22);
  mainProfile.lineTo(2.44, 0.44);
  mainProfile.quadraticCurveTo(2.36, 0.78, 1.92, 0.86);
  mainProfile.lineTo(1.22, 0.9);
  mainProfile.lineTo(0.84, 0.94);
  mainProfile.lineTo(0.28, 0.84);
  mainProfile.lineTo(-0.92, 0.84);
  mainProfile.lineTo(-1.45, 0.76);
  mainProfile.quadraticCurveTo(-2.22, 0.68, -2.42, 0.42);
  mainProfile.closePath();

  const mainGeo = new THREE.ExtrudeGeometry(mainProfile, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.06,
    bevelSegments: 4,
  });
  mainGeo.translate(0, 0, -0.78);
  mainGeo.rotateY(-Math.PI / 2);
  const mainBody = new THREE.Mesh(mainGeo, bodyMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // ── 2. Muscular Flared Front & Rear Fender Haunches ───────────────────────
  const frontHaunchShape = new THREE.Shape();
  frontHaunchShape.moveTo(-2.26, 0.25);
  frontHaunchShape.lineTo(-0.72, 0.25);
  frontHaunchShape.lineTo(-0.72, 0.79);
  frontHaunchShape.quadraticCurveTo(-1.48, 0.9, -2.24, 0.62);
  frontHaunchShape.closePath();
  const frontHaunchGeo = new THREE.ExtrudeGeometry(frontHaunchShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  frontHaunchGeo.rotateY(-Math.PI / 2);
  [-0.78, 1.02].forEach((fx) => {
    const f = new THREE.Mesh(frontHaunchGeo, bodyMat);
    f.position.x = fx;
    f.castShadow = true;
    group.add(f);
  });

  // Wider rear quarter panels with integrated hip line
  const rearHaunchShape = new THREE.Shape();
  rearHaunchShape.moveTo(0.68, 0.24);
  rearHaunchShape.lineTo(2.38, 0.24);
  rearHaunchShape.lineTo(2.42, 0.74);
  rearHaunchShape.quadraticCurveTo(1.75, 0.98, 0.92, 0.9);
  rearHaunchShape.closePath();
  const rearHaunchGeo = new THREE.ExtrudeGeometry(rearHaunchShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  rearHaunchGeo.rotateY(-Math.PI / 2);
  [-0.78, 1.08].forEach((rx) => {
    const r = new THREE.Mesh(rearHaunchGeo, bodyMat);
    r.position.x = rx;
    r.castShadow = true;
    group.add(r);
  });

  // Recessed dark wheel-well arches so tires look genuinely tucked inside body
  const wellGeo = new THREE.CylinderGeometry(0.425, 0.425, 0.36, 20, 1, false, 0, Math.PI);
  wellGeo.rotateZ(Math.PI / 2);
  [
    [-0.86, 0.37, -1.44],
    [0.86, 0.37, -1.44],
    [-0.9, 0.385, 1.44],
    [0.9, 0.385, 1.44],
  ].forEach(([wx, wy, wz]) => {
    const well = new THREE.Mesh(wellGeo, accentDarkMat);
    well.position.set(wx, wy, wz);
    group.add(well);
  });

  // Sculpted side aero intake blades along doors
  [-0.97, 0.97].forEach((sx) => {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.65), grilleMat);
    intake.position.set(sx, 0.56, 0.62);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 1.15), carbonMat);
    blade.position.set(sx * 1.02, 0.58, 0.25);
    blade.rotation.y = sx < 0 ? 0.09 : -0.09;
    // Recessed flush door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.2), accentDarkMat);
    handle.position.set(sx * 0.95, 0.72, 0.1);
    group.add(intake, blade, handle);
  });

  // Sculpted hood crease & front extractor vent
  const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.52), grilleMat);
  hoodVent.position.set(0, 0.76, -1.42);
  hoodVent.rotation.x = -0.14;
  group.add(hoodVent);

  // ── 3. Interior Cockpit Silhouette (visible through glossy glass!) ────────
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.26, 0.48), interiorMat);
  dash.position.set(0, 0.84, -0.58);
  group.add(dash);

  const gaugeCluster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.09),
    new THREE.MeshBasicMaterial({ color: 0x24d8ff }),
  );
  gaugeCluster.position.set(-0.34, 0.94, -0.33);
  group.add(gaugeCluster);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 16), interiorMat);
  steeringWheel.position.set(-0.34, 0.91, -0.26);
  steeringWheel.rotation.x = 0.35;
  group.add(steeringWheel);

  // Twin racing bucket seats with painted shoulder accents
  [-0.35, 0.35].forEach((sx) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.12), interiorMat);
    seatBack.position.set(sx, 0.84, 0.24);
    seatBack.rotation.x = -0.26;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.11), seatAccentMat);
    headrest.position.set(sx, 1.12, 0.31);
    group.add(seatBack, headrest);
  });

  // ── 4. Tinted Curved Canopy & Body-Color Roof Pillars ─────────────────────
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(0.84, 0.82);
  cabinShape.lineTo(0.12, 1.2);
  cabinShape.lineTo(-0.82, 1.22);
  cabinShape.lineTo(-1.42, 0.8);
  cabinShape.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.4,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  cabinGeo.translate(0, 0, -0.7);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.y = 0.01;
  group.add(cabin);

  // Gloss roof panel + twin shark-fin roof strakes
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.86), bodyMat);
  roofCap.position.set(0, 1.27, 0.18);
  group.add(roofCap);

  [-0.64, 0.64].forEach((px) => {
    // Sleek A-pillars framing windshield
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.075), bodyMat);
    aPillar.position.set(px, 1.07, -0.52);
    aPillar.rotation.x = 0.72;
    aPillar.rotation.z = px < 0 ? -0.18 : 0.18;
    // Fastback C-pillar buttresses
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.38), bodyMat);
    buttress.position.set(px * 0.94, 1.04, 1.05);
    buttress.rotation.x = -0.24;
    group.add(aPillar, buttress);
  });

  // Rear engine bay deck with slatted louvers + red engine cover accent
  const engineBay = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 1.15), accentDarkMat);
  engineBay.position.set(0, 0.94, 1.36);
  engineBay.rotation.x = 0.11;
  group.add(engineBay);

  for (let i = 0; i < 6; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.025, 0.095), carbonMat);
    louver.position.set(0, 0.99 - i * 0.02, 0.96 + i * 0.17);
    louver.rotation.x = 0.18;
    group.add(louver);
  }

  // ── 5. Carbon Fiber Aero Kit (Splitter, Skirts, Diffuser, GT Wing) ────────
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.065, 0.58), carbonMat);
  splitter.position.set(0, 0.19, -2.32);
  group.add(splitter);
  [-1.08, 1.08].forEach((ex) => {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.34), carbonMat);
    canard.position.set(ex, 0.26, -2.36);
    group.add(canard);
  });

  [-1.06, 1.06].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 2.75), carbonMat);
    skirt.position.set(sx, 0.2, 0.02);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.38), carbonMat);
    fin.position.set(sx * 1.04, 0.29, 0.85);
    group.add(skirt, fin);
  });

  // Rear diffuser housing + 4 vertical aero strakes
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.24, 0.3), carbonMat);
  diffuser.position.set(0, 0.29, 2.38);
  group.add(diffuser);
  [-0.42, -0.14, 0.14, 0.42].forEach((dx) => {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.36), accentDarkMat);
    strake.position.set(dx, 0.28, 2.41);
    group.add(strake);
  });

  // Swan-neck carbon GT wing + endplates
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.055, 0.36), carbonMat);
  wingBlade.position.set(0, 1.16, 2.18);
  wingBlade.rotation.x = 0.08;
  group.add(wingBlade);
  [-1.05, 1.05].forEach((wx) => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.46), bodyMat);
    endplate.position.set(wx, 1.13, 2.18);
    group.add(endplate);
  });
  [-0.56, 0.56].forEach((px) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.18), carbonMat);
    pylon.position.set(px, 0.99, 2.08);
    pylon.rotation.x = 0.22;
    group.add(pylon);
  });

  // Sculpted carbon side mirrors on dual stalks
  [-1.05, 1.05].forEach((mx) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.06), accentDarkMat);
    stalk.position.set(mx * 0.92, 0.87, -0.78);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.15), carbonMat);
    cap.position.set(mx * 1.03, 0.91, -0.76);
    group.add(stalk, cap);
  });

  // ── 6. Front Fascia: Honeycomb Grille & Recessed Dual-Projector Headlights ─
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 0.08), grilleMat);
  frontGrille.position.set(0, 0.34, -2.47);
  group.add(frontGrille);

  [-0.72, 0.72].forEach((hx) => {
    // Dark recessed headlight housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.18), accentDarkMat);
    housing.position.set(hx, 0.58, -2.38);
    housing.rotation.y = hx < 0 ? 0.18 : -0.18;
    // Dual glowing projector bulbs inside housing
    [-0.12, 0.12].forEach((po) => {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), headlightMat);
      lens.position.set(hx + po, 0.585, -2.44);
      group.add(lens);
    });
    // Crisp DRL LED blade signature
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.06), drlMat);
    drl.position.set(hx, 0.535, -2.47);
    drl.rotation.y = hx < 0 ? 0.18 : -0.18;
    // Amber corner marker
    const amber = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.04), amberMat);
    amber.position.set(hx + (hx < 0 ? -0.3 : 0.3), 0.42, -2.3);
    group.add(housing, drl, amber);
  });

  // Volumetric headlight cones projecting onto wet road
  const coneGeo = new THREE.ConeGeometry(1.85, 13.0, 20, 1, true);
  coneGeo.translate(0, -6.5, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffecd0,
    transparent: true,
    opacity: 0.085,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  [-0.72, 0.72].forEach((cx) => {
    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(cx, 0.56, -2.48);
    beam.rotation.x = -0.055;
    group.add(beam);
  });

  // ── 7. Rear Fascia: Recessed Taillight Cove, Plate & Quad Titanium Exhaust ─
  const rearCove = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.2, 0.12), accentDarkMat);
  rearCove.position.set(0, 0.69, 2.45);
  group.add(rearCove);

  // Twin horizontal LED signature taillights + continuous center accent bar
  [-0.64, 0.64].forEach((tx) => {
    const upperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.042, 0.06), tailGlow);
    upperBlade.position.set(tx, 0.725, 2.5);
    const lowerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.06), tailGlow);
    lowerBlade.position.set(tx, 0.655, 2.5);
    group.add(upperBlade, lowerBlade);
  });
  const centerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.05), tailGlow);
  centerStrip.position.set(0, 0.725, 2.49);
  group.add(centerStrip);

  // Illuminated Rear License Plate
  const activePlateTex = plateTexOverride || textures?.plateVice;
  const plateMat = new THREE.MeshBasicMaterial({
    color: activePlateTex ? 0xffffff : 0xebe6f0,
    map: activePlateTex,
  });
  const plateRear = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.21, 0.03), plateMat);
  plateRear.position.set(0, 0.48, 2.48);
  group.add(plateRear);

  // Quad chrome/titanium exhaust tips with dark inner bores
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  [-0.78, -0.58, 0.58, 0.78].forEach((ex) => {
    const outerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.24, 16), chromeMat);
    outerPipe.rotation.x = Math.PI / 2;
    outerPipe.position.set(ex, 0.29, 2.44);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.25, 14), boreMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(ex, 0.29, 2.45);
    group.add(outerPipe, bore);
  });

  // Single centered wide headlight SpotLight on hero car (half the shader cost of dual lights)
  let headlightLeft: THREE.SpotLight | undefined;
  let headlightRight: THREE.SpotLight | undefined;
  if (addDynamicLights) {
    headlightLeft = new THREE.SpotLight(0xffe8c7, 36, 52, Math.PI / 4.6, 0.62, 1.4);
    headlightLeft.position.set(0, 0.72, -2.42);
    headlightLeft.target.position.set(0, 0.0, -30);
    group.add(headlightLeft, headlightLeft.target);
  }

  if (underglowHex !== undefined) {
    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 3.9),
      new THREE.MeshBasicMaterial({
        color: underglowHex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.035;
    group.add(underglow);
  }

  // ── 8. Detailed Wheels, Tires, Rotors & Fixed Brake Calipers ──────────────
  const wheels: THREE.Object3D[] = [];
  const wheelSpecs: Array<{ x: number; y: number; z: number; r: number; w: number; left: boolean }> = [
    { x: -0.95, y: 0.365, z: -1.44, r: 0.365, w: 0.28, left: true },
    { x: 0.95, y: 0.365, z: -1.44, r: 0.365, w: 0.28, left: false },
    { x: -0.99, y: 0.385, z: 1.44, r: 0.385, w: 0.34, left: true },
    { x: 0.99, y: 0.385, z: 1.44, r: 0.385, w: 0.34, left: false },
  ];
  const fallbackTex = new THREE.Texture();
  wheelSpecs.forEach((ws) => {
    const { root, spinner } = createDetailedWheelAssembly({
      radius: ws.r,
      width: ws.w,
      tireTex: textures?.tireTread ?? fallbackTex,
      rotorTex: textures?.brakeRotor ?? fallbackTex,
      rimColorHex: 0xdce1eb,
      caliperColorHex: caliperHex,
      isLeftSide: ws.left,
      spokePairs: 5,
    });
    root.position.set(ws.x, ws.y, ws.z);
    group.add(root);
    wheels.push(spinner);
  });

  return { group, wheels, tailGlow, headlightLeft, headlightRight };
}

export function createPoliceCruiser(
  contactShadowTex: THREE.Texture,
  textures?: ProceduralTextureSet,
): PoliceCruiserHandle {
  const group = new THREE.Group();

  const bodyBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e18,
    metalness: 0.82,
    roughness: 0.2,
  });
  const doorWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf5,
    metalness: 0.28,
    roughness: 0.24,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x070a14,
    metalness: 0.36,
    roughness: 0.06,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e222f,
    metalness: 0.82,
    roughness: 0.38,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: textures ? 0xffffff : 0x08090e,
    map: textures?.grilleMesh,
    metalness: 0.6,
    roughness: 0.45,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 6.2),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // Sculpted American muscle-sedan Interceptor profile (facing -Z)
  const sedanProfile = new THREE.Shape();
  sedanProfile.moveTo(-2.36, 0.28);
  sedanProfile.lineTo(2.38, 0.28);
  sedanProfile.lineTo(2.44, 0.66);
  sedanProfile.lineTo(2.32, 0.92);
  sedanProfile.lineTo(1.52, 0.98);
  sedanProfile.lineTo(0.88, 1.44);
  sedanProfile.lineTo(-0.56, 1.44);
  sedanProfile.lineTo(-1.12, 0.96);
  sedanProfile.lineTo(-2.22, 0.84);
  sedanProfile.lineTo(-2.46, 0.54);
  sedanProfile.closePath();

  const sedanGeo = new THREE.ExtrudeGeometry(sedanProfile, {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  sedanGeo.translate(0, 0, -0.92);
  sedanGeo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(sedanGeo, bodyBlackMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Iconic white patrol doors & roof wrap
  const whiteDoors = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 1.82), doorWhiteMat);
  whiteDoors.position.set(0, 0.64, 0.14);
  const whiteRoof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 1.54), doorWhiteMat);
  whiteRoof.position.set(0, 1.46, 0.16);
  group.add(whiteDoors, whiteRoof);

  // Tinted windshield, rear glass, and side glass greenhouse
  const windShield = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.72), glassMat);
  windShield.position.set(0, 1.22, -0.86);
  windShield.rotation.x = -0.8;
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.66), glassMat);
  rearGlass.position.set(0, 1.23, 1.18);
  rearGlass.rotation.x = 0.86;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.36, 1.62), glassMat);
  sideGlass.position.set(0, 1.2, 0.16);
  group.add(windShield, rearGlass, sideGlass);

  // Hood power scoop bulge
  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.1), bodyBlackMat);
  hoodBulge.position.set(0, 0.94, -1.62);
  hoodBulge.rotation.x = -0.07;
  group.add(hoodBulge);

  // Heavy-duty steel push-bar with uprights & wraparound guards
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 0.56, -2.56);
  [-0.42, 0.42].forEach((ux) => {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.14), steelMat);
    upright.position.x = ux;
    barGroup.add(upright);
  });
  [0.2, 0.0, -0.18].forEach((hy) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.08), steelMat);
    cross.position.set(0, hy, -0.05);
    barGroup.add(cross);
  });
  group.add(barGroup);

  // Front grille + recessed headlights + dual grille LED strobes
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 0.08), grilleMat);
  frontGrille.position.set(0, 0.62, -2.47);
  group.add(frontGrille);

  const hlMat = new THREE.MeshBasicMaterial({ color: 0xecf6ff });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
  [-0.74, 0.74].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), hlMat);
    hl.position.set(hx, 0.68, -2.45);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.08), tlMat);
    tl.position.set(hx * 0.9, 0.76, 2.46);
    // Side mirror
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), bodyBlackMat);
    mirror.position.set(hx * 1.44, 0.99, -0.68);
    group.add(hl, tl, mirror);
  });

  // Trunk decklid lip spoiler + rear VCPD plate + twin whip antennas
  const lipSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.18), bodyBlackMat);
  lipSpoiler.position.set(0, 0.96, 2.34);
  group.add(lipSpoiler);

  const plateMat = new THREE.MeshBasicMaterial({
    color: textures ? 0xffffff : 0xd9e0ed,
    map: textures?.platePolice,
  });
  const plateRear = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.03), plateMat);
  plateRear.position.set(0, 0.56, 2.46);
  group.add(plateRear);

  [-0.4, 0.4].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.78, 6), steelMat);
    ant.position.set(ax, 1.32, 1.98);
    ant.rotation.x = 0.14;
    group.add(ant);
  });

  // Low-profile aerodynamic roof lightbar with clear takedown center
  const redBarMat = new THREE.MeshBasicMaterial({ color: 0xff1f48 });
  const blueBarMat = new THREE.MeshBasicMaterial({ color: 0x1e88ff });
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.28), steelMat);
  barBase.position.set(0, 1.54, 0.04);
  const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.24), redBarMat);
  redBar.position.set(-0.42, 1.6, 0.04);
  const centerPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.24), hlMat);
  centerPod.position.set(0, 1.6, 0.04);
  const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.24), blueBarMat);
  blueBar.position.set(0.42, 1.6, 0.04);
  group.add(barBase, redBar, centerPod, blueBar);

  // Dummy unattached PointLights replaced at scene level by 2 shared pursuit strobes to avoid shader bloat
  const redLight = new THREE.PointLight(0xff1e45, 0, 1, 2);
  const blueLight = new THREE.PointLight(0x1f82ff, 0, 1, 2);

  // Volumetric cruiser headlight cones
  const coneGeo = new THREE.ConeGeometry(1.6, 10.5, 16, 1, true);
  coneGeo.translate(0, -5.25, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xd9ecff,
    transparent: true,
    opacity: 0.075,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  [-0.72, 0.72].forEach((cx) => {
    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(cx, 0.65, -2.48);
    beam.rotation.x = -0.05;
    group.add(beam);
  });

  // Detailed Interceptor wheels & rotors
  const wheels: THREE.Object3D[] = [];
  const fallbackTex = new THREE.Texture();
  [
    { x: -0.96, y: 0.365, z: -1.44, left: true },
    { x: 0.96, y: 0.365, z: -1.44, left: false },
    { x: -0.96, y: 0.365, z: 1.44, left: true },
    { x: 0.96, y: 0.365, z: 1.44, left: false },
  ].forEach((ws) => {
    const { root, spinner } = createDetailedWheelAssembly({
      radius: 0.365,
      width: 0.27,
      tireTex: textures?.tireTread ?? fallbackTex,
      rotorTex: textures?.brakeRotor ?? fallbackTex,
      rimColorHex: 0x3b404f,
      caliperColorHex: 0xb6beca,
      isLeftSide: ws.left,
      spokePairs: 5,
    });
    root.position.set(ws.x, ws.y, ws.z);
    group.add(root);
    wheels.push(spinner);
  });

  return { group, wheels, redBarMat, blueBarMat, redLight, blueLight };
}

export function createSimpleTrafficCar(
  colorHex: number,
  variant: 'sedan' | 'coupe' | 'suv' = 'sedan',
  textures?: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.78,
    roughness: 0.22,
  });
  const glassMat = _sharedTrafficGlassMat;
  const tireMat = _sharedTrafficTireMat;
  const rimMat = _sharedTrafficRimMat;
  const trimMat = _sharedTrafficTrimMat;

  // Sculpted silhouette per body style (facing -Z)
  const prof = new THREE.Shape();
  if (variant === 'suv') {
    prof.moveTo(-2.28, 0.34);
    prof.lineTo(2.26, 0.34);
    prof.lineTo(2.3, 1.05);
    prof.lineTo(2.05, 1.72);
    prof.lineTo(-0.78, 1.72);
    prof.lineTo(-1.32, 1.12);
    prof.lineTo(-2.26, 0.96);
    prof.lineTo(-2.34, 0.56);
    prof.closePath();
  } else if (variant === 'coupe') {
    prof.moveTo(-2.26, 0.24);
    prof.lineTo(2.24, 0.24);
    prof.lineTo(2.3, 0.78);
    prof.lineTo(1.52, 0.9);
    prof.lineTo(0.42, 1.28);
    prof.lineTo(-0.72, 1.28);
    prof.lineTo(-1.26, 0.86);
    prof.lineTo(-2.28, 0.64);
    prof.closePath();
  } else {
    prof.moveTo(-2.24, 0.28);
    prof.lineTo(2.22, 0.28);
    prof.lineTo(2.28, 0.82);
    prof.lineTo(1.48, 0.92);
    prof.lineTo(0.76, 1.38);
    prof.lineTo(-0.62, 1.38);
    prof.lineTo(-1.16, 0.9);
    prof.lineTo(-2.26, 0.7);
    prof.closePath();
  }

  const extrudeGeo = new THREE.ExtrudeGeometry(prof, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  extrudeGeo.translate(0, 0, -0.88);
  extrudeGeo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(extrudeGeo, bodyMat);
  g.add(body);

  // Dark greenhouse glazing inset
  const glassH = variant === 'suv' ? 0.52 : 0.34;
  const glassY = variant === 'suv' ? 1.4 : variant === 'coupe' ? 1.07 : 1.15;
  const glassL = variant === 'suv' ? 2.55 : 1.65;
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(1.86, glassH, glassL), glassMat);
  glassBox.position.set(0, glassY, variant === 'suv' ? 0.58 : 0.14);
  g.add(glassBox);

  // Side mirrors
  [-0.99, 0.99].forEach((mx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), bodyMat);
    m.position.set(mx, variant === 'suv' ? 1.12 : 0.9, -0.78);
    g.add(m);
  });

  // Recessed headlights & dual LED taillights
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff0cf });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });
  const ly = variant === 'suv' ? 0.86 : 0.68;
  [-0.68, 0.68].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.11, 0.07), hlMat);
    hl.position.set(lx, ly, -2.32);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.07), tlMat);
    tl.position.set(lx, ly + 0.04, 2.3);
    g.add(hl, tl);
  });

  // Lower grille bar & plate
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.06), trimMat);
  grille.position.set(0, 0.48, -2.33);
  g.add(grille);

  if (textures?.plateVice) {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.18, 0.03),
      new THREE.MeshBasicMaterial({ map: textures.plateVice }),
    );
    plate.position.set(0, 0.48, 2.3);
    g.add(plate);
  }

  // Grounded wheels (tires + alloy rims)
  const wR = variant === 'suv' ? 0.41 : 0.35;
  const wGeo = new THREE.CylinderGeometry(wR, wR, 0.24, 18);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(wR * 0.66, wR * 0.66, 0.26, 14);
  rGeo.rotateZ(Math.PI / 2);
  [
    [-0.9, wR, -1.38],
    [0.9, wR, -1.38],
    [-0.9, wR, 1.38],
    [0.9, wR, 1.38],
  ].forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, rimMat));
    g.add(wg);
  });

  return g;
}

export function createPalmTree(
  height = 11,
  lean = 0.9,
  seed = 0,
  textures?: ProceduralTextureSet,
): PalmHandle {
  const group = new THREE.Group();

  if (!_sharedPalmTrunkMat || _sharedPalmTexturesRef !== textures) {
    _sharedPalmTexturesRef = textures;
    _sharedPalmTrunkMat = new THREE.MeshStandardMaterial({
      color: textures ? 0xd2c4b4 : 0x4b4037,
      map: textures?.palmBark,
      roughness: 0.94,
      metalness: 0.02,
    });
    _sharedPalmFrondMat = new THREE.MeshStandardMaterial({
      color: textures ? 0xadbda8 : 0x1e3824,
      map: textures?.palmFrond,
      alphaTest: textures ? 0.35 : 0,
      roughness: 0.68,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
  }
  if (!_sharedPalmFrondGeo) {
    const fg = new THREE.PlaneGeometry(1.75, 4.4, 2, 6);
    fg.translate(0, 2.2, 0);
    const fPos = fg.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const fx = fPos.getX(i);
      const fy = fPos.getY(i);
      const u = Math.max(0, Math.min(1, fy / 4.4));
      fPos.setZ(i, -Math.pow(u, 1.65) * 1.95 - Math.abs(fx) * 0.28);
    }
    fPos.needsUpdate = true;
    fg.computeVertexNormals();
    fg.computeBoundingSphere();
    _sharedPalmFrondGeo = fg;
  }

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.42, height * 0.33, 0),
    new THREE.Vector3(lean * 0.92, height * 0.72, lean * 0.22),
    new THREE.Vector3(lean * 0.78, height, lean * 0.34),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 10, 0.24, 7, false);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i);
    const t = Math.max(0, Math.min(1, py / height));
    const taper = 1.28 - t * 0.56;
    const center = curve.getPoint(t);
    tPos.setX(i, center.x + (tPos.getX(i) - center.x) * taper);
    tPos.setZ(i, center.z + (tPos.getZ(i) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, _sharedPalmTrunkMat);
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(lean * 0.78, height, lean * 0.34);

  // Single instanced mesh for all 12 fronds (12x fewer draw calls per palm!)
  const frondInstances = new THREE.InstancedMesh(_sharedPalmFrondGeo, _sharedPalmFrondMat!, 12);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  for (let i = 0; i < 7; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(1.18 + (i % 2) * 0.14, (i / 7) * Math.PI * 2 + seed * 0.7, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    frondInstances.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 5; i++) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0.62 + (i % 2) * 0.14, (i / 5) * Math.PI * 2 + seed * 0.7 + 0.45, 0);
    dummy.scale.setScalar(0.86);
    dummy.updateMatrix();
    frondInstances.setMatrixAt(7 + i, dummy.matrix);
  }
  frondInstances.instanceMatrix.needsUpdate = true;
  crown.add(frondInstances);

  // Compact coconut cluster (single low-poly sphere)
  const nut = new THREE.Mesh(_sharedCoconutGeo, _sharedCoconutMat);
  nut.position.set(0, -0.2, 0);
  crown.add(nut);

  group.add(crown);

  return { group, crown, phase: seed };
}

export function createHelicopter(): HelicopterHandle {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x161a24,
    metalness: 0.76,
    roughness: 0.26,
    clearcoat: 0.85,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde6,
    metalness: 0.25,
    roughness: 0.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1322,
    metalness: 0.3,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x5c6475,
    metalness: 0.88,
    roughness: 0.28,
  });

  // Sculpted teardrop Bell-style fuselage silhouette
  const fuseShape = new THREE.Shape();
  fuseShape.moveTo(-2.75, -0.35);
  fuseShape.quadraticCurveTo(-2.85, 0.35, -1.6, 0.82);
  fuseShape.lineTo(0.85, 0.92);
  fuseShape.quadraticCurveTo(2.1, 0.78, 2.35, 0.1);
  fuseShape.lineTo(1.7, -0.68);
  fuseShape.lineTo(-1.85, -0.78);
  fuseShape.quadraticCurveTo(-2.65, -0.72, -2.75, -0.35);
  const fuseGeo = new THREE.ExtrudeGeometry(fuseShape, {
    depth: 1.75,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.16,
    bevelSegments: 4,
  });
  fuseGeo.translate(0, 0, -0.875);
  fuseGeo.rotateY(-Math.PI / 2);
  group.add(new THREE.Mesh(fuseGeo, hullMat));

  // Police white side cheatline
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 2.8), stripeMat);
  stripe.position.set(0, -0.18, 0.0);
  group.add(stripe);

  // Curved wraparound cockpit canopy dome
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    glassMat,
  );
  canopy.scale.set(0.92, 0.84, 1.32);
  canopy.position.set(0, -0.14, -1.85);
  canopy.rotation.x = 0.26;
  group.add(canopy);

  // Twin turbine intake cowling on top
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.8, 12), hullMat);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.set(0, 1.02, 0.35);
  group.add(cowl);

  // Tapered cylindrical tail boom + horizontal elevator + vertical fin
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 5.4, 12), hullMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.36, 4.4);
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.56), hullMat);
  hStab.position.set(0, 0.38, 6.2);
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.95, 0.92), hullMat);
  vFin.position.set(0, 0.95, 6.9);
  vFin.rotation.x = -0.22;
  group.add(tailBoom, hStab, vFin);

  // Under-nose FLIR thermal gimbal turret & searchlight pod
  const flir = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), metalMat);
  flir.position.set(0, -0.82, -2.55);
  const lampLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xf4f9ff }),
  );
  lampLens.position.set(0, -0.88, -2.76);
  group.add(flir, lampLens);

  // Detailed curved landing skids
  [-1.12, 1.12].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 5.0, 10), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.28, -0.2);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.92, 8), metalMat);
    strutF.position.set(sx * 0.82, -0.92, -1.15);
    strutF.rotation.z = sx < 0 ? 0.38 : -0.38;
    const strutR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.92, 8), metalMat);
    strutR.position.set(sx * 0.82, -0.92, 1.05);
    strutR.rotation.z = sx < 0 ? 0.38 : -0.38;
    group.add(skid, strutF, strutR);
  });

  // Main rotor mast + 4 tapered blades + motion-blur rotor disc
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.48, 0.0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 12), metalMat);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.04, 0.28), hullMat);
    blade.position.x = 3.05;
    const piv = new THREE.Group();
    piv.rotation.y = (i * Math.PI) / 2;
    piv.add(blade);
    mainRotor.add(piv);
  }
  const blurDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 6.0, 32),
    new THREE.MeshBasicMaterial({
      color: 0x8ea0ba,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  blurDisc.rotation.x = -Math.PI / 2;
  blurDisc.position.y = 0.02;
  mainRotor.add(blurDisc);
  group.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.24, 0.95, 7.05);
  tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.0, 0.15), metalMat));
  group.add(tailRotor);

  // Aviation nav strobes
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b44 }));
  navL.position.set(-1.16, -0.15, -0.8);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0x26e89b }));
  navR.position.set(1.16, -0.15, -0.8);
  group.add(navL, navR);

  // Volumetric searchlight cone
  const beamGeo = new THREE.ConeGeometry(8.2, 60, 24, 1, true);
  beamGeo.translate(0, -30, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xdceeff,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(0, -0.86, -2.7);
  group.add(beamMesh);

  const searchlightTarget = new THREE.Object3D();
  searchlightTarget.position.set(0, -40, -14);
  group.add(searchlightTarget);

  return { group, mainRotor, tailRotor, searchlightTarget, beamMesh };
}

export function createFerrisWheel(): FerrisWheelHandle {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x262c3b,
    metalness: 0.9,
    roughness: 0.28,
  });
  const rimLedMat = new THREE.MeshBasicMaterial({ color: 0xf4f0ff });
  const warmCabinMat = new THREE.MeshStandardMaterial({
    color: 0x1b202e,
    emissive: 0xffd0a1,
    emissiveIntensity: 0.55,
    metalness: 0.7,
    roughness: 0.22,
  });
  const accentRingMat = new THREE.MeshBasicMaterial({ color: 0x8ad8f0 });

  const radius = 26;
  const centerY = 30;

  // Heavy structural twin A-frame trusses
  [-1, 1].forEach((side) => {
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 36.5, 10), steelMat);
    legA.position.set(-10, 15, side * 4.2);
    legA.rotation.z = -0.31;
    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 36.5, 10), steelMat);
    legB.position.set(10, 15, side * 4.2);
    legB.rotation.z = 0.31;
    group.add(legA, legB);
  });

  const wheelRim = new THREE.Group();
  wheelRim.position.set(0, centerY, 0);

  // Twin parallel architectural steel rims with subtle illuminated LED trim
  [-1.1, 1.1].forEach((rz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.34, 10, 56), steelMat);
    rim.position.z = rz;
    wheelRim.add(rim);
  });
  const innerHubRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.74, 0.22, 8, 48), steelMat);
  const accentRim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.55, 0.11, 6, 56), accentRingMat);
  wheelRim.add(innerHubRing, accentRim);

  // Fine steel spoke cables & elliptical passenger capsules
  const spokeCount = 24;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, radius * 2, 6), steelMat);
    cable.rotation.z = a;
    wheelRim.add(cable);

    // Tiny rim architectural LED node
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), rimLedMat);
    node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 1.25);
    wheelRim.add(node);

    if (i % 2 === 0) {
      const capsule = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), warmCabinMat);
      capsule.scale.set(1.15, 0.88, 1.25);
      capsule.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      wheelRim.add(capsule);
    }
  }

  group.add(wheelRim);
  return { group, wheelRim };
}

export function createSpeedboat(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ebf2,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const darkStripeMat = new THREE.MeshStandardMaterial({ color: 0x162133, roughness: 0.28, metalness: 0.4 });
  const teakMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1324, roughness: 0.06, clearcoat: 1.0 });

  // Tapered offshore V-hull profile extruded vertically then rotated
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -6.8);
  hullShape.quadraticCurveTo(1.55, -2.5, 1.48, 3.6);
  hullShape.lineTo(1.32, 4.9);
  hullShape.lineTo(-1.32, 4.9);
  hullShape.lineTo(-1.48, 3.6);
  hullShape.quadraticCurveTo(-1.55, -2.5, 0, -6.8);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.15, 0);
  g.add(new THREE.Mesh(hullGeo, hullMat));

  // Teak aft deck & sun pad
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 4.2), teakMat);
  deck.position.set(0, 0.96, 2.2);
  // Dark hull sheer stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.2, 7.6), darkStripeMat);
  stripe.position.set(0, 0.56, 0.6);
  // Sculpted wraparound cockpit windscreen & radar arch
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 1.8), glassMat);
  wind.position.set(0, 1.24, -0.9);
  wind.rotation.x = 0.28;
  const arch = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 0.36), hullMat);
  arch.position.set(0, 1.62, 1.15);
  // Subtle warm cabin glow + port/starboard nav dots
  const cabinGlow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd5a6 }));
  cabinGlow.position.set(0, 1.02, -0.02);
  // Feathered translucent wake ribbon
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 22),
    new THREE.MeshBasicMaterial({
      color: 0xaad8ee,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.08, 15.2);

  g.add(deck, stripe, wind, arch, cabinGlow, wake);
  return g;
}

export function createLifeguardTower(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b3533, roughness: 0.9 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x5c8fa3, roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x101826, roughness: 0.15, metalness: 0.3 });

  // Stilts
  [
    [-1.4, -1.4],
    [1.4, -1.4],
    [-1.4, 1.4],
    [1.4, 1.4],
  ].forEach(([sx, sz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), woodMat);
    leg.position.set(sx, 1.6, sz);
    g.add(leg);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 4.2), woodMat);
  deck.position.y = 3.2;
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 2.4), boothMat);
  booth.position.y = 4.45;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.72, 2.48), glassMat);
  winBand.position.y = 4.82;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.15, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 6.15;
  g.add(deck, booth, winBand, roof);
  return g;
}

export function createArtDecoBuilding(
  width: number,
  height: number,
  depth: number,
  wallHex: number,
  windowTex: THREE.Texture,
  neonHex: number,
  signTex?: THREE.Texture,
  verticalSign = false,
  stuccoTex?: THREE.Texture,
  castShadow = true,
): THREE.Group {
  const g = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    map: windowTex,
    emissive: 0xffffff,
    emissiveMap: windowTex,
    emissiveIntensity: 0.48,
    roughness: 0.58,
    metalness: 0.28,
  });
  if (!_sharedBuildingConcreteMat || _sharedBuildingStuccoRef !== stuccoTex) {
    _sharedBuildingStuccoRef = stuccoTex;
    _sharedBuildingConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x3b3540,
      map: stuccoTex,
      roughness: 0.78,
      metalness: 0.08,
    });
  }
  const concreteMat = _sharedBuildingConcreteMat;
  const trimMat = _sharedBuildingTrimMat;
  const accentMat = new THREE.MeshBasicMaterial({ color: neonHex });

  // Main tower volume
  const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  tower.position.y = height / 2;
  tower.castShadow = castShadow;
  tower.receiveShadow = castShadow;
  g.add(tower);

  // Subtle vertical structural corner pilasters (gives real architectural depth)
  [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [-width / 2, depth / 2],
    [width / 2, depth / 2],
  ].forEach(([px, pz]) => {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.95, height, 0.95), concreteMat);
    pilaster.position.set(px, height / 2, pz);
    g.add(pilaster);
  });

  // Stepped Art Deco mechanical penthouse & rooftop cornice
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.9, depth + 0.55), concreteMat);
  parapet.position.y = height + 0.35;
  g.add(parapet);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, Math.max(2.6, height * 0.12), depth * 0.68), trimMat);
  crown.position.y = height + Math.max(1.3, height * 0.06);
  g.add(crown);

  // Ground-floor recessed lobby canopy overhang
  const awning = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.42, depth + 1.4), trimMat);
  awning.position.y = 5.1;
  g.add(awning);

  // Delicate architectural LED cove line (not bulky neon bars!)
  const coveTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.62, 0.12, depth + 0.62), accentMat);
  coveTop.position.y = height + 0.04;
  const coveAwning = new THREE.Mesh(new THREE.BoxGeometry(width + 1.26, 0.09, depth + 1.46), accentMat);
  coveAwning.position.y = 5.26;
  g.add(coveTop, coveAwning);

  // Rooftop aircraft warning beacon on taller towers
  if (height > 44) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 6.5, 6), trimMat);
    spire.position.set(0, height + Math.max(2.6, height * 0.12) + 3.25, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b3c }));
    beacon.position.set(0, height + Math.max(2.6, height * 0.12) + 6.6, 0);
    g.add(spire, beacon);
  }

  if (signTex) {
    const signGeo = verticalSign ? new THREE.PlaneGeometry(3.2, 10.8) : new THREE.PlaneGeometry(9.2, 4.3);
    const signMat = new THREE.MeshBasicMaterial({
      map: signTex,
      side: THREE.DoubleSide,
    });
    const sign = new THREE.Mesh(signGeo, signMat);
    if (verticalSign) {
      sign.position.set(width / 2 + 0.72, Math.min(height * 0.62, 18), 0);
      sign.rotation.y = Math.PI / 2;
    } else {
      sign.position.set(0, 8.0, depth / 2 + 0.52);
    }
    g.add(sign);
  }

  return g;
}
