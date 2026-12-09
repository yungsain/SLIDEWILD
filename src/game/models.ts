import * as THREE from 'three';
import { baseTerrainHeightAt, trailCenterX } from './terrain';
import { BoosterDef, BossHazardKind, RampDef, RideId, VehicleVisualSpec } from './types';

export interface RiderRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfTail1: THREE.Mesh;
  scarfTail2: THREE.Mesh;
  setOutfitColors: (jacketColor: number, beanieColor: number) => void;
}

/**
 * Builds "Pip", our stylized cartoon mountain adventurer as an articulated
 * 10+ part composite THREE.Group with expressive goggles, beanie, scarf, and limbs.
 */
export function buildRiderRig(
  jacketColor = 0xe63946,
  beanieColor = 0xf59e0b,
): RiderRig {
  const root = new THREE.Group();

  const matParka = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const matTrim = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    metalness: 0.0,
  });
  const matPants = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.78,
    metalness: 0.05,
  });
  const matSkin = new THREE.MeshStandardMaterial({
    color: 0xf6c7a8,
    roughness: 0.62,
    metalness: 0.02,
  });
  const matBeanie = new THREE.MeshStandardMaterial({
    color: beanieColor,
    roughness: 0.88,
    metalness: 0.0,
  });
  const matScarf = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.85,
    metalness: 0.0,
  });
  const matGoggleFrame = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.4,
  });
  const matGoggleLens = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
  });
  const matBoot = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.68,
    metalness: 0.1,
  });

  // Hip/seat anchor
  const pelvis = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.22, 0.14, 6, 12),
    matPants,
  );
  pelvis.position.set(0, 0.45, 0);
  pelvis.castShadow = true;
  root.add(pelvis);

  // Legs
  const makeLeg = (xSign: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xSign * 0.16, 0.44, 0.04);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.28, 5, 10),
      matPants,
    );
    thigh.rotation.x = Math.PI * 0.36;
    thigh.position.set(0, -0.06, -0.18);
    thigh.castShadow = true;
    legGroup.add(thigh);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.26),
      matBoot,
    );
    boot.position.set(0, -0.18, -0.36);
    boot.castShadow = true;
    legGroup.add(boot);

    root.add(legGroup);
    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso pivot (leans forward/sideways)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.52, 0.04);
  root.add(torsoPivot);

  const jacket = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.25, 0.34, 8, 14),
    matParka,
  );
  jacket.position.set(0, 0.25, 0);
  jacket.castShadow = true;
  torsoPivot.add(jacket);

  // Backpack / hydration pack accent
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 0.16),
    matPants,
  );
  pack.position.set(0, 0.27, 0.24);
  pack.castShadow = true;
  torsoPivot.add(pack);

  // Fur collar
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.075, 8, 16),
    matTrim,
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 0.48, 0);
  torsoPivot.add(collar);

  // Scarf wrap + animated tails
  const scarfNeck = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.06, 8, 16),
    matScarf,
  );
  scarfNeck.rotation.x = Math.PI * 0.5;
  scarfNeck.position.set(0, 0.52, -0.01);
  torsoPivot.add(scarfNeck);

  const scarfTail1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.04, 0.48),
    matScarf,
  );
  scarfTail1.position.set(-0.1, 0.5, 0.28);
  torsoPivot.add(scarfTail1);

  const scarfTail2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.04, 0.42),
    matScarf,
  );
  scarfTail2.position.set(0.08, 0.48, 0.26);
  torsoPivot.add(scarfTail2);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, -0.02);
  torsoPivot.add(headGroup);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 16, 14),
    matSkin,
  );
  head.castShadow = true;
  headGroup.add(head);

  // Rosy nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 }),
  );
  nose.position.set(0, -0.02, -0.22);
  headGroup.add(nose);

  // Knit Beanie + Rim + Pom-Pom
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    matBeanie,
  );
  beanie.position.set(0, 0.03, 0.01);
  beanie.rotation.x = 0.18;
  beanie.castShadow = true;
  headGroup.add(beanie);

  const beanieRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.045, 8, 18),
    matTrim,
  );
  beanieRim.rotation.x = Math.PI * 0.5 + 0.16;
  beanieRim.position.set(0, 0.06, 0.01);
  headGroup.add(beanieRim);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 10),
    matTrim,
  );
  pom.position.set(0, 0.3, 0.06);
  headGroup.add(pom);

  // Ski Goggles
  const goggleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.12, 0.1),
    matGoggleFrame,
  );
  goggleFrame.position.set(0, 0.03, -0.19);
  headGroup.add(goggleFrame);

  const goggleLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.085, 0.04),
    matGoggleLens,
  );
  goggleLens.position.set(0, 0.03, -0.23);
  headGroup.add(goggleLens);

  // Articulated Arms
  const makeArm = (xSign: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xSign * 0.3, 0.42, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.32, 5, 10),
      matParka,
    );
    sleeve.position.set(xSign * 0.04, -0.16, -0.06);
    sleeve.rotation.x = 0.55;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const mitten = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      matBeanie,
    );
    mitten.position.set(xSign * 0.06, -0.32, -0.18);
    armGroup.add(mitten);

    torsoPivot.add(armGroup);
    return armGroup;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  return {
    root,
    torsoPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfTail1,
    scarfTail2,
    setOutfitColors: (newJacket: number, newBeanie: number) => {
      matParka.color.setHex(newJacket);
      matBeanie.color.setHex(newBeanie);
    },
  };
}

/**
 * Builds distinct 4-8+ part composite 3D ride meshes grounded at y = 0,
 * with progressive visual evolution (Levels 1..6), custom paint finishes,
 * and toggleable 3D component attachments across all 8 upgrade slots.
 */
export function buildRideMesh(
  rideId: RideId,
  woodTex: THREE.Texture,
  visualSpec?: VehicleVisualSpec,
): THREE.Group {
  const group = new THREE.Group();
  const evoLv = visualSpec?.evolutionLevel ?? 1;
  const paintColor = visualSpec?.paintHex
    ? new THREE.Color(visualSpec.paintHex).getHex()
    : null;
  const equipped = visualSpec?.equippedComponents;

  const matSteel = new THREE.MeshStandardMaterial({
    color: evoLv >= 4 ? 0xf8fafc : 0xe2e8f0,
    roughness: evoLv >= 3 ? 0.16 : 0.24,
    metalness: 0.88,
  });
  const matDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });
  const matTrimAlloy = new THREE.MeshStandardMaterial({
    color:
      paintColor ??
      (evoLv >= 6 ? 0xfacc15 : evoLv >= 5 ? 0xf97316 : evoLv >= 3 ? 0x38bdf8 : 0x94a3b8),
    roughness: 0.25,
    metalness: 0.72,
  });

  if (rideId === 'wooden_sled') {
    const matWood = new THREE.MeshStandardMaterial({
      color: paintColor ?? 0xffffff,
      map: paintColor ? null : woodTex,
      roughness: paintColor ? 0.35 : 0.72,
      metalness: paintColor ? 0.25 : 0.04,
    });
    const matBrass = new THREE.MeshStandardMaterial({
      color: evoLv >= 4 ? 0xfacc15 : 0xd97706,
      roughness: 0.28,
      metalness: 0.82,
    });

    // Twin curved wooden runners
    for (const side of [-1, 1]) {
      const runnerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34, 0.06, 0.85),
        new THREE.Vector3(side * 0.34, 0.06, -0.45),
        new THREE.Vector3(side * 0.34, 0.24, -0.92),
        new THREE.Vector3(side * 0.34, 0.42, -1.04),
      ]);
      const runnerGeo = new THREE.TubeGeometry(runnerCurve, 18, 0.045, 8, false);
      const runner = new THREE.Mesh(runnerGeo, matWood);
      runner.castShadow = true;
      group.add(runner);

      // Steel shoe on bottom of runner
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.025, 1.35),
        matSteel,
      );
      blade.position.set(side * 0.34, 0.015, 0.18);
      group.add(blade);
    }

    // Crossbeams
    for (const zPos of [-0.45, 0.15, 0.65]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.06, 0.1),
        matWood,
      );
      beam.position.set(0, 0.16, zPos);
      beam.castShadow = true;
      group.add(beam);
    }

    // 4 slatted oak deck planks
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.04, 1.55),
        matWood,
      );
      slat.position.set(-0.27 + i * 0.18, 0.21, 0.08);
      slat.castShadow = true;
      group.add(slat);
    }

    // Brass front handlebar crossbar
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10),
      matBrass,
    );
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 0.41, -1.02);
    group.add(bar);
  } else if (rideId === 'racing_sled') {
    const matShell = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0xdc2626,
      roughness: 0.18,
      metalness: evoLv >= 4 ? 0.35 : 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const matAccent = new THREE.MeshStandardMaterial({
      color: evoLv >= 6 ? 0xfacc15 : 0xf8fafc,
      roughness: 0.3,
      metalness: evoLv >= 6 ? 0.6 : 0.1,
    });

    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.18, 1.85),
      matShell,
    );
    hull.position.set(0, 0.18, 0.02);
    hull.castShadow = true;
    group.add(hull);

    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.72, 4),
      matShell,
    );
    nose.rotation.x = -Math.PI * 0.5;
    nose.rotation.y = Math.PI * 0.25;
    nose.scale.set(1.0, 1.0, 0.45);
    nose.position.set(0, 0.18, -1.16);
    nose.castShadow = true;
    group.add(nose);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.19, 1.8),
      matAccent,
    );
    stripe.position.set(0, 0.19, 0.02);
    group.add(stripe);

    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.08, 1.65),
        matSteel,
      );
      blade.position.set(side * 0.34, 0.05, 0.02);
      blade.castShadow = true;
      group.add(blade);
    }

    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.04, 0.22),
      matDarkMetal,
    );
    wing.position.set(0, 0.38, 0.88);
    wing.castShadow = true;
    group.add(wing);

    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.18, 0.12),
        matDarkMetal,
      );
      strut.position.set(side * 0.28, 0.3, 0.88);
      group.add(strut);
    }
  } else if (rideId === 'snow_tube') {
    const matTube = new THREE.MeshStandardMaterial({
      color: paintColor ?? 0x0284c7,
      roughness: 0.26,
      metalness: evoLv >= 4 ? 0.25 : 0.08,
    });
    const matStripe = new THREE.MeshStandardMaterial({
      color: evoLv >= 6 ? 0x38bdf8 : 0xfacc15,
      roughness: 0.35,
      metalness: 0.15,
    });

    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.22, 14, 24),
      matTube,
    );
    torus.rotation.x = Math.PI * 0.5;
    torus.position.set(0, 0.22, 0);
    torus.castShadow = true;
    group.add(torus);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16),
      matDarkMetal,
    );
    pad.position.set(0, 0.11, 0);
    group.add(pad);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.05, 8, 24),
      matStripe,
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, 0.41, 0);
    group.add(ring);

    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.025, 6, 12, Math.PI),
        matDarkMetal,
      );
      handle.position.set(side * 0.52, 0.42, -0.15);
      handle.rotation.y = side * 0.4;
      group.add(handle);
    }
  } else if (rideId === 'snowboard') {
    const matDeck = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0xf59e0b,
      roughness: 0.18,
      metalness: evoLv >= 4 ? 0.3 : 0.1,
      clearcoat: 0.95,
    });
    const matBase = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.16,
      metalness: 0.35,
    });

    const boardShape = new THREE.Shape();
    boardShape.moveTo(-0.22, -0.82);
    boardShape.quadraticCurveTo(0, -1.04, 0.22, -0.82);
    boardShape.lineTo(0.2, 0.82);
    boardShape.quadraticCurveTo(0, 1.04, -0.2, 0.82);
    boardShape.closePath();

    const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.01,
      bevelSegments: 2,
    });
    boardGeo.rotateX(Math.PI * 0.5);

    const deck = new THREE.Mesh(boardGeo, matDeck);
    deck.position.set(0, 0.06, 0);
    deck.castShadow = true;
    group.add(deck);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.01, 1.55),
      matBase,
    );
    stripe.position.set(0, 0.075, 0);
    group.add(stripe);

    for (const zPos of [-0.28, 0.28]) {
      const binding = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.09, 0.18),
        matDarkMetal,
      );
      binding.position.set(0, 0.1, zPos);
      binding.rotation.y = 0.22;
      group.add(binding);
    }
  } else if (rideId === 'spring_jumper') {
    const matSpring = new THREE.MeshStandardMaterial({
      color: paintColor ?? 0x10b981,
      roughness: 0.25,
      metalness: 0.72,
    });
    const matPad = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    for (const side of [-1, 1]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 1.65), matSteel);
      ski.position.set(side * 0.28, 0.025, 0.02);
      ski.castShadow = true;
      group.add(ski);
      for (let c = 0; c < 4; c++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 7, 14), matSpring);
        coil.rotation.x = Math.PI * 0.5;
        coil.position.set(side * 0.22, 0.08 + c * 0.055, 0.05);
        group.add(coil);
      }
    }
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 1.15), matPad);
    saddle.position.set(0, 0.32, 0.04);
    saddle.castShadow = true;
    group.add(saddle);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10), matSpring);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.set(0, 0.45, -0.58);
    group.add(bar);
  } else if (rideId === 'ice_drifter') {
    const matBody = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0x0ea5e9,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.9,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 1.72), matBody);
    frame.position.set(0, 0.18, 0.02);
    frame.castShadow = true;
    group.add(frame);
    for (const sx of [-1, 1]) {
      for (const sz of [-0.62, 0.62]) {
        const runner = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.48), matSteel);
        runner.position.set(sx * 0.46, 0.05, sz);
        runner.rotation.y = sz < 0 ? sx * -0.14 : 0;
        runner.castShadow = true;
        group.add(runner);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.06), matDarkMetal);
        arm.position.set(sx * 0.38, 0.12, sz);
        group.add(arm);
      }
    }
    const bar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 16, Math.PI), matSteel);
    bar.position.set(0, 0.28, 0.55);
    group.add(bar);
  } else if (rideId === 'rocket_sled') {
    const matBody = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0xf97316,
      roughness: 0.18,
      metalness: 0.3,
      clearcoat: 1.0,
    });
    const matFlame = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xea580c,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.9, 12), matBody);
    fuselage.rotation.x = Math.PI * 0.5;
    fuselage.scale.set(1.2, 1.0, 0.68);
    fuselage.position.set(0, 0.22, -0.05);
    fuselage.castShadow = true;
    group.add(fuselage);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 12), matSteel);
    nose.rotation.x = -Math.PI * 0.5;
    nose.scale.set(1.15, 1.0, 0.65);
    nose.position.set(0, 0.22, -1.25);
    group.add(nose);
    for (const side of [-1, 1]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1.65), matSteel);
      ski.position.set(side * 0.42, 0.025, 0);
      group.add(ski);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.72, 12), matDarkMetal);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(side * 0.36, 0.26, 0.68);
      pod.castShadow = true;
      group.add(pod);
      const glow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), matFlame);
      glow.rotation.x = Math.PI * 0.5;
      glow.position.set(side * 0.36, 0.26, 1.12);
      group.add(glow);
    }
  } else if (rideId === 'jet_snowmobile') {
    const matBody = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0xdb2777,
      roughness: 0.2,
      metalness: 0.38,
      clearcoat: 0.9,
    });
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 1.25), matDarkMetal);
    tread.position.set(0, 0.1, 0.26);
    tread.castShadow = true;
    group.add(tread);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.34, 1.45), matBody);
    cowl.position.set(0, 0.3, -0.15);
    cowl.castShadow = true;
    group.add(cowl);
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.26, 0.08),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, roughness: 0.1 }),
    );
    shield.position.set(0, 0.52, -0.55);
    shield.rotation.x = -0.55;
    group.add(shield);
    for (const side of [-1, 1]) {
      const frontSki = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.92), matSteel);
      frontSki.position.set(side * 0.48, 0.03, -0.78);
      frontSki.castShadow = true;
      group.add(frontSki);
    }
  } else if (rideId === 'sawblade_carver') {
    const matBody = new THREE.MeshStandardMaterial({
      color: paintColor ?? 0xb91c1c,
      roughness: 0.34,
      metalness: 0.45,
    });
    const matBlade = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.14,
      metalness: 0.95,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 1.62), matBody);
    deck.position.set(0, 0.2, 0.08);
    deck.castShadow = true;
    group.add(deck);
    for (const side of [-1, 1]) {
      const skeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.1), matDarkMetal);
      skeg.position.set(side * 0.34, 0.06, 0.35);
      group.add(skeg);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16), matBlade);
      disc.rotation.z = Math.PI * 0.5;
      disc.position.set(side * 0.36, 0.22, -0.82);
      disc.userData.spinBlade = true;
      disc.castShadow = true;
      group.add(disc);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 10), matDarkMetal);
      hub.rotation.z = Math.PI * 0.5;
      hub.position.set(side * 0.36, 0.22, -0.82);
      group.add(hub);
    }
  } else if (rideId === 'hover_glider') {
    const matHull = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0x06b6d4,
      roughness: 0.14,
      metalness: 0.42,
      clearcoat: 1.0,
    });
    const matPadGlow = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x0891b2,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 1.75), matHull);
    hull.position.set(0, 0.24, 0);
    hull.castShadow = true;
    group.add(hull);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 1.05), matHull);
      wing.position.set(side * 0.48, 0.22, 0.18);
      wing.rotation.y = side * -0.22;
      wing.castShadow = true;
      group.add(wing);
      for (const zPos of [-0.55, 0.55]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.07, 14), matPadGlow);
        pod.position.set(side * 0.5, 0.09, zPos);
        group.add(pod);
      }
    }
  } else if (rideId === 'armoured_tank') {
    const matArmorBody = new THREE.MeshStandardMaterial({
      color: paintColor ?? 0x4d7c0f,
      roughness: 0.5,
      metalness: 0.62,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 1.72), matArmorBody);
    chassis.position.set(0, 0.25, 0.05);
    chassis.castShadow = true;
    group.add(chassis);
    for (const side of [-1, 1]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.85), matDarkMetal);
      track.position.set(side * 0.52, 0.14, 0.04);
      track.castShadow = true;
      group.add(track);
    }
    const plow = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.12), matSteel);
    plow.position.set(0, 0.2, -1.04);
    plow.rotation.x = 0.28;
    plow.castShadow = true;
    group.add(plow);
  } else if (rideId === 'anti_grav_pod') {
    const matPod = new THREE.MeshPhysicalMaterial({
      color: paintColor ?? 0x7e22ce,
      roughness: 0.12,
      metalness: 0.55,
      clearcoat: 1.0,
    });
    const matPlasma = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const capsule = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 14), matPod);
    capsule.scale.set(0.92, 0.52, 1.72);
    capsule.position.set(0, 0.32, 0);
    capsule.castShadow = true;
    group.add(capsule);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.055, 10, 28), matPlasma);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.set(0, 0.22, 0);
    halo.userData.hoverRing = true;
    group.add(halo);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.52), matSteel);
    fin.position.set(0, 0.56, 0.65);
    group.add(fin);
  }

  // --- PROGRESSIVE EVOLUTION VISUALS (LEVELS 2..6) & 8 COMPONENT SLOTS ---
  if (!visualSpec) {
    return group;
  }

  const isTube = rideId === 'snow_tube';
  const isBoard = rideId === 'snowboard';
  const isWide =
    rideId === 'armoured_tank' ||
    rideId === 'hover_glider' ||
    rideId === 'anti_grav_pod' ||
    rideId === 'ice_drifter';
  const lateralHalf = isTube ? 0.62 : isBoard ? 0.25 : isWide ? 0.58 : 0.44;
  const deckY = isBoard ? 0.1 : isTube ? 0.25 : rideId === 'anti_grav_pod' ? 0.34 : 0.26;
  const rearZ = isTube ? 0.64 : 0.88;
  const frontZ = isTube ? -0.66 : -0.95;

  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: evoLv >= 6 ? 1.8 : 1.15,
    roughness: 0.18,
    metalness: 0.35,
  });
  const matLegendGold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: evoLv >= 6 ? 1.0 : 0.2,
    roughness: 0.18,
    metalness: 0.88,
  });
  const matArmor = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.78,
  });

  const compLevels = visualSpec?.componentLevels;
  const hasTractionSlot = equipped ? equipped.traction !== null : true;
  const hasSteerSlot = equipped ? equipped.steering !== null : true;
  const hasSuspSlot = equipped ? equipped.suspension !== null : true;
  const hasFrameSlot = equipped ? equipped.frame !== null : true;
  const hasEngineSlot = equipped ? equipped.engine !== null || equipped.boost_chamber !== null : true;
  const hasAeroSlot = equipped ? equipped.aero !== null : true;
  const hasCoreSlot = equipped ? equipped.energy_core !== null : true;

  // L2+ (or upgraded Traction Lv 2+): Chrome runner wear-plates / wide powder skis
  const tractionEq = equipped?.traction;
  if (hasTractionSlot && (evoLv >= 2 || (compLevels?.traction ?? 1) >= 2)) {
    const isWide = tractionEq === 'trac_powder_skis';
    for (const side of [-1, 1]) {
      const edgePlate = new THREE.Mesh(
        new THREE.BoxGeometry(isWide ? 0.14 : 0.06, 0.04, isTube ? 1.05 : 1.55),
        tractionEq === 'trac_tungsten_edge' ? matSteel : matTrimAlloy,
      );
      edgePlate.position.set(side * (lateralHalf + 0.02), 0.045, 0.04);
      edgePlate.castShadow = true;
      group.add(edgePlate);
    }
  }

  // L2+ (or upgraded Steering Lv 2+): Pro billet steering linkage crossbar
  const steerEq = equipped?.steering;
  if (hasSteerSlot && (evoLv >= 2 || (compLevels?.steering ?? 1) >= 2) && !isBoard) {
    const proBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, lateralHalf * 1.9, 10),
      steerEq === 'steer_drift_link' ? matCyanGlow : matTrimAlloy,
    );
    proBar.rotation.z = Math.PI * 0.5;
    proBar.position.set(0, deckY + 0.22, frontZ * 0.85);
    group.add(proBar);
  }

  // L3+ (or upgraded Suspension Lv 2+): Twin helical coil-over suspension dampers
  const suspEq = equipped?.suspension;
  if (hasSuspSlot && (evoLv >= 3 || (compLevels?.suspension ?? 1) >= 2)) {
    const springMat = suspEq === 'susp_stiff_race' ? matLegendGold : matTrimAlloy;
    for (const side of [-1, 1]) {
      const damper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.22, 8),
        matDarkMetal,
      );
      damper.position.set(side * (lateralHalf * 0.82), 0.13, 0.22);
      damper.rotation.z = side * 0.2;
      group.add(damper);

      for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.016, 6, 12),
          springMat,
        );
        coil.rotation.x = Math.PI * 0.5;
        coil.position.set(side * (lateralHalf * 0.82), 0.09 + ringIdx * 0.045, 0.22);
        group.add(coil);
      }
    }
  }

  // L4+ (or upgraded Frame Lv 2+): Protective Titanium Roll Cage / Carbon Spine + Nose Bumper
  const frameEq = equipped?.frame;
  if (hasFrameSlot && (evoLv >= 4 || (compLevels?.frame ?? 1) >= 2)) {
    const isHeavy = frameEq === 'frame_titanium_cage';
    const cageRadius = isHeavy ? 0.044 : 0.032;
    const cageMat = isHeavy ? matArmor : matTrimAlloy;

    // Front reinforced bumper arc
    const noseArcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-lateralHalf * 0.9, deckY, frontZ * 0.6),
      new THREE.Vector3(-lateralHalf * 0.5, deckY + 0.08, frontZ * 1.15),
      new THREE.Vector3(lateralHalf * 0.5, deckY + 0.08, frontZ * 1.15),
      new THREE.Vector3(lateralHalf * 0.9, deckY, frontZ * 0.6),
    ]);
    const bumper = new THREE.Mesh(
      new THREE.TubeGeometry(noseArcCurve, 14, cageRadius, 8, false),
      cageMat,
    );
    bumper.castShadow = true;
    group.add(bumper);

    // Rear protective roll hoop (scaled cleanly behind Pip)
    if (isHeavy || evoLv >= 4) {
      const rollCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-lateralHalf * 0.88, deckY, rearZ * 0.25),
        new THREE.Vector3(-lateralHalf * 0.68, deckY + 0.72, rearZ * 0.65),
        new THREE.Vector3(0, deckY + 0.82, rearZ * 0.72),
        new THREE.Vector3(lateralHalf * 0.68, deckY + 0.72, rearZ * 0.65),
        new THREE.Vector3(lateralHalf * 0.88, deckY, rearZ * 0.25),
      ]);
      const hoop = new THREE.Mesh(
        new THREE.TubeGeometry(rollCurve, 16, cageRadius, 8, false),
        cageMat,
      );
      hoop.castShadow = true;
      group.add(hoop);
    }
  }

  // L5+ (or upgraded Engine / Boost Chamber Lv 2+): Twin Rear Afterburner Thrusters
  const boostEq = equipped?.boost_chamber;
  if (
    hasEngineSlot &&
    (evoLv >= 5 || (compLevels?.engine ?? 1) >= 2 || (compLevels?.boost_chamber ?? 1) >= 2)
  ) {
    const nozzleGlow =
      boostEq === 'boost_rapid_valve'
        ? matCyanGlow
        : new THREE.MeshStandardMaterial({
            color: 0xf97316,
            emissive: 0xea580c,
            emissiveIntensity: 1.5,
            roughness: 0.2,
          });

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(lateralHalf * 0.9, 0.16, 0.34),
      matArmor,
    );
    housing.position.set(0, deckY + 0.08, rearZ * 0.76);
    housing.castShadow = true;
    group.add(housing);

    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.11, 0.32, 12),
        matSteel,
      );
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(side * (lateralHalf * 0.48), deckY + 0.12, rearZ * 0.92);
      pod.castShadow = true;
      group.add(pod);

      const coreGlow = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.18, 10),
        nozzleGlow,
      );
      coreGlow.rotation.x = Math.PI * 0.5;
      coreGlow.position.set(side * (lateralHalf * 0.48), deckY + 0.12, rearZ * 1.12);
      group.add(coreGlow);
    }
  }

  // L5+ / L6 Legendary (or upgraded Aero Lv 2+): Sculpted Aero Wings + Winglets
  const aeroEq = equipped?.aero;
  if (hasAeroSlot && (evoLv >= 5 || (compLevels?.aero ?? 1) >= 2)) {
    const isStunt = aeroEq === 'aero_stunt_winglets';
    const span = evoLv >= 6 ? lateralHalf * 2.55 : lateralHalf * 2.1;
    const rearWing = new THREE.Mesh(
      new THREE.BoxGeometry(span, 0.045, isStunt ? 0.28 : 0.22),
      evoLv >= 6 ? matLegendGold : matTrimAlloy,
    );
    rearWing.position.set(0, deckY + (evoLv >= 6 ? 0.52 : 0.42), rearZ * 0.95);
    rearWing.castShadow = true;
    group.add(rearWing);

    // Angled side aero winglets
    for (const side of [-1, 1]) {
      const winglet = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.2, 0.38),
        evoLv >= 6 ? matLegendGold : matTrimAlloy,
      );
      winglet.position.set(side * (span * 0.5), deckY + (evoLv >= 6 ? 0.54 : 0.44), rearZ * 0.95);
      winglet.rotation.z = side * -0.25;
      group.add(winglet);
    }
  }

  // L6 Legendary (or upgraded Energy Core Lv 3+): Glowing Energy Core Reactor + Halo
  const coreEq = equipped?.energy_core;
  if (hasCoreSlot && (evoLv >= 6 || (compLevels?.energy_core ?? 1) >= 3)) {
    const isApexCore = coreEq === 'core_solar_apex' || evoLv >= 6;
    const reactorMat = isApexCore ? matLegendGold : matCyanGlow;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(evoLv >= 6 ? 0.14 : 0.1, 0),
      reactorMat,
    );
    orb.position.set(0, deckY + 0.28, rearZ * 0.62);
    group.add(orb);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(evoLv >= 6 ? 0.22 : 0.16, 0.022, 8, 18),
      matCyanGlow,
    );
    haloRing.position.set(0, deckY + 0.28, rearZ * 0.62);
    group.add(haloRing);
  }

  return group;
}

/**
 * Builds Frostbite Summit Lodge (starting gate) or Village Finish Cabin.
 */
export function buildAlpineLodge(woodTex: THREE.Texture): THREE.Group {
  const lodge = new THREE.Group();

  const matLog = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const matStone = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.9,
    metalness: 0.05,
  });
  const matSnowRoof = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.85,
    metalness: 0.0,
  });
  const matWindow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.1, 8.4), matStone);
  base.position.set(0, 0.55, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  lodge.add(base);

  // Main timber cabin body
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.4, 7.6), matLog);
  cabin.position.set(0, 3.3, 0);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  lodge.add(cabin);

  // Steep A-frame pitched snow roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-6.2, 0);
  roofShape.lineTo(0, 3.8);
  roofShape.lineTo(6.2, 0);
  roofShape.lineTo(5.6, -0.45);
  roofShape.lineTo(0, 3.15);
  roofShape.lineTo(-5.6, -0.45);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 9.0,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.12,
  });
  roofGeo.translate(0, 5.4, -4.5);
  const roof = new THREE.Mesh(roofGeo, matSnowRoof);
  roof.castShadow = true;
  roof.receiveShadow = true;
  lodge.add(roof);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.3), matStone);
  chimney.position.set(3.2, 7.6, -1.6);
  chimney.castShadow = true;
  lodge.add(chimney);

  // Warm glowing hearth windows
  for (const xPos of [-2.8, 2.8]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 0.2), matWindow);
    win.position.set(xPos, 3.3, -3.82);
    lodge.add(win);
  }

  // Timber front porch door frame
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 2.8, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 }),
  );
  door.position.set(0, 2.5, -3.82);
  lodge.add(door);

  return lodge;
}

/**
 * Builds the Checkered Frostbite Village Finish Arch spanning the trail.
 */
export function buildFinishArch(
  woodTex: THREE.Texture,
  bannerTex: THREE.Texture,
): THREE.Group {
  const arch = new THREE.Group();

  const matWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex,
    roughness: 0.78,
  });
  const matBanner = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    roughness: 0.45,
  });
  const matFlagRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.55,
  });

  // Left & Right timber pillars
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 7.2, 10),
      matWood,
    );
    pillar.position.set(side * 9.5, 3.6, 0);
    pillar.castShadow = true;
    arch.add(pillar);

    const pennant = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.8, 4),
      matFlagRed,
    );
    pennant.position.set(side * 9.5, 8.1, 0);
    arch.add(pennant);
  }

  // Overhead crossbeam + checkered FINISH banner
  const beam = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.65, 0.65), matWood);
  beam.position.set(0, 7.0, 0);
  beam.castShadow = true;
  arch.add(beam);

  const banner = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.3, 0.24), matBanner);
  banner.position.set(0, 5.75, 0);
  banner.castShadow = true;
  arch.add(banner);

  return arch;
}

/**
 * Builds a terrain-conformed curved wood kicker or snow booter ramp whose visual
 * top deck matches groundHeightAt(x, z) to the millimeter at every point.
 */
export function buildRampMesh(
  ramp: RampDef,
  woodTex: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();

  const segL = 12;
  const halfW = ramp.width * 0.5;
  const halfL = ramp.length * 0.5;
  const cos = Math.cos(ramp.yaw);
  const sin = Math.sin(ramp.yaw);

  const toWorld = (lx: number, lz: number): [number, number] => {
    const wx = ramp.x + lx * cos + lz * sin;
    const wz = ramp.z - lx * sin + lz * cos;
    return [wx, wz];
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    u0: [number, number],
    u1: [number, number],
    u2: [number, number],
    u3: [number, number],
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    uvs.push(...u0, ...u1, ...u2, ...u3);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const leftTop: [number, number, number][] = [];
  const rightTop: [number, number, number][] = [];
  const leftBot: [number, number, number][] = [];
  const rightBot: [number, number, number][] = [];

  for (let i = 0; i <= segL; i++) {
    const t = i / segL; // 0 = uphill entry (+halfL), 1 = downhill lip (-halfL)
    const lz = halfL - t * ramp.length;
    const hOffset = Math.pow(t, 1.45) * ramp.height;

    const [lxW, lzW] = toWorld(-halfW, lz);
    const [rxW, rzW] = toWorld(halfW, lz);
    const lyBase = baseTerrainHeightAt(lxW, lzW);
    const ryBase = baseTerrainHeightAt(rxW, rzW);

    leftTop.push([lxW, lyBase + hOffset + 0.02, lzW]);
    rightTop.push([rxW, ryBase + hOffset + 0.02, rzW]);
    leftBot.push([lxW, lyBase - 0.35, lzW]);
    rightBot.push([rxW, ryBase - 0.35, rzW]);
  }

  for (let i = 0; i < segL; i++) {
    const v0 = i / segL;
    const v1 = (i + 1) / segL;
    // Top deck (facing +Y)
    pushQuad(
      leftTop[i],
      leftTop[i + 1],
      rightTop[i + 1],
      rightTop[i],
      [0, v0],
      [0, v1],
      [1, v1],
      [1, v0],
    );
    // Left side skirt
    pushQuad(
      leftBot[i],
      leftBot[i + 1],
      leftTop[i + 1],
      leftTop[i],
      [0, v0],
      [0, v1],
      [1, v1],
      [1, v0],
    );
    // Right side skirt
    pushQuad(
      rightTop[i],
      rightTop[i + 1],
      rightBot[i + 1],
      rightBot[i],
      [0, v0],
      [0, v1],
      [1, v1],
      [1, v0],
    );
  }

  // Front vertical lip wall (downhill end at index segL)
  pushQuad(
    leftTop[segL],
    leftBot[segL],
    rightBot[segL],
    rightTop[segL],
    [0, 1],
    [0, 0],
    [1, 0],
    [1, 1],
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat =
    ramp.kind === 'wood_kicker'
      ? new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: woodTex,
          roughness: 0.68,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: 0xeaf4ff,
          roughness: 0.5,
          side: THREE.DoubleSide,
        });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Curved orange hazard guide rails hugging the exact top edge of the ramp
  const matRail = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.38,
  });

  for (const pts of [leftTop, rightTop]) {
    const curvePts = pts.map(([x, y, z]) => new THREE.Vector3(x, y + 0.14, z));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const railGeo = new THREE.TubeGeometry(curve, 14, 0.13, 6, false);
    const railMesh = new THREE.Mesh(railGeo, matRail);
    railMesh.castShadow = true;
    group.add(railMesh);
  }

  return group;
}

/**
 * Builds an alpine hearth campfire with stone ring, crossed logs, and animated flame mesh.
 */
export function buildCampfire(woodTex: THREE.Texture): {
  group: THREE.Group;
  flame: THREE.Mesh;
  emberLight: THREE.Mesh;
} {
  const group = new THREE.Group();
  const matStone = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const matLog = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodTex, roughness: 0.85 });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), matStone);
    stone.position.set(Math.cos(a) * 0.95, 0.16, Math.sin(a) * 0.95);
    stone.scale.set(1.1, 0.7, 1.0);
    group.add(stone);
  }

  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 7), matLog);
    log.position.set(0, 0.24, 0);
    log.rotation.z = Math.PI * 0.36;
    log.rotation.y = (i / 4) * Math.PI;
    group.add(log);
  }

  const emberLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }),
  );
  emberLight.scale.set(1.2, 0.45, 1.2);
  emberLight.position.set(0, 0.18, 0);
  group.add(emberLight);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.25, 7),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 }),
  );
  flame.position.set(0, 0.72, 0);
  group.add(flame);

  return { group, flame, emberLight };
}

/**
 * Builds a stylized 3-tier alpine snowman prop with top hat, carrot nose, and scarf.
 */
export function buildSnowman(): THREE.Group {
  const group = new THREE.Group();
  const matSnow = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const matHat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const matScarf = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.75 });
  const matCarrot = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });

  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12), matSnow);
  bot.position.set(0, 0.62, 0);
  bot.castShadow = true;
  group.add(bot);

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), matSnow);
  mid.position.set(0, 1.56, 0);
  mid.castShadow = true;
  group.add(mid);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), matSnow);
  head.position.set(0, 2.26, 0);
  head.castShadow = true;
  group.add(head);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 8, 16), matScarf);
  scarf.rotation.x = Math.PI * 0.5;
  scarf.position.set(0, 1.96, 0);
  group.add(scarf);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), matCarrot);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, 2.26, 0.42);
  group.add(nose);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 14), matHat);
  brim.position.set(0, 2.58, 0);
  group.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.45, 14), matHat);
  crown.position.set(0, 2.82, 0);
  group.add(crown);

  return group;
}

/**
 * Builds a terrain-hugging timber bridge framing the trail over glacial crossings.
 */
export function buildTimberBridge(
  centerZ: number,
  width: number,
  length: number,
  woodTex: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();
  const matWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex,
    roughness: 0.78,
  });
  const matStone = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
  });

  const cx = baseTerrainHeightAt; // reference kept concise
  void cx;

  const plankCount = 10;
  const halfW = width * 0.5;
  const halfL = length * 0.5;

  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    const z = centerZ + halfL - t * length;
    const xCenter = trailCenterX(z);
    const yL = baseTerrainHeightAt(xCenter - halfW * 0.5, z);
    const yR = baseTerrainHeightAt(xCenter + halfW * 0.5, z);
    const yMid = (yL + yR) * 0.5;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.14, (length / plankCount) * 0.84),
      matWood,
    );
    plank.position.set(xCenter, yMid + 0.03, z);
    plank.rotation.x = -0.22;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Timber guard rails + stone piers along outer bridge edges (leaving full 22m deck clear!)
  for (const side of [-1, 1]) {
    const zPts = [centerZ + halfL, centerZ, centerZ - halfL];
    const railPts: THREE.Vector3[] = [];
    for (const pz of zPts) {
      const pxCenter = trailCenterX(pz);
      const px = pxCenter + side * (halfW - 0.35);
      const py = baseTerrainHeightAt(px, pz);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.9, 0.55), matStone);
      post.position.set(px, py + 0.85, pz);
      post.castShadow = true;
      group.add(post);

      railPts.push(new THREE.Vector3(px, py + 1.65, pz));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.14, 6, false), matWood);
    rail.castShadow = true;
    group.add(rail);
  }

  return group;
}

/**
 * Builds a glowing crystalline glacial ice arch landmark spanning the center trail.
 */
export function buildIceArch(): THREE.Group {
  const arch = new THREE.Group();
  const matIce = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.16,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12.5, -0.5, 0),
    new THREE.Vector3(-11.0, 5.2, -1.2),
    new THREE.Vector3(-5.0, 9.2, -2.0),
    new THREE.Vector3(0, 10.2, -2.2),
    new THREE.Vector3(5.0, 9.2, -2.0),
    new THREE.Vector3(11.0, 5.2, -1.2),
    new THREE.Vector3(12.5, -0.5, 0),
  ]);

  const span = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, 28, 1.45, 7, false),
    matIce,
  );
  span.castShadow = true;
  arch.add(span);

  // Hanging icicle spikes along the top of the arch
  for (let i = -3; i <= 3; i++) {
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.9, 6), matIce);
    icicle.position.set(i * 2.2, 8.8 - Math.abs(i) * 0.65, -2.0);
    icicle.rotation.x = Math.PI;
    arch.add(icicle);
  }

  return arch;
}

/**
 * Builds a steel ski-lift support pylon + crossarm.
 */
export function buildSkiLiftPylon(): THREE.Group {
  const group = new THREE.Group();
  const matSteel = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.45,
    metalness: 0.65,
  });
  const matAccent = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
  });

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 16, 8), matSteel);
  tower.position.set(0, 8, 0);
  tower.castShadow = true;
  group.add(tower);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 0.45), matSteel);
  arm.position.set(0, 15.6, 0);
  group.add(arm);

  for (const sx of [-2.4, 2.4]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12), matAccent);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(sx, 15.8, 0);
    group.add(wheel);
  }

  return group;
}

/**
 * Builds a cozy alpine gondola / ski-lift chair suspended below the overhead cable.
 */
export function buildSkiLiftChair(): THREE.Group {
  const chair = new THREE.Group();
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
  const matSeat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), matSteel);
  hanger.position.set(0, -1.3, 0);
  chair.add(hanger);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.8), matSeat);
  bench.position.set(0, -2.55, 0);
  chair.add(bench);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.16), matSeat);
  back.position.set(0, -2.1, 0.36);
  chair.add(back);

  return chair;
}

/**
 * Builds distinct 3D props for the 4 SLIDEWILD booster types grounded at local terrain height.
 */
export function buildBoosterMesh(booster: BoosterDef): THREE.Group {
  const group = new THREE.Group();
  const baseY = baseTerrainHeightAt(booster.x, booster.z);
  const aheadY = baseTerrainHeightAt(
    booster.x - Math.sin(booster.yaw) * 2,
    booster.z - Math.cos(booster.yaw) * 2,
  );
  const behindY = baseTerrainHeightAt(
    booster.x + Math.sin(booster.yaw) * 2,
    booster.z + Math.cos(booster.yaw) * 2,
  );
  const slopePitch = Math.atan2(aheadY - behindY, 4);

  group.position.set(booster.x, baseY + 0.06, booster.z);
  group.rotation.set(slopePitch, booster.yaw, 0, 'YXZ');

  if (booster.type === 'turbo_pad') {
    const matFrame = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.5,
    });
    const matGlow = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(booster.width, 0.14, booster.length),
      matFrame,
    );
    deck.receiveShadow = true;
    group.add(deck);

    // Three glowing forward chevrons pointing -Z
    for (let k = -1; k <= 1; k++) {
      const zOff = k * 2.0;
      for (const side of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.46), matGlow);
        bar.position.set(side * 0.72, 0.1, zOff + 0.35);
        bar.rotation.y = side * 0.58;
        group.add(bar);
      }
    }
  } else if (booster.type === 'nitro_gate') {
    const matPylon = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.6,
    });
    const matCyan = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    const halfW = booster.width * 0.48;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 4.6, 10), matPylon);
      post.position.set(side * halfW, 2.2, 0);
      post.castShadow = true;
      group.add(post);

      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.32), matCyan);
      beacon.position.set(side * (halfW - 0.18), 2.3, 0);
      group.add(beacon);
    }

    const header = new THREE.Mesh(
      new THREE.BoxGeometry(booster.width + 0.4, 0.52, 0.65),
      matCyan,
    );
    header.position.set(0, 4.5, 0);
    group.add(header);
  } else if (booster.type === 'air_geyser') {
    const matRim = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      roughness: 0.5,
      metalness: 0.35,
    });
    const matVortex = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.3, 10, 24), matRim);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, 0.14, 0);
    group.add(ring);

    const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.16, 8, 22), matVortex);
    innerGlow.rotation.x = Math.PI * 0.5;
    innerGlow.position.set(0, 0.22, 0);
    group.add(innerGlow);

    const plume = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 14, 1, true), matVortex);
    plume.rotation.x = Math.PI;
    plume.position.set(0, 1.85, 0);
    group.add(plume);
  } else if (booster.type === 'powder_shield') {
    const matPost = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.6,
      metalness: 0.25,
    });
    const matGold = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.75,
    });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 2.2, 8),
        matPost,
      );
      post.position.set(side * 2.75, 1.1, 0);
      group.add(post);
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.26, 12, 28), matGold);
    ring.position.set(0, 2.85, 0);
    ring.castShadow = true;
    group.add(ring);
  } else if (booster.type === 'hyper_boost') {
    const matBase = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.65 });
    const matPink = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.7,
      roughness: 0.18,
    });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(booster.width, 0.18, booster.length), matBase);
    group.add(pad);
    for (let k = -1; k <= 1; k++) {
      for (const side of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.55), matPink);
        bar.position.set(side * 0.85, 0.14, k * 2.1 + 0.35);
        bar.rotation.y = side * 0.62;
        group.add(bar);
      }
    }
  } else if (booster.type === 'mega_ramp') {
    const matRamp = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const matRail = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(booster.width, 0.3, booster.length), matRamp);
    wedge.rotation.x = 0.26;
    wedge.position.set(0, 0.9, 0);
    group.add(wedge);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, booster.length), matRail);
      rail.rotation.x = 0.26;
      rail.position.set(side * (booster.width * 0.48), 1.12, 0);
      group.add(rail);
    }
  } else if (booster.type === 'magnet_field') {
    const matMag = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 1.4,
      roughness: 0.22,
    });
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.8, 10), matMag);
      pylon.position.set(side * 2.4, 1.4, 0);
      group.add(pylon);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 10, 26), matMag);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.set(0, 0.45, 0);
    group.add(halo);
  } else if (booster.type === 'shockwave_pulse') {
    const matPulse = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), matPulse);
    group.add(dome);
    for (const r of [1.75, 2.65]) {
      const wave = new THREE.Mesh(new THREE.TorusGeometry(r, 0.11, 8, 26), matPulse);
      wave.rotation.x = Math.PI * 0.5;
      wave.position.y = 0.14;
      group.add(wave);
    }
  } else if (booster.type === 'invincible_shield') {
    const matPrism = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.7,
    });
    const hexRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.24, 6, 6), matPrism);
    hexRing.position.set(0, 2.95, 0);
    group.add(hexRing);
  } else if (booster.type === 'gravity_flip') {
    const matGrav = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.85,
    });
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.2, 10, 28), matGrav);
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.25;
    group.add(baseRing);
    for (const side of [-1, 1]) {
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), matGrav);
      spire.position.set(side * 2.5, 2.1, 0);
      group.add(spire);
    }
  } else if (booster.type === 'ice_path') {
    const matCrystal = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.86,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(booster.width, 0.12, booster.length), matCrystal);
    strip.position.y = 0.04;
    group.add(strip);
  } else {
    // warp_portal
    const matOuter = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 1.6,
      roughness: 0.18,
    });
    const matCore = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.28, 12, 28), matOuter);
    portalRing.position.set(0, 3.0, 0);
    group.add(portalRing);
    const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(2.65, 24), matCore);
    portalDisc.position.set(0, 3.0, 0);
    group.add(portalDisc);
  }

  return group;
}

/**
 * Builds distinct iconic 3D armor, crests, wings, horns, or sovereign halos for each of the 5 Mountain Bosses.
 */
export function buildBossCrownAura(
  accentHex = '#facc15',
  bossId?: 'boss_baron' | 'boss_queen' | 'boss_yeti' | 'boss_phantom' | 'boss_king',
): THREE.Group {
  const group = new THREE.Group();
  const matGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.85,
  });
  const matDarkArmor = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.75,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 8, 24), matGold);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 0.08;
  group.add(ring);

  if (bossId === 'boss_baron') {
    // Baron Frostbite: twin shoulder mortar pods + heavy fortress crest
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8), matDarkArmor);
      pod.position.set(s * 0.62, 1.32, -0.05);
      pod.rotation.x = -0.35;
      group.add(pod);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 8), matGold);
      tip.position.set(s * 0.62, 1.56, -0.16);
      tip.rotation.x = -Math.PI * 0.35;
      group.add(tip);
    }
    const fortress = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.42), matGold);
    fortress.position.y = 1.98;
    group.add(fortress);
  } else if (bossId === 'boss_queen') {
    // Kestrel Velocity: swept twin ice-blade wings + razor visor crest
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.25, 4), matGold);
      wing.position.set(s * 0.78, 1.25, 0.25);
      wing.rotation.z = -s * 1.05;
      wing.rotation.x = 0.45;
      group.add(wing);
    }
    const tiara = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), matGold);
    tiara.position.y = 1.95;
    group.add(tiara);
  } else if (bossId === 'boss_yeti') {
    // Yeti Shredder: twin curved mammoth horns + spiked boulder shoulders
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 6), matGold);
      horn.position.set(s * 0.36, 1.88, 0);
      horn.rotation.z = -s * 0.52;
      group.add(horn);
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), matDarkArmor);
      shoulder.position.set(s * 0.65, 1.28, 0);
      group.add(shoulder);
    }
  } else if (bossId === 'boss_phantom') {
    // Valkyrie Blade: tilted triple saw-halo + stealth cape fins
    const sawRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 16), matGold);
    sawRing.position.set(0, 1.45, 0.45);
    sawRing.rotation.x = 0.4;
    group.add(sawRing);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.36), matDarkArmor);
      fin.position.set(s * 0.48, 1.15, 0.45);
      fin.rotation.y = s * 0.35;
      group.add(fin);
    }
  } else {
    // Commander Zero (or default): floating multi-ring sovereign crown & prism
    const upperHalo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 24), matGold);
    upperHalo.rotation.x = Math.PI * 0.5;
    upperHalo.position.y = 1.92;
    group.add(upperHalo);
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), matGold);
    prism.position.y = 2.22;
    group.add(prism);
  }

  return group;
}

/**
 * Wide clear-span Crystalline Ice Cave Tunnel along the mid-mountain glacier pass.
 * Interior clearance is 25m wide x 13.5m high so high-speed riders never clip.
 */
export function buildIceCaveTunnel(): THREE.Group {
  const group = new THREE.Group();

  const matIceWall = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.18,
    transparent: true,
    opacity: 0.84,
    flatShading: true,
  });
  const matDeepIce = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.4,
    roughness: 0.2,
    metalness: 0.25,
  });
  const matSnowCap = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
  });

  const archOffsets = [-16, -8, 0, 8, 16];
  const archSpanX = 13.6;
  const archHeight = 13.5;

  for (let i = 0; i < archOffsets.length; i++) {
    const zOff = archOffsets[i];
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(archSpanX, 1.35, 6, 18, Math.PI),
      matIceWall,
    );
    rib.position.set(0, 0, zOff);
    rib.scale.set(1, archHeight / archSpanX, 1.25);
    rib.castShadow = true;
    group.add(rib);

    for (const side of [-1, 1]) {
      const crystalBase = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 7.5, 6),
        matDeepIce,
      );
      crystalBase.position.set(side * (archSpanX + 0.8), 3.4, zOff);
      crystalBase.rotation.z = side * 0.18;
      group.add(crystalBase);

      const snowMound = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.4, 0),
        matSnowCap,
      );
      snowMound.scale.set(1.2, 0.55, 1.4);
      snowMound.position.set(side * (archSpanX + 1.4), 0.3, zOff);
      group.add(snowMound);
    }

    // Dangling icicles high on the arch crown (well above rider height)
    for (let k = -2; k <= 2; k++) {
      const ang = Math.PI * 0.5 + k * 0.22;
      const ix = Math.cos(ang) * (archSpanX - 0.8);
      const iy = Math.sin(ang) * (archHeight - 0.8);
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.65, 5), matIceWall);
      icicle.rotation.x = Math.PI;
      icicle.position.set(ix, iy - 0.65, zOff);
      group.add(icicle);
    }
  }

  return group;
}

/**
 * Scenic Frozen Alpine Lake placed cleanly alongside the valley approach near Finish Village.
 */
export function buildFrozenLake(): THREE.Group {
  const group = new THREE.Group();

  const matLakeIce = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.38,
  });
  const matFrostRing = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.55,
  });
  const matBank = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.86,
  });

  const surface = new THREE.Mesh(new THREE.CircleGeometry(14, 32), matLakeIce);
  surface.rotation.x = -Math.PI * 0.5;
  surface.scale.set(1.25, 1.0, 1.55);
  surface.position.y = 0.06;
  surface.receiveShadow = true;
  group.add(surface);

  const crackRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.1, 28), matFrostRing);
  crackRing.rotation.x = -Math.PI * 0.5;
  crackRing.scale.set(1.2, 1.0, 1.45);
  crackRing.position.y = 0.08;
  group.add(crackRing);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(14.1, 0.95, 8, 28), matBank);
  rim.rotation.x = Math.PI * 0.5;
  rim.scale.set(1.25, 1.55, 0.55);
  rim.position.y = 0.15;
  group.add(rim);

  return group;
}

/**
 * Destructible Crystalline Ice Barrier for tactical cover in Snowdown.
 */
export function buildIceBarrierMesh(
  radius: number,
  height: number,
): { group: THREE.Group; core: THREE.Group } {
  const group = new THREE.Group();
  const core = new THREE.Group();

  const matIce = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.22,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const matBase = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
  });

  const baseMound = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 1.12, 0.55, 8),
    matBase,
  );
  baseMound.position.y = 0.25;
  group.add(baseMound);

  const mainPrism = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.45, radius * 0.88, height, 6),
    matIce,
  );
  mainPrism.position.y = height * 0.5;
  mainPrism.castShadow = true;
  core.add(mainPrism);

  for (const side of [-1, 1]) {
    const shard = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.38, height * 0.85, 5),
      matIce,
    );
    shard.position.set(side * radius * 0.48, height * 0.42, 0.12);
    shard.rotation.z = side * -0.22;
    core.add(shard);
  }

  group.add(core);
  return { group, core };
}

/**
 * Swirling snowdrift mist dome indicating tactical Stealth Zones in Snowdown.
 */
export function buildStealthDriftMesh(radius: number): THREE.Group {
  const group = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.35, radius, 36),
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.15;
  group.add(ring);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  dome.scale.set(1, 0.38, 1);
  group.add(dome);

  return group;
}

/**
 * Pulsing Cryo Geyser Hazard Vent for Snowdown Arena.
 */
export function buildGeyserVentMesh(
  radius: number,
): { group: THREE.Group; ring: THREE.Mesh; plume: THREE.Mesh } {
  const group = new THREE.Group();

  const crater = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.35, 0.28, 7, 16),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }),
  );
  crater.rotation.x = Math.PI * 0.5;
  crater.position.y = 0.12;
  group.add(crater);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.25, radius, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.18;
  group.add(ring);

  const plume = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.28, radius * 0.62, 9.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  plume.position.y = 4.75;
  plume.visible = false;
  group.add(plume);

  return { group, ring, plume };
}

/**
 * Ground Telegraph Ring + Signature Boss Attack Hazard visual for Boss Duels.
 */
export function buildBossHazardMesh(
  kind: BossHazardKind,
  radius: number,
): { group: THREE.Group; ring: THREE.Mesh; core: THREE.Mesh } {
  const group = new THREE.Group();

  const colorMap: Record<BossHazardKind, number> = {
    mortar_ring: 0xfacc15,
    ice_lance: 0x38bdf8,
    boulder_quake: 0xf97316,
    sawblade_line: 0xf43f5e,
    plasma_orb: 0xc084fc,
  };
  const colHex = colorMap[kind] ?? 0xf43f5e;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.32, radius, 28),
    new THREE.MeshBasicMaterial({
      color: colHex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.16;
  group.add(ring);

  let coreGeo: THREE.BufferGeometry;
  if (kind === 'ice_lance') {
    coreGeo = new THREE.ConeGeometry(radius * 0.32, 6.2, 6);
  } else if (kind === 'boulder_quake') {
    coreGeo = new THREE.DodecahedronGeometry(radius * 0.42, 0);
  } else if (kind === 'sawblade_line') {
    coreGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.36, 14);
  } else {
    coreGeo = new THREE.SphereGeometry(radius * 0.34, 12, 10);
  }

  const core = new THREE.Mesh(
    coreGeo,
    new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    }),
  );
  core.position.y = kind === 'ice_lance' ? 3.1 : 1.3;
  core.visible = false;
  group.add(core);

  return { group, ring, core };
}



