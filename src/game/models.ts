import * as THREE from 'three';
import {
  createBannerTexture,
  createBoostPadTexture,
  createCheckerTexture,
  createContactShadowTexture,
  createDecalTexture,
  createFaceTexture,
  createGroundTexture,
  createPowerUpBoxTexture,
  createRoadTexture,
} from './textures';
import { TrackData, getTrackWorldPoint, sampleTrackAt } from './trackMath';
import { PlayerCustomization } from './types';

export interface KartRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  driverGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheels: THREE.Object3D[];
  bubbleMesh: THREE.Mesh;
  boostFlames: THREE.Mesh[];
  dispose: () => void;
}

const sharedContactShadow = createContactShadowTexture();

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Composite multi-part procedural toy kart + customizable racer character.
 * Facing +Z in local coordinates, bottom-center grounded at y = 0.
 */
export function buildKartRig(
  custom: PlayerCustomization,
  options?: { castShadow?: boolean },
): KartRig {
  const castShadow = options?.castShadow ?? true;
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(custom.kartPrimary),
      roughness: 0.25,
      metalness: 0.12,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
  );
  const secondaryMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(custom.kartSecondary),
      roughness: 0.35,
      metalness: 0.18,
    }),
  );
  const decalTex = track(createDecalTexture(custom.decal, custom.kartPrimary, custom.kartSecondary));
  const hoodMat = track(
    new THREE.MeshPhysicalMaterial({
      map: decalTex,
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.55,
    }),
  );
  const chassisDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.2 }),
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 }),
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88, metalness: 0.04 }),
  );

  // Soft contact shadow grounded flush at y = 0.02
  const shadowGeo = track(new THREE.PlaneGeometry(3.4, 4.4));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: sharedContactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // 1. Primary chassis silhouette — varies distinctly by kart style
  const floorGeo = track(new THREE.BoxGeometry(1.75, 0.28, 2.75));
  const floorMesh = new THREE.Mesh(floorGeo, chassisDarkMat);
  floorMesh.position.y = 0.52;
  floorMesh.castShadow = castShadow;
  bodyGroup.add(floorMesh);

  if (custom.kartStyle === 'cosmic_cruiser') {
    const podGeo = track(new THREE.CapsuleGeometry(0.76, 1.5, 8, 16));
    const pod = new THREE.Mesh(podGeo, primaryMat);
    pod.rotation.x = Math.PI / 2;
    pod.scale.set(1.15, 0.65, 1.0);
    pod.position.set(0, 0.72, 0.1);
    pod.castShadow = castShadow;
    bodyGroup.add(pod);
  } else if (custom.kartStyle === 'street_sprinter') {
    const shape = roundedRectShape(1.9, 2.85, 0.35);
    const hullGeo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.08,
        bevelSegments: 2,
      }),
    );
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, primaryMat);
    hull.position.set(0, 0.92, 0);
    hull.castShadow = castShadow;
    bodyGroup.add(hull);
  } else if (custom.kartStyle === 'jungle_hopper') {
    const bodyGeo = track(new THREE.BoxGeometry(1.95, 0.62, 2.55));
    const hull = new THREE.Mesh(bodyGeo, primaryMat);
    hull.position.set(0, 0.85, -0.05);
    hull.castShadow = castShadow;
    bodyGroup.add(hull);

    // Roll cage bars
    const barGeo = track(new THREE.TorusGeometry(0.76, 0.07, 8, 16, Math.PI));
    const bar = new THREE.Mesh(barGeo, secondaryMat);
    bar.position.set(0, 1.1, -0.35);
    bodyGroup.add(bar);
  } else {
    // turbo_buggy (default wide bouncy toy racer)
    const shape = roundedRectShape(1.82, 2.5, 0.42);
    const bodyGeo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.1,
        bevelSegments: 2,
      }),
    );
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, primaryMat);
    body.position.set(0, 0.98, 0.02);
    body.castShadow = castShadow;
    bodyGroup.add(body);
  }

  // Hood decal panel
  const hoodGeo = track(new THREE.BoxGeometry(1.12, 0.14, 0.92));
  const hood = new THREE.Mesh(hoodGeo, hoodMat);
  hood.position.set(0, 0.98, 0.82);
  hood.rotation.x = 0.18;
  bodyGroup.add(hood);

  // Side bumpers (secondary color)
  const sidePodGeo = track(new THREE.BoxGeometry(0.32, 0.34, 1.55));
  const leftPod = new THREE.Mesh(sidePodGeo, secondaryMat);
  leftPod.position.set(-1.02, 0.66, 0);
  const rightPod = new THREE.Mesh(sidePodGeo, secondaryMat);
  rightPod.position.set(1.02, 0.66, 0);
  bodyGroup.add(leftPod, rightPod);

  // Front rounded bumper + glowing toy headlights
  const bumperGeo = track(new THREE.CapsuleGeometry(0.16, 1.55, 6, 12));
  const bumper = new THREE.Mesh(bumperGeo, secondaryMat);
  bumper.rotation.z = Math.PI / 2;
  bumper.position.set(0, 0.54, 1.48);
  bodyGroup.add(bumper);

  const headlightGeo = track(new THREE.SphereGeometry(0.16, 12, 12));
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe69c,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    }),
  );
  const hlLeft = new THREE.Mesh(headlightGeo, headlightMat);
  hlLeft.position.set(-0.62, 0.88, 1.32);
  const hlRight = new THREE.Mesh(headlightGeo, headlightMat);
  hlRight.position.set(0.62, 0.88, 1.32);
  bodyGroup.add(hlLeft, hlRight);

  // Rear seat backrest
  const seatGeo = track(new THREE.BoxGeometry(0.95, 0.65, 0.24));
  const seat = new THREE.Mesh(seatGeo, chassisDarkMat);
  seat.position.set(0, 1.24, -0.56);
  seat.rotation.x = -0.18;
  bodyGroup.add(seat);

  // Spoiler styles
  if (custom.spoiler === 'wing') {
    const postGeo = track(new THREE.BoxGeometry(0.12, 0.55, 0.16));
    const p1 = new THREE.Mesh(postGeo, chassisDarkMat);
    p1.position.set(-0.56, 1.25, -1.24);
    const p2 = new THREE.Mesh(postGeo, chassisDarkMat);
    p2.position.set(0.56, 1.25, -1.24);
    const wingGeo = track(new THREE.BoxGeometry(1.78, 0.1, 0.48));
    const wing = new THREE.Mesh(wingGeo, secondaryMat);
    wing.position.set(0, 1.54, -1.26);
    wing.rotation.x = -0.12;
    wing.castShadow = castShadow;
    bodyGroup.add(p1, p2, wing);
  } else if (custom.spoiler === 'twin') {
    const finGeo = track(new THREE.BoxGeometry(0.12, 0.62, 0.7));
    const f1 = new THREE.Mesh(finGeo, secondaryMat);
    f1.position.set(-0.68, 1.26, -1.16);
    f1.rotation.z = 0.22;
    const f2 = new THREE.Mesh(finGeo, secondaryMat);
    f2.position.set(0.68, 1.26, -1.16);
    f2.rotation.z = -0.22;
    bodyGroup.add(f1, f2);
  } else if (custom.spoiler === 'loop') {
    const loopGeo = track(new THREE.TorusGeometry(0.55, 0.08, 8, 18, Math.PI));
    const loop = new THREE.Mesh(loopGeo, secondaryMat);
    loop.position.set(0, 1.08, -1.22);
    bodyGroup.add(loop);
  }

  // Dual chrome exhaust pipes + boost flame cones
  const exhaustGeo = track(new THREE.CylinderGeometry(0.13, 0.17, 0.55, 12));
  const flameGeo = track(new THREE.ConeGeometry(0.16, 0.9, 10));
  const flameColor =
    custom.exhaust === 'bubbles'
      ? 0x38bdf8
      : custom.exhaust === 'stars'
        ? 0x36d9a3
        : custom.exhaust === 'rainbow'
          ? 0xff6b00
          : 0xffd447;
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: flameColor,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const boostFlames: THREE.Mesh[] = [];
  for (const sx of [-0.46, 0.46]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.25;
    pipe.position.set(sx, 0.9, -1.42);
    bodyGroup.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(sx, 0.98, -2.02);
    flame.visible = false;
    bodyGroup.add(flame);
    boostFlames.push(flame);
  }

  // Steering wheel
  const steeringWheel = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.24, 0.045, 8, 16)),
    chassisDarkMat,
  );
  steeringWheel.position.set(0, 1.24, 0.44);
  steeringWheel.rotation.x = -0.55;
  bodyGroup.add(steeringWheel);

  // 2. Four wheels with distinct wheel styles
  const isChunky = custom.wheelStyle === 'chunky' || custom.kartStyle === 'jungle_hopper';
  const wheelRadius = isChunky ? 0.52 : 0.44;
  const wheelWidth = isChunky ? 0.46 : 0.36;
  const tireGeo = track(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, wheelWidth + 0.04, 12));
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = track(
    new THREE.MeshStandardMaterial({
      color:
        custom.wheelStyle === 'turbo_rim'
          ? new THREE.Color(custom.kartSecondary)
          : custom.wheelStyle === 'star_hub'
            ? 0xffd447
            : 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.65,
    }),
  );

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-1.16, wheelRadius, 0.88, true],
    [1.16, wheelRadius, 0.88, true],
    [-1.2, wheelRadius, -0.92, false],
    [1.2, wheelRadius, -0.92, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const wheelMesh = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = castShadow;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    wheelMesh.add(tire, hub);
    if (custom.wheelStyle === 'star_hub' || custom.wheelStyle === 'turbo_rim') {
      const spoke = new THREE.Mesh(
        track(new THREE.BoxGeometry(wheelWidth + 0.06, wheelRadius * 0.85, 0.1)),
        primaryMat,
      );
      wheelMesh.add(spoke);
    }
    pivot.add(wheelMesh);
    root.add(pivot);
    wheels.push(wheelMesh);
    if (isFront) frontWheelPivots.push(pivot);
  }

  // 3. Expressive Modular Block-Toy Driver Character
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 1.04, -0.14);
  bodyGroup.add(driverGroup);

  const suitMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(custom.suitColor),
      roughness: 0.55,
      metalness: 0.05,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(custom.skinTone),
      roughness: 0.62,
      metalness: 0.05,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(custom.hairColor),
      roughness: 0.72,
    }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(custom.shoeColor),
      roughness: 0.5,
    }),
  );

  // Torso
  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.78, 0.5)), suitMat);
  torso.position.y = 0.38;
  torso.castShadow = castShadow;
  driverGroup.add(torso);

  // Chest stripe/accent matching suit pattern
  const badgeMat = secondaryMat;
  if (custom.suit === 'stripe') {
    const s = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.78, 0.53)), badgeMat);
    s.position.y = 0.38;
    driverGroup.add(s);
  } else if (custom.suit === 'stars' || custom.suit === 'bolt') {
    const b = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.16, 0)), badgeMat);
    b.position.set(0, 0.42, 0.27);
    driverGroup.add(b);
  } else {
    const c = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.18, 0.52)), badgeMat);
    c.position.y = 0.42;
    driverGroup.add(c);
  }

  // Shoes peeking inside cockpit
  const shoeGeo = track(new THREE.BoxGeometry(0.24, 0.2, 0.38));
  const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
  shoeL.position.set(-0.22, 0.06, 0.35);
  const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
  shoeR.position.set(0.22, 0.06, 0.35);
  driverGroup.add(shoeL, shoeR);

  // Articulated Arms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.49, 0.6, 0);
    const sleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.52, 0.24)), suitMat);
    sleeve.position.y = -0.2;
    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 10)), skinMat);
    hand.position.y = -0.48;
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  applyArmPose(leftArm, rightArm, custom.pose);
  driverGroup.add(leftArm, rightArm);

  // Driver head with procedural expressive face on front (+Z)
  const faceTex = track(createFaceTexture(custom.expression, custom.skinTone));
  const faceMat = track(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      color: 0xffffff,
      roughness: 0.52,
    }),
  );
  const headMaterials = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headGeo = track(new THREE.BoxGeometry(0.76, 0.72, 0.72));
  const head = new THREE.Mesh(headGeo, headMaterials);
  head.position.y = 1.14;
  head.castShadow = castShadow;
  driverGroup.add(head);

  // Hairstyles (skip tall spikes if opaque sport helmet is worn)
  const hideSpikesForHelmet = custom.helmet === 'sport' || custom.helmet === 'cap';
  if (custom.hairstyle === 'spiky' && !hideSpikesForHelmet) {
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.36, 6)), hairMat);
      spike.position.set(i * 0.22, 1.62, 0.08);
      spike.rotation.x = 0.25;
      driverGroup.add(spike);
    }
  } else if (custom.hairstyle === 'puffs') {
    const puffGeo = track(new THREE.SphereGeometry(0.24, 10, 10));
    const p1 = new THREE.Mesh(puffGeo, hairMat);
    p1.position.set(-0.44, 1.44, -0.04);
    const p2 = new THREE.Mesh(puffGeo, hairMat);
    p2.position.set(0.44, 1.44, -0.04);
    driverGroup.add(p1, p2);
  } else if (custom.hairstyle === 'curly' && !hideSpikesForHelmet) {
    const curlGeo = track(new THREE.SphereGeometry(0.18, 8, 8));
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.Mesh(curlGeo, hairMat);
      c.position.set(i * 0.22, 1.54, 0.14);
      driverGroup.add(c);
    }
  } else if (custom.hairstyle === 'bob') {
    const bob = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.56, 0.52)), hairMat);
    bob.position.set(0, 1.24, -0.18);
    driverGroup.add(bob);
  } else if (custom.hairstyle === 'swoop' && !hideSpikesForHelmet) {
    const swoop = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.24, 0.65)), hairMat);
    swoop.position.set(0.08, 1.52, 0.14);
    swoop.rotation.z = -0.22;
    driverGroup.add(swoop);
  } else if (custom.hairstyle === 'antenna') {
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8)), chromeMat);
    rod.position.set(0, 1.66, 0);
    const orb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 10, 10)),
      track(new THREE.MeshStandardMaterial({ color: 0x36d9a3, emissive: 0x36d9a3, emissiveIntensity: 0.9 })),
    );
    orb.position.set(0, 1.86, 0);
    driverGroup.add(rod, orb);
  }

  // Helmets
  if (custom.helmet === 'sport') {
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.51, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45)),
      primaryMat,
    );
    dome.position.set(0, 1.38, -0.04);
    dome.castShadow = castShadow;
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.12, 0.78)), primaryMat);
    band.position.set(0, 1.44, -0.02);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.26, 0.88)), secondaryMat);
    stripe.position.set(0, 1.72, -0.04);
    driverGroup.add(dome, band, stripe);
  } else if (custom.helmet === 'astro') {
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.6, 16, 14)),
      track(
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          roughness: 0.08,
          metalness: 0.05,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      ),
    );
    dome.position.set(0, 1.18, 0.02);
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.07, 8, 16)), secondaryMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.78, 0);
    driverGroup.add(dome, collar);
  } else if (custom.helmet === 'visor') {
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.24, 0.78)), primaryMat);
    band.position.set(0, 1.42, 0);
    const visor = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.8, 0.2, 0.14)),
      track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.7 })),
    );
    visor.position.set(0, 1.38, 0.38);
    driverGroup.add(band, visor);
  } else if (custom.helmet === 'cap') {
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.26, 0.78)), primaryMat);
    crown.position.set(0, 1.56, -0.02);
    const brim = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.08, 0.38)), secondaryMat);
    brim.position.set(0, 1.46, 0.48);
    driverGroup.add(crown, brim);
  }

  // Accessories
  if (custom.accessory === 'goggles') {
    const gMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.6 }));
    for (const sx of [-0.18, 0.18]) {
      const g = new THREE.Mesh(track(new THREE.TorusGeometry(0.12, 0.036, 8, 12)), secondaryMat);
      g.position.set(sx, 1.48, 0.43);
      const lens = new THREE.Mesh(track(new THREE.CircleGeometry(0.10, 10)), gMat);
      lens.position.set(sx, 1.48, 0.43);
      driverGroup.add(g, lens);
    }
  } else if (custom.accessory === 'backpack') {
    const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.62, 0.34)), secondaryMat);
    pack.position.set(0, 0.42, -0.42);
    driverGroup.add(pack);
  } else if (custom.accessory === 'cape') {
    const cape = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 0.75, 0.08)),
      track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.78 })),
    );
    cape.position.set(0, 0.28, -0.42);
    cape.rotation.x = 0.55;
    driverGroup.add(cape);
  } else if (custom.accessory === 'wings') {
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.55, 0.28, 0.08)),
        track(new THREE.MeshStandardMaterial({ color: 0xffd447, roughness: 0.35 })),
      );
      wing.position.set(sx * 0.54, 0.5, -0.34);
      wing.rotation.z = sx * 0.35;
      wing.rotation.y = -sx * 0.2;
      driverGroup.add(wing);
    }
  }

  // Bubble Guard translucent shield sphere
  const bubbleMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.05, 18, 14)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.0,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    ),
  );
  bubbleMesh.position.y = 1.25;
  bubbleMesh.visible = false;
  root.add(bubbleMesh);

  return {
    root,
    bodyGroup,
    driverGroup,
    leftArm,
    rightArm,
    frontWheelPivots,
    wheels,
    bubbleMesh,
    boostFlames,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function applyArmPose(leftArm: THREE.Group, rightArm: THREE.Group, pose: PlayerCustomization['pose']): void {
  if (pose === 'wave') {
    leftArm.rotation.set(-0.9, 0, -0.2);
    rightArm.rotation.set(0, 0, 2.3);
  } else if (pose === 'cheer') {
    leftArm.rotation.set(0, 0, -2.5);
    rightArm.rotation.set(0, 0, 2.5);
  } else if (pose === 'flex') {
    leftArm.rotation.set(-0.3, 0, -1.65);
    rightArm.rotation.set(-0.3, 0, 1.65);
  } else {
    // ready gripping steering wheel
    leftArm.rotation.set(-1.15, 0, -0.2);
    rightArm.rotation.set(-1.15, 0, 0.2);
  }
}

export interface WorldHandles {
  root: THREE.Group;
  turboGateRings: THREE.Object3D[];
  powerUpMeshes: Map<string, THREE.Object3D>;
  flags: THREE.Object3D[];
  clouds: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Builds Toybox Speedway: continuous curved road mesh, kerbs, toy safety barriers,
 * alternate shortcut lane, Start/Finish arch, playful rainbow tunnel, giant toy blocks,
 * instanced toy trees, floating clouds, Turbo Gates, Boost Pads, and Power-Up Boxes.
 */
export function buildToyboxWorld(
  track: TrackData,
  anisotropy: number,
  isSoftwareGl: boolean,
): WorldHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const keep = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const turboGateRings: THREE.Object3D[] = [];
  const powerUpMeshes = new Map<string, THREE.Object3D>();
  const flags: THREE.Object3D[] = [];
  const clouds: THREE.Object3D[] = [];

  // 1. Expansive outdoor playroom meadow terrain (extends far into horizon fog)
  const groundTex = keep(createGroundTexture(anisotropy));
  const groundGeo = keep(new THREE.PlaneGeometry(780, 780));
  const groundMat = keep(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(55, -0.05, 0);
  ground.receiveShadow = true;
  root.add(ground);

  // 2. Swept Road Surface BufferGeometry
  const roadTex = keep(createRoadTexture(anisotropy));
  const roadGeo = keep(buildRibbonGeometry(track, 0.06, 1.0, 0.04));
  const roadMat = keep(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // 3. Elevated underside deck so the gentle ramp bridge reads solid
  const underGeo = keep(buildRibbonGeometry(track, -0.35, 1.06, -0.45, true));
  const underMat = keep(
    new THREE.MeshStandardMaterial({ color: 0xffd447, roughness: 0.65, metalness: 0.05, side: THREE.DoubleSide }),
  );
  const underMesh = new THREE.Mesh(underGeo, underMat);
  root.add(underMesh);

  // 4. Alternate Shortcut Lane deck
  for (const lane of track.altLanes) {
    const laneGeo = keep(buildAltLaneGeometry(track, lane.tStart, lane.tEnd, lane.lateralOffset, lane.halfWidth));
    const laneMat = keep(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.68, metalness: 0.08, side: THREE.DoubleSide }),
    );
    const laneMesh = new THREE.Mesh(laneGeo, laneMat);
    laneMesh.receiveShadow = true;
    root.add(laneMesh);
  }

  // 5. Instanced Toy Barrier Blocks flanking the entire circuit
  const barrierColors = [0xff6b00, 0xf8fafc, 0x2563eb, 0xffd447, 0x36d9a3];
  const samples = track.samples;
  const barrierStep = 4;
  const barrierPositions: Array<{ x: number; y: number; z: number; yaw: number; color: number }> = [];

  for (let i = 0; i < samples.length; i += barrierStep) {
    const s = samples[i];
    const inAltLeft = track.altLanes.some(
      (l) => s.t >= l.tStart - 0.01 && s.t <= l.tEnd + 0.01 && l.lateralOffset < 0,
    );
    const yaw = Math.atan2(s.tx, s.tz);
    const col = barrierColors[Math.floor(i / barrierStep) % barrierColors.length];

    // Right barrier always placed
    barrierPositions.push({
      x: s.x + s.nx * (s.halfWidth + 0.85),
      y: s.y + 0.55,
      z: s.z + s.nz * (s.halfWidth + 0.85),
      yaw,
      color: col,
    });

    // Left barrier skips shortcut opening
    if (!inAltLeft) {
      barrierPositions.push({
        x: s.x - s.nx * (s.halfWidth + 0.85),
        y: s.y + 0.55,
        z: s.z - s.nz * (s.halfWidth + 0.85),
        yaw,
        color: barrierColors[(Math.floor(i / barrierStep) + 1) % barrierColors.length],
      });
    }
  }

  const barrierGeo = keep(new THREE.BoxGeometry(1.15, 1.1, 3.6));
  const barrierMat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.08 }));
  const barriers = new THREE.InstancedMesh(barrierGeo, barrierMat, barrierPositions.length);
  const dummy = new THREE.Object3D();
  const cObj = new THREE.Color();
  barrierPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    barriers.setMatrixAt(idx, dummy.matrix);
    cObj.setHex(p.color);
    barriers.setColorAt(idx, cObj);
  });
  barriers.instanceMatrix.needsUpdate = true;
  if (barriers.instanceColor) barriers.instanceColor.needsUpdate = true;
  barriers.computeBoundingSphere();
  root.add(barriers);

  // 6. Start / Finish Line & Grand Checkered Arch
  const startPt = getTrackWorldPoint(track, 0, 0);
  const checkerTex = keep(createCheckerTexture(anisotropy));
  const startLine = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(startPt.sample.halfWidth * 1.92, 4.4)),
    keep(
      new THREE.MeshStandardMaterial({
        map: checkerTex,
        color: 0xffffff,
        roughness: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(startPt.x, startPt.y + 0.12, startPt.z);
  root.add(startLine);

  const archGroup = new THREE.Group();
  archGroup.position.set(startPt.x, startPt.y, startPt.z);
  archGroup.rotation.y = startPt.heading;
  const pillarGeo = keep(new THREE.BoxGeometry(2.2, 11.5, 2.2));
  const pillarMatL = keep(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }));
  const pillarMatR = keep(new THREE.MeshStandardMaterial({ color: 0xff6b00, roughness: 0.35 }));
  const pL = new THREE.Mesh(pillarGeo, pillarMatL);
  pL.position.set(-startPt.sample.halfWidth - 1.2, 5.75, 0);
  pL.castShadow = !isSoftwareGl;
  const pR = new THREE.Mesh(pillarGeo, pillarMatR);
  pR.position.set(startPt.sample.halfWidth + 1.2, 5.75, 0);
  pR.castShadow = !isSoftwareGl;

  const bannerTex = keep(createBannerTexture('TOYBOX SPEEDWAY', '#14213D', '#FFD447'));
  const beam = new THREE.Mesh(
    keep(new THREE.BoxGeometry(startPt.sample.halfWidth * 2 + 4.8, 3.6, 1.5)),
    keep(
      new THREE.MeshStandardMaterial({
        map: bannerTex,
        color: 0xffffff,
        roughness: 0.38,
      }),
    ),
  );
  beam.position.set(0, 10.6, 0);
  beam.castShadow = !isSoftwareGl;
  archGroup.add(pL, pR, beam);

  // Decorative waving pennants on arch top
  const flagGeo = keep(new THREE.ConeGeometry(0.95, 2.6, 4));
  for (let i = -3; i <= 3; i++) {
    const f = new THREE.Mesh(
      flagGeo,
      keep(
        new THREE.MeshStandardMaterial({
          color: barrierColors[Math.abs(i) % barrierColors.length],
          roughness: 0.5,
        }),
      ),
    );
    f.position.set(i * 3.2, 13.5, 0);
    f.rotation.z = Math.PI / 2;
    archGroup.add(f);
    flags.push(f);
  }
  root.add(archGroup);

  // 7. Playful Rainbow Toy Tunnel on back straight (t = 0.78..0.88)
  const tunnelColors = [0xf43f5e, 0xff6b00, 0xffd447, 0x36d9a3, 0x2563eb, 0x8358db];
  for (let i = 0; i < 6; i++) {
    const tt = 0.78 + i * 0.02;
    const tp = getTrackWorldPoint(track, tt, 0);
    const ring = new THREE.Mesh(
      keep(new THREE.TorusGeometry(tp.sample.halfWidth + 1.8, 1.35, 10, 20, Math.PI)),
      keep(new THREE.MeshStandardMaterial({ color: tunnelColors[i], roughness: 0.38 })),
    );
    ring.position.set(tp.x, tp.y, tp.z);
    ring.rotation.y = tp.heading;
    ring.castShadow = !isSoftwareGl;
    root.add(ring);
  }

  // 8. Signature Turbo Gates (accessible geometric glowing rings with arrow diamonds)
  const gateRingGeo = keep(new THREE.TorusGeometry(2.9, 0.28, 10, 20));
  const gatePillarGeo = keep(new THREE.CylinderGeometry(0.26, 0.34, 4.2, 10));
  const gateMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0x36d9a3,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  const gateTrimMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0xffd447,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }),
  );

  for (const g of track.turboGates) {
    const pt = getTrackWorldPoint(track, g.t, g.offsetLateral);
    const group = new THREE.Group();
    group.position.set(pt.x, pt.y, pt.z);
    group.rotation.y = pt.heading;

    const pLeft = new THREE.Mesh(gatePillarGeo, gateTrimMat);
    pLeft.position.set(-g.width * 0.5, 2.1, 0);
    const pRight = new THREE.Mesh(gatePillarGeo, gateTrimMat);
    pRight.position.set(g.width * 0.5, 2.1, 0);

    const ringPivot = new THREE.Group();
    ringPivot.position.set(0, 3.05, 0);
    const ring = new THREE.Mesh(gateRingGeo, gateMat);
    // Accessibility symbol: top diamond chevron marker
    const diamond = new THREE.Mesh(keep(new THREE.OctahedronGeometry(0.65, 0)), gateTrimMat);
    diamond.position.set(0, 3.1, 0);
    ringPivot.add(ring, diamond);

    group.add(pLeft, pRight, ringPivot);
    root.add(group);
    turboGateRings.push(ringPivot);
  }

  // 9. Boost Pads on the road
  const boostTex = keep(createBoostPadTexture(anisotropy));
  const boostMat = keep(
    new THREE.MeshStandardMaterial({
      map: boostTex,
      color: 0xffffff,
      emissive: 0xffd447,
      emissiveIntensity: 0.28,
      roughness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const boostGeo = keep(new THREE.PlaneGeometry(4.2, 6.4));
  for (const pad of track.boostPads) {
    const pt = getTrackWorldPoint(track, pad.t, pad.offsetLateral);
    const mesh = new THREE.Mesh(boostGeo, boostMat);
    mesh.position.set(pt.x, pt.y + 0.12, pt.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = pt.heading;
    mesh.rotation.x = -Math.PI / 2;
    root.add(mesh);
  }

  // 10. Floating Power-Up Boxes
  const puTex = keep(createPowerUpBoxTexture(anisotropy));
  const puGeo = keep(new THREE.BoxGeometry(1.75, 1.75, 1.75));
  const puMat = keep(
    new THREE.MeshStandardMaterial({
      map: puTex,
      color: 0xffffff,
      emissive: 0xff6b00,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.12,
    }),
  );
  for (const sp of track.powerUpSpawns) {
    const pt = getTrackWorldPoint(track, sp.t, sp.offsetLateral);
    const mesh = new THREE.Mesh(puGeo, puMat);
    mesh.position.set(pt.x, pt.y + 1.65, pt.z);
    root.add(mesh);
    powerUpMeshes.set(sp.id, mesh);
  }

  // 11. Giant Toy Construction Blocks (signature visual landmarks!)
  const blockDefs: Array<[number, number, number, number, number, number, number]> = [
    [54, 0, 26, 16, 16, 16, 0x2563eb],
    [48, 16, 22, 12, 10, 12, 0xffd447],
    [58, 0, -24, 18, 14, 18, 0xff6b00],
    [52, 0, -52, 14, 22, 14, 0x8358db],
    [-34, 0, -18, 18, 14, 24, 0xf43f5e],
    [-38, 14, -22, 12, 12, 12, 0x36d9a3],
    [-34, 0, 42, 20, 12, 16, 0xffd447],
    [160, 0, 44, 18, 26, 18, 0x2563eb],
    [156, 0, -14, 16, 18, 20, 0x36d9a3],
    [146, 0, -82, 20, 14, 18, 0xff6b00],
    [60, 0, 134, 22, 16, 16, 0x8358db],
    [12, 0, 132, 16, 20, 16, 0xf43f5e],
    [22, 0, -138, 18, 16, 18, 0xffd447],
    [82, 0, -136, 22, 24, 16, 0x2563eb],
  ];
  const studGeo = keep(new THREE.CylinderGeometry(1.7, 1.8, 1.1, 12));
  for (const [bx, by, bz, sx, sy, sz, color] of blockDefs) {
    const bGroup = new THREE.Group();
    const bMat = keep(new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.08 }));
    const block = new THREE.Mesh(keep(new THREE.BoxGeometry(sx, sy, sz)), bMat);
    block.position.y = sy / 2;
    block.castShadow = !isSoftwareGl;
    block.receiveShadow = true;
    bGroup.add(block);

    // Classic toy brick studs on top
    for (const ox of [-sx * 0.25, sx * 0.25]) {
      for (const oz of [-sz * 0.25, sz * 0.25]) {
        const stud = new THREE.Mesh(studGeo, bMat);
        stud.position.set(ox, sy + 0.55, oz);
        bGroup.add(stud);
      }
    }
    bGroup.position.set(bx, by, bz);
    bGroup.rotation.y = (bx + bz) * 0.02;
    root.add(bGroup);
  }

  // 12. Instanced Multi-Part Toy Trees scattered around the perimeter
  const treeCoords: Array<[number, number, number]> = [
    [-26, 0, 14], [-42, 0, 78], [-20, 0, 118], [40, 0, 128], [108, 0, 124],
    [152, 0, 96], [164, 0, 14], [156, 0, -48], [126, 0, -118], [52, 0, -134],
    [-24, 0, -78], [-32, 0, -118], [42, 0, 56], [70, 0, 46], [42, 0, -2],
    [76, 0, -72], [32, 0, -68], [66, 0, -8], [15, 0, 26], [-28, 0, 108],
    [136, 0, 116], [178, 0, 68], [178, 0, -28], [-58, 0, 16], [-56, 0, -58],
    [-4, 0, 152], [96, 0, 154], [96, 0, -158], [10, 0, -156],
  ];

  const trunkGeo = keep(new THREE.CylinderGeometry(0.95, 1.35, 5.2, 8));
  const trunkMat = keep(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 }));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);

  const canopyGeo = keep(new THREE.IcosahedronGeometry(3.8, 1));
  const canopyMat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);

  const foliageColors = [0x10b981, 0x22c55e, 0x36d9a3, 0x84cc16];
  treeCoords.forEach(([tx, ty, tz], i) => {
    const scale = 0.85 + ((i * 37) % 30) / 100;
    dummy.position.set(tx, ty + 2.6 * scale, tz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 6.4 * scale, tz);
    dummy.scale.set(scale * 1.1, scale * 0.95, scale * 1.1);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    cObj.setHex(foliageColors[i % foliageColors.length]);
    canopies.setColorAt(i, cObj);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  root.add(trunks, canopies);

  // 13. Soft puffy toy clouds drifting overhead
  const cloudMat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
  const cloudPuffGeo = keep(new THREE.SphereGeometry(5.5, 10, 8));
  const cloudSpots: Array<[number, number, number]> = [
    [-40, 48, -60], [60, 56, -80], [140, 50, -10], [110, 58, 90],
    [-10, 52, 85], [40, 62, 10], [-70, 54, 40],
  ];
  for (const [cx, cy, cz] of cloudSpots) {
    const g = new THREE.Group();
    const p1 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    const p2 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    p2.position.set(5.2, -1.2, 0.8);
    p2.scale.setScalar(0.8);
    const p3 = new THREE.Mesh(cloudPuffGeo, cloudMat);
    p3.position.set(-5.0, -1.0, -0.5);
    p3.scale.setScalar(0.75);
    g.add(p1, p2, p3);
    g.position.set(cx, cy, cz);
    root.add(g);
    clouds.push(g);
  }

  return {
    root,
    turboGateRings,
    powerUpMeshes,
    flags,
    clouds,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

function buildRibbonGeometry(
  track: TrackData,
  yOffset: number,
  widthScale: number,
  bottomOffset = 0,
  solidSide = false,
): THREE.BufferGeometry {
  const samples = track.samples;
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const hw = s.halfWidth * widthScale;
    const lx = s.x - s.nx * hw;
    const lz = s.z - s.nz * hw;
    const rx = s.x + s.nx * hw;
    const rz = s.z + s.nz * hw;
    const v = i / n;

    positions.push(lx, s.y + yOffset, lz);
    positions.push(rx, s.y + yOffset, rz);
    uvs.push(0, v, 1, v);

    if (solidSide) {
      positions.push(lx, Math.min(-0.2, s.y + bottomOffset - 0.8), lz);
      positions.push(rx, Math.min(-0.2, s.y + bottomOffset - 0.8), rz);
      uvs.push(0, v, 1, v);
    }
  }

  const stride = solidSide ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const a = i * stride;
    const b = a + 1;
    const c = (i + 1) * stride;
    const d = c + 1;
    // CCW upward-facing quad
    indices.push(a, b, c, b, d, c);

    if (solidSide) {
      const aBot = a + 2;
      const bBot = a + 3;
      const cBot = c + 2;
      const dBot = c + 3;
      // Left wall
      indices.push(a, c, aBot, aBot, c, cBot);
      // Right wall
      indices.push(b, bBot, d, bBot, dBot, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildAltLaneGeometry(
  track: TrackData,
  tStart: number,
  tEnd: number,
  lateralOffset: number,
  halfWidth: number,
): THREE.BufferGeometry {
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const t = tStart + (tEnd - tStart) * u;
    const s = sampleTrackAt(track, t);
    const bulge = Math.sin(u * Math.PI);
    const centerLat = lateralOffset * bulge;
    const hw = halfWidth;

    const lx = s.x + s.nx * (centerLat - hw);
    const lz = s.z + s.nz * (centerLat - hw);
    const rx = s.x + s.nx * (centerLat + hw);
    const rz = s.z + s.nz * (centerLat + hw);
    positions.push(lx, s.y + 0.05, lz, rx, s.y + 0.05, rz);
    uvs.push(0, u, 1, u);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
