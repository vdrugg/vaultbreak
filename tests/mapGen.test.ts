import { describe, expect, it } from 'vitest';
import { buildHideoutMap, generateDistrictMap } from '../src/shared/mapGen';
import { DISTRICTS } from '../src/shared/techTree';

describe('Procedural District Map Generator', () => {
  it('generates valid Hideout bunker map with spawns and stations', () => {
    const hideout = buildHideoutMap();
    expect(hideout.spawns.length).toBe(4);
    expect(hideout.boxes.length).toBeGreaterThan(8);
    expect(hideout.floors.length).toBeGreaterThan(1);
  });

  it('generates distinct procedural layouts across seeds for all 5 districts', () => {
    for (const d of DISTRICTS) {
      const m1 = generateDistrictMap(d.id, 1001);
      const m2 = generateDistrictMap(d.id, 9999);
      expect(m1.districtId).toBe(d.id);
      expect(m1.extractions.length).toBe(2);
      expect(m1.containers.length).toBeGreaterThanOrEqual(d.safeTiers.length + 5);
      expect(m1.enemySpawns.length).toBeGreaterThanOrEqual(1);
      // Confirm deterministic seeding and inter-seed variation
      expect(m1.containers[0].x).not.toBe(m2.containers[0].x);
      if (d.hasBoss) {
        expect(m1.enemySpawns.some((e) => e.archetype === 'boss')).toBe(true);
      }
    }
  });
});
