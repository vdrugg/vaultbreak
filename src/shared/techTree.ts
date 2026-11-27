import {
  addItemToStash,
  consumeMaterials,
  createStarterEquipment,
  ITEM_CATALOG,
  makeItemStack,
  TATTOO_CATALOG,
  WEAPON_SKIN_CATALOG,
} from './items';
import type {
  BaseModuleDef,
  BaseModuleId,
  CraftRecipeDef,
  DistrictDef,
  PlayerProfile,
  TechNodeDef,
} from './types';

export const BASE_MODULES: Record<BaseModuleId, BaseModuleDef> = {
  stash: {
    id: 'stash',
    name: 'Схрон-Хранилище',
    shortTitle: 'Схрон',
    description: 'Увеличивает объём безопасного хранения трофеев на базе.',
    maxLevel: 4,
    position: { x: -5.5, z: -4.2 },
    upgradeCosts: [
      { level: 2, rub: 3500, materials: { mat_scrap: 5 }, bonusText: 'Вместимость схрона: 36 -> 52 слота' },
      { level: 3, rub: 9500, materials: { mat_scrap: 10, mat_electronics: 3 }, bonusText: 'Вместимость схрона: 52 -> 72 слота' },
      { level: 4, rub: 22000, materials: { mat_scrap: 18, mat_electronics: 6 }, bonusText: 'Макс. хранилище: 96 слотов + сейфовый стеллаж' },
    ],
  },
  armory: {
    id: 'armory',
    name: 'Оружейный Цех',
    shortTitle: 'Оружейка',
    description: 'Открывает сборку автоматов, ПП, дробовиков и марксманских винтовок.',
    maxLevel: 4,
    position: { x: 0, z: -5.0 },
    upgradeCosts: [
      { level: 2, rub: 4500, materials: { mat_scrap: 6, mat_gunparts: 2 }, bonusText: 'Доступен крафт ПП «Вектор-45» и M870' },
      { level: 3, rub: 12000, materials: { mat_scrap: 10, mat_gunparts: 6 }, bonusText: 'Доступен крафт АК-105 и бесшумного MCX' },
      { level: 4, rub: 28000, materials: { mat_gunparts: 12, mat_thermite: 2 }, bonusText: 'Доступна элитная винтовка СВЧ-7.62' },
    ],
  },
  decryption_lab: {
    id: 'decryption_lab',
    name: 'Лаборатория Дешифровки',
    shortTitle: 'Дешифровка',
    description: 'Серверная стойка для изучения алгоритмов и сборки устройств взлома.',
    maxLevel: 4,
    position: { x: 5.5, z: -4.2 },
    upgradeCosts: [
      { level: 2, rub: 4000, materials: { mat_scrap: 4, mat_electronics: 4 }, bonusText: 'Разработка Декодера МК-1 (замки Ур. 2)' },
      { level: 3, rub: 11500, materials: { mat_electronics: 9, mat_gunparts: 3 }, bonusText: 'Разработка Крипто-ключа «Спектр» (Ур. 3)' },
      { level: 4, rub: 26000, materials: { mat_electronics: 14, mat_thermite: 4 }, bonusText: 'Термитный резак «Вулкан» (Хранилища Ур. 4)' },
    ],
  },
  atelier: {
    id: 'atelier',
    name: 'Броневой и Швейный Цех',
    shortTitle: 'Бронецех',
    description: 'Пошив тактической одежды, разгрузок, баул-рюкзаков и бронежилетов.',
    maxLevel: 4,
    position: { x: -5.8, z: 2.2 },
    upgradeCosts: [
      { level: 2, rub: 3800, materials: { mat_scrap: 4, mat_kevlar_cloth: 3 }, bonusText: 'Штурмовой рюкзак и Кевлар Кл.2' },
      { level: 3, rub: 10500, materials: { mat_kevlar_cloth: 7, mat_scrap: 8 }, bonusText: 'Плитник «Панцирь-4» и Шлем ЗШ-1' },
      { level: 4, rub: 24000, materials: { mat_kevlar_cloth: 14, mat_thermite: 2 }, bonusText: 'Комплект «Бастион Кл.6» и Ops-Core' },
    ],
  },
  medbay: {
    id: 'medbay',
    name: 'Медблок и Реабилитация',
    shortTitle: 'Медблок',
    description: 'Сборка аптечек и стимуляторов; пассивно ускоряет регенерацию выносливости.',
    maxLevel: 4,
    position: { x: 5.8, z: 2.2 },
    upgradeCosts: [
      { level: 2, rub: 3200, materials: { mat_scrap: 4, mat_electronics: 2 }, bonusText: '+8% к регену выносливости, крафт IFAK' },
      { level: 3, rub: 8500, materials: { mat_electronics: 5, mat_kevlar_cloth: 3 }, bonusText: '+16% к регену, крафт Адреналина' },
      { level: 4, rub: 19000, materials: { mat_electronics: 10, mat_thermite: 2 }, bonusText: '+24% к регену и усиленный старт HP (115)' },
    ],
  },
  range: {
    id: 'range',
    name: 'Терминал Рейдов и Гардероб',
    shortTitle: 'Штаб / Вайп',
    description: 'Карта районов, выбор кастомизации, татуировок и запуск Вайпа (Престиж).',
    maxLevel: 4,
    position: { x: 0, z: 4.5 },
    upgradeCosts: [
      { level: 2, rub: 3000, materials: { mat_electronics: 3 }, bonusText: 'Разведданные по районам + быстрее эвакуация' },
      { level: 3, rub: 9000, materials: { mat_electronics: 6, mat_scrap: 8 }, bonusText: 'Резервные каналы выхода в Секторе-7' },
      { level: 4, rub: 20000, materials: { mat_electronics: 12, mat_thermite: 3 }, bonusText: 'Прямой доступ к Цитадели и бонус продажи +10%' },
    ],
  },
};

export const TECH_TREE: TechNodeDef[] = [
  // Branch 1: Breaching (critical progression!)
  {
    id: 'tech_locksmith',
    branch: 'breaching',
    tier: 1,
    name: 'Механика замков',
    description: 'Базовый навык вскрытия старых штифтовых сейфов отмычками.',
    costRub: 0,
    materials: {},
    prereqs: [],
    unlocksRecipes: ['craft_lockpick'],
  },
  {
    id: 'tech_signal_intercept',
    branch: 'breaching',
    tier: 2,
    name: 'Перехват ПИН-шифра',
    description: 'Изучение протоколов электронных замков. Открывает Декодер МК-1.',
    costRub: 2800,
    materials: { mat_electronics: 3 },
    prereqs: ['tech_locksmith'],
    unlocksRecipes: ['craft_decoder'],
  },
  {
    id: 'tech_crypto_spectrum',
    branch: 'breaching',
    tier: 3,
    name: 'Криптография «Спектр»',
    description: 'Взлом банковских терминалов без моментальной блокировки.',
    costRub: 8200,
    materials: { mat_electronics: 7, mat_scrap: 5 },
    prereqs: ['tech_signal_intercept'],
    unlocksRecipes: ['craft_cryptokey'],
  },
  {
    id: 'tech_thermite_breach',
    branch: 'breaching',
    tier: 4,
    name: 'Термитная резка стали',
    description: 'Сверхвысокотемпературное прорезание титановых дверей хранилищ.',
    costRub: 18500,
    materials: { mat_electronics: 10, mat_thermite: 3 },
    prereqs: ['tech_crypto_spectrum'],
    unlocksRecipes: ['craft_cutter'],
  },

  // Branch 2: Weapons
  {
    id: 'tech_smg_platform',
    branch: 'weapons',
    tier: 2,
    name: 'Ближний бой и штурм',
    description: 'Чертежи на ПП «Вектор-45» и тактический дробовик M870.',
    costRub: 3200,
    materials: { mat_scrap: 5, mat_gunparts: 2 },
    prereqs: ['tech_locksmith'],
    unlocksRecipes: ['craft_vektor45', 'craft_m870', 'craft_ammo_45', 'craft_ammo_12g'],
  },
  {
    id: 'tech_carbine_rifles',
    branch: 'weapons',
    tier: 3,
    name: 'Штурмовые карабины 5.45',
    description: 'Модернизация ствольной коробки АК-105 и бесшумного комплекса MCX.',
    costRub: 9600,
    materials: { mat_gunparts: 6, mat_electronics: 3 },
    prereqs: ['tech_smg_platform'],
    unlocksRecipes: ['craft_ak105', 'craft_mcx', 'craft_ammo_545'],
  },
  {
    id: 'tech_dmr_precision',
    branch: 'weapons',
    tier: 4,
    name: 'Высокоточная баллистика',
    description: 'Допуск к сборке винтовки СВЧ-7.62 и снайперских бронебойных патронов.',
    costRub: 21000,
    materials: { mat_gunparts: 10, mat_thermite: 2 },
    prereqs: ['tech_carbine_rifles'],
    unlocksRecipes: ['craft_svch', 'craft_ammo_762'],
  },

  // Branch 3: Gear & Armor
  {
    id: 'tech_kevlar_weave',
    branch: 'gear',
    tier: 2,
    name: 'Кевларовое плетение',
    description: 'Пошив штурмового рюкзака «Титан», анорака «Горка» и жилета Кл.2.',
    costRub: 2900,
    materials: { mat_kevlar_cloth: 3, mat_scrap: 3 },
    prereqs: ['tech_locksmith'],
    unlocksRecipes: ['craft_pack_assault', 'craft_armor_kevlar', 'craft_torso_gorka'],
  },
  {
    id: 'tech_ceramic_plates',
    branch: 'gear',
    tier: 3,
    name: 'Керамические бронеплиты',
    description: 'Защита 4 класса «Панцирь-4», шлем ЗШ-1, брюки Crye G3 и тихие берцы.',
    costRub: 8800,
    materials: { mat_kevlar_cloth: 6, mat_scrap: 8 },
    prereqs: ['tech_kevlar_weave'],
    unlocksRecipes: ['craft_armor_plate4', 'craft_head_tac', 'craft_legs_tac', 'craft_boots_combat'],
  },
  {
    id: 'tech_heavy_assault_kit',
    branch: 'gear',
    tier: 4,
    name: 'Экипировка «Чёрной Секции»',
    description: 'Комплект «Бастион Кл.6», куртка «Тень», Ops-Core с визором и баул 20 сл.',
    costRub: 19500,
    materials: { mat_kevlar_cloth: 12, mat_electronics: 5, mat_thermite: 2 },
    prereqs: ['tech_ceramic_plates'],
    unlocksRecipes: ['craft_armor_jugger', 'craft_head_ops', 'craft_torso_syndicate', 'craft_pack_vault'],
  },

  // Branch 4: Medical & Extraction
  {
    id: 'tech_field_trauma',
    branch: 'base',
    tier: 2,
    name: 'Полевая медицина',
    description: 'Производство аптечек IFAK и усиленных стимуляторов.',
    costRub: 2400,
    materials: { mat_electronics: 2, mat_scrap: 3 },
    prereqs: ['tech_locksmith'],
    unlocksRecipes: ['craft_ifak', 'craft_adrenaline'],
  },
];

export const CRAFT_RECIPES: CraftRecipeDef[] = [
  // Breachers
  { id: 'craft_lockpick', station: 'decryption_lab', requiredStationLevel: 1, requiredTech: 'tech_locksmith', outputItemId: 'breach_lockpick', outputQty: 1, costRub: 450, materials: { mat_scrap: 1 } },
  { id: 'craft_decoder', station: 'decryption_lab', requiredStationLevel: 2, requiredTech: 'tech_signal_intercept', outputItemId: 'breach_decoder', outputQty: 1, costRub: 2800, materials: { mat_electronics: 3, mat_scrap: 2 } },
  { id: 'craft_cryptokey', station: 'decryption_lab', requiredStationLevel: 3, requiredTech: 'tech_crypto_spectrum', outputItemId: 'breach_cryptokey', outputQty: 1, costRub: 7500, materials: { mat_electronics: 6, mat_gunparts: 2 } },
  { id: 'craft_cutter', station: 'decryption_lab', requiredStationLevel: 4, requiredTech: 'tech_thermite_breach', outputItemId: 'breach_cutter', outputQty: 1, costRub: 16000, materials: { mat_thermite: 3, mat_electronics: 6, mat_scrap: 6 } },

  // Weapons & Ammo
  { id: 'craft_korsar9', station: 'armory', requiredStationLevel: 1, outputItemId: 'wpn_korsar9', outputQty: 1, costRub: 1200, materials: { mat_scrap: 2 } },
  { id: 'craft_ammo_9mm', station: 'armory', requiredStationLevel: 1, outputItemId: 'ammo_9mm', outputQty: 30, costRub: 450, materials: { mat_scrap: 1 } },
  { id: 'craft_vektor45', station: 'armory', requiredStationLevel: 2, requiredTech: 'tech_smg_platform', outputItemId: 'wpn_vektor45', outputQty: 1, costRub: 4200, materials: { mat_scrap: 4, mat_gunparts: 2 } },
  { id: 'craft_m870', station: 'armory', requiredStationLevel: 2, requiredTech: 'tech_smg_platform', outputItemId: 'wpn_m870', outputQty: 1, costRub: 4800, materials: { mat_scrap: 5, mat_gunparts: 2 } },
  { id: 'craft_ammo_45', station: 'armory', requiredStationLevel: 2, requiredTech: 'tech_smg_platform', outputItemId: 'ammo_45', outputQty: 45, costRub: 900, materials: { mat_scrap: 1 } },
  { id: 'craft_ammo_12g', station: 'armory', requiredStationLevel: 2, requiredTech: 'tech_smg_platform', outputItemId: 'ammo_12g', outputQty: 16, costRub: 750, materials: { mat_scrap: 1 } },
  { id: 'craft_ak105', station: 'armory', requiredStationLevel: 3, requiredTech: 'tech_carbine_rifles', outputItemId: 'wpn_ak105', outputQty: 1, costRub: 9500, materials: { mat_gunparts: 5, mat_scrap: 6 } },
  { id: 'craft_mcx', station: 'armory', requiredStationLevel: 3, requiredTech: 'tech_carbine_rifles', outputItemId: 'wpn_mcx_silenced', outputQty: 1, costRub: 15500, materials: { mat_gunparts: 7, mat_electronics: 3 } },
  { id: 'craft_ammo_545', station: 'armory', requiredStationLevel: 3, requiredTech: 'tech_carbine_rifles', outputItemId: 'ammo_545', outputQty: 60, costRub: 1800, materials: { mat_scrap: 2 } },
  { id: 'craft_svch', station: 'armory', requiredStationLevel: 4, requiredTech: 'tech_dmr_precision', outputItemId: 'wpn_svch', outputQty: 1, costRub: 22000, materials: { mat_gunparts: 10, mat_thermite: 2 } },
  { id: 'craft_ammo_762', station: 'armory', requiredStationLevel: 4, requiredTech: 'tech_dmr_precision', outputItemId: 'ammo_762', outputQty: 20, costRub: 1900, materials: { mat_scrap: 2, mat_gunparts: 1 } },

  // Gear & Clothing
  { id: 'craft_pack_assault', station: 'atelier', requiredStationLevel: 2, requiredTech: 'tech_kevlar_weave', outputItemId: 'pack_assault', outputQty: 1, costRub: 4200, materials: { mat_kevlar_cloth: 2, mat_scrap: 2 } },
  { id: 'craft_armor_kevlar', station: 'atelier', requiredStationLevel: 2, requiredTech: 'tech_kevlar_weave', outputItemId: 'armor_kevlar', outputQty: 1, costRub: 3000, materials: { mat_kevlar_cloth: 2 } },
  { id: 'craft_torso_gorka', station: 'atelier', requiredStationLevel: 2, requiredTech: 'tech_kevlar_weave', outputItemId: 'torso_gorka', outputQty: 1, costRub: 3800, materials: { mat_kevlar_cloth: 3 } },
  { id: 'craft_armor_plate4', station: 'atelier', requiredStationLevel: 3, requiredTech: 'tech_ceramic_plates', outputItemId: 'armor_plate4', outputQty: 1, costRub: 8500, materials: { mat_kevlar_cloth: 5, mat_scrap: 6 } },
  { id: 'craft_head_tac', station: 'atelier', requiredStationLevel: 3, requiredTech: 'tech_ceramic_plates', outputItemId: 'head_tac_helmet', outputQty: 1, costRub: 5200, materials: { mat_kevlar_cloth: 3, mat_scrap: 3 } },
  { id: 'craft_legs_tac', station: 'atelier', requiredStationLevel: 3, requiredTech: 'tech_ceramic_plates', outputItemId: 'legs_tactical', outputQty: 1, costRub: 4600, materials: { mat_kevlar_cloth: 3 } },
  { id: 'craft_boots_combat', station: 'atelier', requiredStationLevel: 3, requiredTech: 'tech_ceramic_plates', outputItemId: 'boots_combat', outputQty: 1, costRub: 4200, materials: { mat_kevlar_cloth: 2, mat_scrap: 2 } },
  { id: 'craft_armor_jugger', station: 'atelier', requiredStationLevel: 4, requiredTech: 'tech_heavy_assault_kit', outputItemId: 'armor_juggernaut', outputQty: 1, costRub: 19000, materials: { mat_kevlar_cloth: 9, mat_thermite: 2, mat_scrap: 8 } },
  { id: 'craft_head_ops', station: 'atelier', requiredStationLevel: 4, requiredTech: 'tech_heavy_assault_kit', outputItemId: 'head_ops_visor', outputQty: 1, costRub: 12000, materials: { mat_kevlar_cloth: 5, mat_electronics: 4 } },
  { id: 'craft_torso_syndicate', station: 'atelier', requiredStationLevel: 4, requiredTech: 'tech_heavy_assault_kit', outputItemId: 'torso_syndicate', outputQty: 1, costRub: 9800, materials: { mat_kevlar_cloth: 6, mat_electronics: 2 } },
  { id: 'craft_pack_vault', station: 'atelier', requiredStationLevel: 4, requiredTech: 'tech_heavy_assault_kit', outputItemId: 'pack_vaultbag', outputQty: 1, costRub: 11500, materials: { mat_kevlar_cloth: 6, mat_scrap: 4 } },

  // Medical
  { id: 'craft_bandage', station: 'medbay', requiredStationLevel: 1, outputItemId: 'med_bandage', outputQty: 2, costRub: 350, materials: {} },
  { id: 'craft_ifak', station: 'medbay', requiredStationLevel: 2, requiredTech: 'tech_field_trauma', outputItemId: 'med_ifak', outputQty: 1, costRub: 1000, materials: { mat_electronics: 1 } },
  { id: 'craft_adrenaline', station: 'medbay', requiredStationLevel: 3, requiredTech: 'tech_field_trauma', outputItemId: 'med_adrenaline', outputQty: 1, costRub: 1900, materials: { mat_electronics: 2 } },
];

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'docks',
    code: 'D-01',
    name: 'Южные Доки',
    subtitle: 'Портовые контейнеры и таможенные склады',
    difficulty: 1,
    difficultyLabel: 'Низкий риск',
    recommendedTier: 1,
    artPath: './assets/art/district_docks.png',
    weather: 'fog',
    ambientHex: '#1c2633',
    fogHex: '#0b1016',
    accentHex: '#e58e26',
    lootMultiplier: 1.0,
    raidDurationSec: 420,
    size: 76,
    enemyCount: 7,
    safeTiers: [1, 1, 2],
    hasBoss: false,
    description: 'Контейнерный терминал на окраине. Много металлолома, первые платы и сейфы 1 уровня.',
  },
  {
    id: 'motel',
    code: 'D-02',
    name: 'Мотель «Неон»',
    subtitle: 'Придорожный квартал под дождём',
    difficulty: 2,
    difficultyLabel: 'Средний риск',
    recommendedTier: 2,
    artPath: './assets/art/district_motel.png',
    weather: 'drizzle',
    ambientHex: '#18212b',
    fogHex: '#090d12',
    accentHex: '#d97b29',
    lootMultiplier: 1.4,
    raidDurationSec: 450,
    size: 84,
    enemyCount: 10,
    safeTiers: [1, 2, 2],
    hasBoss: false,
    description: 'Убежище курьеров. Закрытые номера требуют Декодер МК-1, в офисе лежат хронометры и кевлар.',
  },
  {
    id: 'sector7',
    code: 'D-03',
    name: 'Логистический Узел «Сектор-7»',
    subtitle: 'Охраняемый распределительный центр',
    difficulty: 3,
    difficultyLabel: 'Высокий риск',
    recommendedTier: 3,
    artPath: './assets/art/district_sector7.png',
    weather: 'clear',
    ambientHex: '#192229',
    fogHex: '#080b0f',
    accentHex: '#d16b2c',
    lootMultiplier: 1.9,
    raidDurationSec: 480,
    size: 92,
    enemyCount: 13,
    safeTiers: [2, 2, 3, 3],
    hasBoss: false,
    description: 'Бронированные фуры и серверные комнаты. Патрули в броне, взлом крипто-ключом «Спектр».',
  },
  {
    id: 'bank',
    code: 'D-04',
    name: 'Финансовый Центр «Авангард»',
    subtitle: 'Главный депозитарий и операционный зал',
    difficulty: 4,
    difficultyLabel: 'Очень высокий риск',
    recommendedTier: 4,
    artPath: './assets/art/district_bank.png',
    weather: 'storm',
    ambientHex: '#161b24',
    fogHex: '#07090d',
    accentHex: '#c94040',
    lootMultiplier: 2.6,
    raidDurationSec: 510,
    size: 98,
    enemyCount: 16,
    safeTiers: [2, 3, 3, 4],
    hasBoss: false,
    description: 'При вскрытии депозитария срабатывает сирена тревоги. Внутри золотые слитки и капсулы термита.',
  },
  {
    id: 'citadel',
    code: 'D-05',
    name: 'Цитадель Синдиката',
    subtitle: 'Подземный комплекс и штаб-квартира',
    difficulty: 5,
    difficultyLabel: 'Экстремальный',
    recommendedTier: 4,
    artPath: './assets/art/district_citadel.png',
    weather: 'fog',
    ambientHex: '#1c181a',
    fogHex: '#090708',
    accentHex: '#c93838',
    lootMultiplier: 3.4,
    raidDurationSec: 540,
    size: 104,
    enemyCount: 18,
    safeTiers: [3, 3, 4, 4],
    hasBoss: true,
    description: 'Охраняется тяжёлым боссом «Кувалда» и элитным спецназом. Главный приз — Чёрная книга Синдиката.',
  },
];

export function upgradeBaseModule(profile: PlayerProfile, moduleId: BaseModuleId): { ok: boolean; error?: string } {
  const def = BASE_MODULES[moduleId];
  const current = profile.baseLevels[moduleId] ?? 1;
  if (current >= def.maxLevel) return { ok: false, error: 'Модуль уже максимального уровня.' };
  const step = def.upgradeCosts.find((c) => c.level === current + 1);
  if (!step) return { ok: false, error: 'Нет данных улучшения.' };
  if (profile.rubles < step.rub) return { ok: false, error: `Недостаточно средств (нужно ${step.rub} ₽).` };
  if (!consumeMaterials(profile, step.materials)) return { ok: false, error: 'Не хватает материалов на базе.' };
  profile.rubles -= step.rub;
  profile.baseLevels[moduleId] = current + 1;
  return { ok: true };
}

export function unlockTechNode(profile: PlayerProfile, techId: string): { ok: boolean; error?: string } {
  const node = TECH_TREE.find((t) => t.id === techId);
  if (!node) return { ok: false, error: 'Технология не найдена.' };
  if (profile.unlockedTechs.includes(techId)) return { ok: false, error: 'Уже изучено.' };
  for (const pre of node.prereqs) {
    if (!profile.unlockedTechs.includes(pre)) return { ok: false, error: 'Сначала изучите предыдущий узел.' };
  }
  if (profile.rubles < node.costRub) return { ok: false, error: `Недостаточно рублей (нужно ${node.costRub} ₽).` };
  if (!consumeMaterials(profile, node.materials)) return { ok: false, error: 'Не хватает компонентов для изучения.' };
  profile.rubles -= node.costRub;
  profile.unlockedTechs.push(techId);
  return { ok: true };
}

export function craftItem(profile: PlayerProfile, recipeId: string): { ok: boolean; error?: string } {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, error: 'Рецепт не найден.' };
  if ((profile.baseLevels[recipe.station] ?? 1) < recipe.requiredStationLevel) {
    return { ok: false, error: `Нужен ${BASE_MODULES[recipe.station].shortTitle} ур. ${recipe.requiredStationLevel}.` };
  }
  if (recipe.requiredTech && !profile.unlockedTechs.includes(recipe.requiredTech)) {
    return { ok: false, error: 'Сначала изучите соответствующую технологию.' };
  }
  if (profile.rubles < recipe.costRub) return { ok: false, error: `Недостаточно рублей (нужно ${recipe.costRub} ₽).` };
  if (!consumeMaterials(profile, recipe.materials)) return { ok: false, error: 'Не хватает деталей на складе.' };
  profile.rubles -= recipe.costRub;
  addItemToStash(profile.stash, recipe.outputItemId, recipe.outputQty);
  return { ok: true };
}

export function canTriggerPrestigeWipe(profile: PlayerProfile): { ok: boolean; reason?: string } {
  const totalBase = Object.values(profile.baseLevels).reduce((a, b) => a + b, 0);
  const minThreshold = 10 + profile.prestigeRank * 2;
  if (totalBase < minThreshold && profile.rubles < 25000) {
    return {
      ok: false,
      reason: `Для Вайпа нужна суммарная прокачка базы >= ${minThreshold} (сейчас ${totalBase}) или накопить 25 000 ₽.`,
    };
  }
  return { ok: true };
}

export function executePrestigeWipe(profile: PlayerProfile): {
  ok: boolean;
  newPrestige: number;
  unlockedRewards: string[];
  error?: string;
} {
  const check = canTriggerPrestigeWipe(profile);
  if (!check.ok) return { ok: false, newPrestige: profile.prestigeRank, unlockedRewards: [], error: check.reason };

  profile.prestigeRank += 1;
  const newPrestige = profile.prestigeRank;
  const unlockedRewards: string[] = [];

  for (const tat of TATTOO_CATALOG) {
    if (tat.requiredPrestige <= newPrestige && !profile.unlockedCosmetics.includes(tat.id)) {
      profile.unlockedCosmetics.push(tat.id);
      unlockedRewards.push(tat.name);
      profile.customization.tattooId = tat.id;
    }
  }
  for (const skin of WEAPON_SKIN_CATALOG) {
    if (skin.requiredPrestige <= newPrestige && !profile.unlockedCosmetics.includes(skin.id)) {
      profile.unlockedCosmetics.push(skin.id);
      unlockedRewards.push(skin.name);
      profile.customization.weaponSkinId = skin.id;
    }
  }

  // Wipe stash, rubles, base levels, and tech tree; keep lifetime stats, prestige, and cosmetics!
  profile.rubles = 2500 + newPrestige * 1000;
  profile.unlockedTechs = ['tech_locksmith'];
  profile.baseLevels = {
    stash: 1,
    armory: 1,
    decryption_lab: 1,
    atelier: 1,
    medbay: 1,
    range: 1,
  };
  profile.equipment = createStarterEquipment();
  profile.backpack = [makeItemStack('ammo_9mm', 45), makeItemStack('med_bandage', 2)];
  profile.safeBox = [makeItemStack('med_bandage', 1)];
  profile.stash = [
    makeItemStack('ammo_9mm', 60),
    makeItemStack('med_bandage', 2),
    makeItemStack('mat_scrap', 4),
  ];

  return { ok: true, newPrestige, unlockedRewards };
}

export function getStashCapacity(profile: PlayerProfile): number {
  const lv = profile.baseLevels.stash ?? 1;
  return [36, 52, 72, 96][Math.min(3, Math.max(0, lv - 1))];
}

export function getItemSellPrice(profile: PlayerProfile, itemId: string): number {
  const def = ITEM_CATALOG[itemId];
  if (!def) return 0;
  const rangeLv = profile.baseLevels.range ?? 1;
  const mult = 0.65 + (rangeLv >= 4 ? 0.1 : 0) + profile.prestigeRank * 0.03;
  return Math.round(def.valueRub * mult);
}
