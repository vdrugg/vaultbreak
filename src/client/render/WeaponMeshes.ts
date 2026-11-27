import * as THREE from 'three';
import { ITEM_CATALOG, WEAPON_SKIN_CATALOG } from '../../shared/items';

export function buildWeaponMesh(weaponId: string, skinId = 'skin_factory'): THREE.Group {
  const group = new THREE.Group();
  const def = ITEM_CATALOG[weaponId]?.weapon;
  const skin = WEAPON_SKIN_CATALOG.find((s) => s.id === skinId) ?? WEAPON_SKIN_CATALOG[0];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: skinId === 'skin_factory' && def ? def.color : skin.tintHex,
    metalness: skin.metalness,
    roughness: skin.roughness,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: '#1b1e23',
    metalness: 0.85,
    roughness: 0.35,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: '#181a1d',
    metalness: 0.15,
    roughness: 0.85,
  });

  const cls = def?.lengthClass ?? 'carbine';

  if (cls === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 0.28), bodyMat);
    slide.position.set(0, 0.04, 0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.07), gripMat);
    grip.position.set(0, -0.04, -0.02);
    grip.rotation.x = 0.2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 8), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.23);
    group.add(slide, grip, barrel);
  } else {
    const bodyLen = cls === 'smg' ? 0.38 : cls === 'shotgun' ? 0.52 : cls === 'dmr' ? 0.62 : 0.48;
    const barrelLen = cls === 'smg' ? 0.18 : cls === 'shotgun' ? 0.42 : cls === 'dmr' ? 0.46 : 0.32;

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, bodyLen), bodyMat);
    receiver.position.set(0, 0.02, bodyLen * 0.25);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.22), gripMat);
    stock.position.set(0, 0, -0.14);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.065), gripMat);
    grip.position.set(0, -0.06, 0.04);
    grip.rotation.x = 0.22;

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, cls === 'dmr' ? 0.13 : 0.18, 0.075), darkSteel);
    mag.position.set(0, -0.09, 0.18);
    mag.rotation.x = cls === 'carbine' ? -0.18 : -0.05;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, barrelLen, 8), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, bodyLen * 0.25 + bodyLen / 2 + barrelLen / 2 - 0.04);

    group.add(receiver, stock, grip, mag, barrel);

    if (def?.suppressed) {
      const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), darkSteel);
      supp.rotation.x = Math.PI / 2;
      supp.position.set(0, 0.035, barrel.position.z + barrelLen / 2 + 0.06);
      group.add(supp);
    }

    if (cls === 'dmr' || cls === 'rifle' || cls === 'carbine') {
      const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, cls === 'dmr' ? 0.22 : 0.11, 10), darkSteel);
      optic.rotation.x = Math.PI / 2;
      optic.position.set(0, 0.1, 0.14);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.021, 0.01, 10),
        new THREE.MeshBasicMaterial({ color: '#45a8b8' })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.1, 0.14 + (cls === 'dmr' ? 0.11 : 0.055));
      group.add(optic, lens);
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
    }
  });
  return group;
}
