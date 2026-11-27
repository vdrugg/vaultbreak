import { describe, expect, it } from 'vitest';
import {
  addItemToStash,
  computeOperatorStats,
  createStarterProfile,
  getBreachTier,
  makeItemStack,
} from '../src/shared/items';
import {
  craftItem,
  executePrestigeWipe,
  unlockTechNode,
  upgradeBaseModule,
} from '../src/shared/techTree';

describe('Base Progression, Breaching Tech Tree, Clothing Buffs, & Prestige Wipe', () => {
  it('computes armor, speed, noise, and backpack buffs from equipped clothing', () => {
    const p = createStarterProfile('Тест');
    const starterStats = computeOperatorStats(p.equipment, 0, 1);
    expect(starterStats.armor).toBeGreaterThan(0);
    expect(getBreachTier(p.equipment)).toBe(1);

    p.equipment.armor = makeItemStack('armor_juggernaut', 1);
    p.equipment.backpack = makeItemStack('pack_vaultbag', 1);
    p.equipment.breacher = makeItemStack('breach_cutter', 1);
    const heavyStats = computeOperatorStats(p.equipment, 1, 2);
    expect(heavyStats.armor).toBeGreaterThan(starterStats.armor + 60);
    expect(heavyStats.backpackSlots).toBe(25);
    expect(getBreachTier(p.equipment)).toBe(4);
  });

  it('requires upgrading decryption lab and studying tech before crafting Decoder MK-1', () => {
    const p = createStarterProfile('Взломщик');
    p.rubles = 50000;
    addItemToStash(p.stash, 'mat_scrap', 20);
    addItemToStash(p.stash, 'mat_electronics', 20);

    // Locked initially
    expect(craftItem(p, 'craft_decoder').ok).toBe(false);

    // Upgrade lab & research signal intercept
    expect(upgradeBaseModule(p, 'decryption_lab').ok).toBe(true);
    expect(unlockTechNode(p, 'tech_signal_intercept').ok).toBe(true);
    expect(craftItem(p, 'craft_decoder').ok).toBe(true);
    expect(p.stash.some((s) => s.itemId === 'breach_decoder')).toBe(true);
  });

  it('resets base & stash on Prestige Wipe while granting permanent tattoos and weapon skins', () => {
    const p = createStarterProfile('Ветеран');
    p.rubles = 30000;
    const res = executePrestigeWipe(p);
    expect(res.ok).toBe(true);
    expect(p.prestigeRank).toBe(1);
    expect(p.baseLevels.armory).toBe(1);
    expect(p.unlockedCosmetics).toContain('tat_cipher');
    expect(p.unlockedCosmetics).toContain('skin_amber_line');
  });
});
