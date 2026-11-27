import * as THREE from 'three';
import { ITEM_CATALOG, TATTOO_CATALOG } from '../../shared/items';
import type { CustomizationState, EquipmentLoadout } from '../../shared/types';
import { buildWeaponMesh } from './WeaponMeshes';

export class OperatorRig {
  public readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private weaponMount = new THREE.Group();
  private flashlightMount = new THREE.Group();
  private laserLine: THREE.Line;
  private spotlight: THREE.SpotLight | null = null;
  private spotTarget = new THREE.Object3D();

  private currentSignature = '';
  private recoilOffset = 0;

  constructor(withFlashlight = false) {
    this.root.add(this.bodyPivot);
    this.bodyPivot.add(this.torsoGroup, this.headGroup, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);

    this.leftLeg.position.set(-0.145, 0.78, 0);
    this.rightLeg.position.set(0.145, 0.78, 0);
    this.torsoGroup.position.set(0, 1.08, 0);
    this.headGroup.position.set(0, 1.56, 0);
    this.leftArm.position.set(-0.285, 1.33, 0);
    this.rightArm.position.set(0.285, 1.33, 0);

    this.rightArm.add(this.weaponMount);
    this.weaponMount.position.set(-0.12, -0.14, 0.34);

    // Tactical Laser Beam
    const laserGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0.1),
      new THREE.Vector3(0, 0, 12),
    ]);
    const laserMat = new THREE.LineBasicMaterial({ color: '#d9483b', transparent: true, opacity: 0.55 });
    this.laserLine = new THREE.Line(laserGeom, laserMat);
    this.laserLine.position.set(0, 0.04, 0.25);
    this.weaponMount.add(this.laserLine);

    if (withFlashlight) {
      this.spotlight = new THREE.SpotLight('#ffe8c4', 28, 22, Math.PI / 4.2, 0.55, 1.35);
      this.spotlight.position.set(0, 0.1, 0.3);
      this.spotTarget.position.set(0, 0.0, 9.0);
      this.flashlightMount.position.set(0, 1.28, 0.25);
      this.flashlightMount.add(this.spotlight);
      this.flashlightMount.add(this.spotTarget);
      this.spotlight.target = this.spotTarget;
      this.bodyPivot.add(this.flashlightMount);
    }
  }

  public setLaserVisible(v: boolean): void {
    this.laserLine.visible = v;
  }

  public setFlashlight(on: boolean, castShadows: boolean): void {
    if (!this.spotlight) return;
    this.spotlight.visible = on;
    this.spotlight.castShadow = castShadows;
    if (castShadows && this.spotlight.shadow.mapSize.width !== 1024) {
      this.spotlight.shadow.mapSize.set(1024, 1024);
      this.spotlight.shadow.bias = -0.0015;
    }
  }

  public triggerRecoil(): void {
    this.recoilOffset = 0.12;
  }

  public syncEquipment(
    equipment: EquipmentLoadout,
    custom: CustomizationState,
    activeSlot: 1 | 2
  ): void {
    const activeWpn = activeSlot === 1 ? equipment.primaryWeapon?.itemId : equipment.secondaryWeapon?.itemId;
    const sig = JSON.stringify({
      w: activeWpn ?? 'none',
      h: equipment.head?.itemId ?? 'none',
      t: equipment.torso?.itemId ?? 'none',
      a: equipment.armor?.itemId ?? 'none',
      l: equipment.legs?.itemId ?? 'none',
      b: equipment.boots?.itemId ?? 'none',
      p: equipment.backpack?.itemId ?? 'none',
      c: custom,
    });
    if (sig === this.currentSignature) return;
    this.currentSignature = sig;

    const clearGroup = (g: THREE.Group, preserve?: Set<THREE.Object3D>) => {
      for (let i = g.children.length - 1; i >= 0; i--) {
        const ch = g.children[i];
        if (preserve?.has(ch)) continue;
        g.remove(ch);
      }
    };

    clearGroup(this.torsoGroup);
    clearGroup(this.headGroup);
    clearGroup(this.leftArm);
    clearGroup(this.rightArm, new Set([this.weaponMount]));
    clearGroup(this.leftLeg);
    clearGroup(this.rightLeg);
    clearGroup(this.weaponMount, new Set([this.laserLine]));

    const skinMat = new THREE.MeshStandardMaterial({ color: custom.skinTone, roughness: 0.7, metalness: 0.04 });
    const torsoColor = ITEM_CATALOG[equipment.torso?.itemId ?? '']?.colorHex ?? '#3c4552';
    const legsColor = ITEM_CATALOG[equipment.legs?.itemId ?? '']?.colorHex ?? '#2c3035';
    const bootsColor = ITEM_CATALOG[equipment.boots?.itemId ?? '']?.colorHex ?? '#1b1d20';
    const armorColor = ITEM_CATALOG[equipment.armor?.itemId ?? '']?.colorHex ?? null;
    const headColor = ITEM_CATALOG[equipment.head?.itemId ?? '']?.colorHex ?? '#2b3036';
    const packColor = ITEM_CATALOG[equipment.backpack?.itemId ?? '']?.colorHex ?? null;
    const accentMat = new THREE.MeshStandardMaterial({ color: custom.outfitAccent || '#e58e26', roughness: 0.4, metalness: 0.35 });

    const torsoMat = new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.72, metalness: 0.12 });
    const legsMat = new THREE.MeshStandardMaterial({ color: legsColor, roughness: 0.78, metalness: 0.08 });
    const bootsMat = new THREE.MeshStandardMaterial({ color: bootsColor, roughness: 0.58, metalness: 0.22 });
    const darkGear = new THREE.MeshStandardMaterial({ color: '#1b1f25', roughness: 0.55, metalness: 0.3 });

    // Sculpted Torso, Shoulders, Pelvis & Tactical Duty Belt
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.5, 12), torsoMat);
    chest.scale.set(1.06, 1, 0.65);
    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 10), torsoMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 0.2, 0);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.22, 12), legsMat);
    pelvis.scale.set(1.04, 1, 0.65);
    pelvis.position.set(0, -0.32, 0);

    const dutyBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.075, 12), darkGear);
    dutyBelt.scale.set(1.06, 1, 0.68);
    dutyBelt.position.set(0, -0.22, 0);

    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.11), darkGear);
    holster.position.set(0.22, -0.32, 0.02);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.12, 12), skinMat);
    collar.position.set(0, 0.31, 0);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.28), accentMat);
    stripe.position.set(0, 0.12, 0);
    this.torsoGroup.add(chest, shoulders, pelvis, dutyBelt, holster, collar, stripe);

    // Armor Plate Carrier + Mag Pouches + Shoulder Pads
    if (armorColor) {
      const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, roughness: 0.5, metalness: 0.35 });
      const isHeavy = equipment.armor?.itemId === 'armor_juggernaut';
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(isHeavy ? 0.52 : 0.44, isHeavy ? 0.48 : 0.4, isHeavy ? 0.33 : 0.3),
        armorMat
      );
      plate.position.set(0, 0.03, 0);
      this.torsoGroup.add(plate);
      for (let i = -1; i <= 1; i++) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.13, 0.065), darkGear);
        pouch.position.set(i * 0.12, -0.06, isHeavy ? 0.18 : 0.16);
        this.torsoGroup.add(pouch);
      }
      if (isHeavy) {
        const paulL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 10), armorMat);
        paulL.position.set(-0.31, 0.2, 0);
        const paulR = paulL.clone();
        paulR.position.set(0.31, 0.2, 0);
        this.torsoGroup.add(paulL, paulR);
      }
    }

    // Tactical Backpack with straps
    if (packColor) {
      const packId = equipment.backpack?.itemId;
      const w = packId === 'pack_vaultbag' ? 0.42 : packId === 'pack_assault' ? 0.35 : 0.26;
      const h = packId === 'pack_vaultbag' ? 0.54 : packId === 'pack_assault' ? 0.44 : 0.34;
      const d = packId === 'pack_vaultbag' ? 0.24 : packId === 'pack_assault' ? 0.19 : 0.14;
      const packMat = new THREE.MeshStandardMaterial({ color: packColor, roughness: 0.68, metalness: 0.15 });
      const pack = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), packMat);
      pack.position.set(0, 0.04, -0.14 - d / 2);
      const topRoll = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.42, d * 0.42, w * 0.9, 10), darkGear);
      topRoll.rotation.z = Math.PI / 2;
      topRoll.position.set(0, 0.04 + h / 2 + 0.04, -0.14 - d / 2);
      this.torsoGroup.add(pack, topRoll);
    }

    // Sculpted Head, Headset Earcups & Visor
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), skinMat);
    head.scale.set(0.94, 1.06, 1.0);
    this.headGroup.add(head);

    const maskStyle = custom.headgearStyle;
    const isHelmet = equipment.head?.itemId === 'head_tac_helmet' || equipment.head?.itemId === 'head_ops_visor';

    if (maskStyle === 'balaclava' || maskStyle === 'skullmask' || equipment.head?.itemId === 'head_cap') {
      const mask = new THREE.Mesh(
        new THREE.SphereGeometry(0.172, 18, 16),
        new THREE.MeshStandardMaterial({ color: maskStyle === 'skullmask' ? '#25282e' : '#1b2026', roughness: 0.82 })
      );
      mask.scale.set(0.95, 1.07, 1.01);
      this.headGroup.add(mask);
      const visorGoggles = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.068, 0.1),
        new THREE.MeshStandardMaterial({ color: '#14202b', emissive: '#102430', emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.9 })
      );
      visorGoggles.position.set(0, 0.035, 0.13);
      this.headGroup.add(visorGoggles);
    }

    // Tactical comms headset earcups
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 10), darkGear);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.17, 0.01, -0.01);
    const earR = earL.clone();
    earR.position.set(0.17, 0.01, -0.01);
    this.headGroup.add(earL, earR);

    if (isHelmet) {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.198, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.42, metalness: 0.48 })
      );
      helmet.position.set(0, 0.035, 0);
      const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.04), darkGear);
      nvgMount.position.set(0, 0.11, 0.185);
      this.headGroup.add(helmet, nvgMount);

      if (equipment.head?.itemId === 'head_ops_visor' || maskStyle === 'visor') {
        const glassVisor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.19, 0.1, 16, 1, true, -0.8, 1.6),
          new THREE.MeshStandardMaterial({
            color: '#63c6db',
            emissive: '#1e505e',
            emissiveIntensity: 0.45,
            roughness: 0.1,
            metalness: 0.9,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
          })
        );
        glassVisor.position.set(0, 0.02, 0.02);
        this.headGroup.add(glassVisor);
      }
    }

    // Sculpted Arms + Tattoo Sleeve + Two-Handed Grip Stance
    const tatDef = TATTOO_CATALOG.find((t) => t.id === custom.tattooId) ?? TATTOO_CATALOG[0];
    const hasTattoo = tatDef.id !== 'none';
    const tatMat = new THREE.MeshStandardMaterial({
      color: tatDef.color,
      emissive: custom.tattooId === 'tat_gold_crown' ? '#8c6918' : custom.tattooId === 'tat_cipher' ? '#703d0c' : '#000000',
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });

    const buildArm = (armGroup: THREE.Group, isLeft: boolean) => {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.16, 6, 10), torsoMat);
      upper.position.set(0, -0.09, 0.03);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.05), accentMat);
      patch.position.set(isLeft ? -0.058 : 0.058, -0.05, 0.03);
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.17, 6, 10), hasTattoo ? tatMat : skinMat);
      forearm.position.set(isLeft ? 0.07 : -0.03, -0.17, 0.17);
      forearm.rotation.x = -Math.PI / 2.4;
      forearm.rotation.z = isLeft ? -0.35 : 0.12;
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), darkGear);
      glove.position.set(isLeft ? 0.14 : -0.06, -0.2, 0.31);
      armGroup.add(upper, patch, forearm, glove);
    };
    buildArm(this.leftArm, true);
    buildArm(this.rightArm, false);

    // Sculpted Legs + Tactical Kneepads + Boots
    const buildLeg = (legGroup: THREE.Group) => {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.25, 6, 10), legsMat);
      thigh.position.set(0, -0.19, 0);
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.07), darkGear);
      knee.position.set(0, -0.35, 0.07);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.32, 10), legsMat);
      shin.position.set(0, -0.52, 0);
      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.16, 10), bootsMat);
      bootShaft.position.set(0, -0.64, 0);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.24), bootsMat);
      shoe.position.set(0, -0.73, 0.045);
      legGroup.add(thigh, knee, shin, bootShaft, shoe);
    };
    buildLeg(this.leftLeg);
    buildLeg(this.rightLeg);

    // Weapon
    if (activeWpn) {
      const wMesh = buildWeaponMesh(activeWpn, custom.weaponSkinId);
      this.weaponMount.add(wMesh);
    }

    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }

  public updatePose(
    dt: number,
    timeSec: number,
    speed: number,
    crouching: boolean,
    downed: boolean,
    yaw: number
  ): void {
    this.root.rotation.y = yaw;
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 0.9);
    this.weaponMount.position.z = 0.34 - this.recoilOffset;

    if (downed) {
      this.bodyPivot.rotation.x = -Math.PI / 2.2;
      this.bodyPivot.position.y = 0.25;
      return;
    }

    this.bodyPivot.rotation.x = crouching ? 0.22 : 0;
    this.bodyPivot.position.y = crouching ? -0.24 : 0;

    if (speed > 0.25) {
      const freq = speed > 6 ? 13 : 8.5;
      const swing = Math.sin(timeSec * freq) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.torsoGroup.position.y = 1.08 + Math.abs(Math.sin(timeSec * freq)) * 0.04;
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      this.torsoGroup.position.y = 1.08 + Math.sin(timeSec * 2.2) * 0.012;
    }
  }
}
