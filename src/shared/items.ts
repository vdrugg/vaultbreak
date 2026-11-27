import type {
  AmmoTypeId,
  ComputedOperatorStats,
  EquipmentLoadout,
  ItemDef,
  ItemStack,
  PlayerProfile,
} from './types';

export const ITEM_CATALOG: Record<string, ItemDef> = {
  // ================= WEAPONS (6 distinct 3D models) =================
  wpn_korsar9: {
    id: 'wpn_korsar9',
    name: 'Пистолет «Корсар-9»',
    shortName: 'Корсар-9',
    category: 'weapon',
    description: 'Компактный полуавтоматический пистолет калибра 9×19. Надёжный стартовый ствол.',
    valueRub: 1800,
    weightKg: 0.9,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#6c7785',
    weapon: {
      damage: 24,
      rpm: 380,
      magSize: 15,
      reloadSec: 1.4,
      spreadDeg: 2.6,
      pellets: 1,
      range: 28,
      muzzleSpeed: 72,
      suppressed: false,
      noiseRadius: 22,
      ammoId: 'ammo_9mm',
      auto: false,
      recoilKick: 0.28,
      color: '#48505a',
      lengthClass: 'pistol',
    },
  },
  wpn_vektor45: {
    id: 'wpn_vektor45',
    name: 'ПП «Вектор-45»',
    shortName: 'Вектор-45',
    category: 'weapon',
    description: 'Скорострельный пистолет-пулемёт для тесных коридоров мотелей и складов.',
    valueRub: 6400,
    weightKg: 2.5,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#4f7a58',
    weapon: {
      damage: 21,
      rpm: 780,
      magSize: 30,
      reloadSec: 1.85,
      spreadDeg: 4.1,
      pellets: 1,
      range: 26,
      muzzleSpeed: 76,
      suppressed: false,
      noiseRadius: 24,
      ammoId: 'ammo_45',
      auto: true,
      recoilKick: 0.22,
      color: '#343b44',
      lengthClass: 'smg',
    },
  },
  wpn_m870: {
    id: 'wpn_m870',
    name: 'Дробовик M870 Breacher',
    shortName: 'M870',
    category: 'weapon',
    description: 'Помповый дробовик 12 калибра. Сметает охрану в упор за счёт плотной картечи.',
    valueRub: 7200,
    weightKg: 3.3,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#596b7d',
    weapon: {
      damage: 14,
      rpm: 95,
      magSize: 7,
      reloadSec: 2.3,
      spreadDeg: 9.5,
      pellets: 6,
      range: 17,
      muzzleSpeed: 64,
      suppressed: false,
      noiseRadius: 34,
      ammoId: 'ammo_12g',
      auto: false,
      recoilKick: 0.65,
      color: '#2d3238',
      lengthClass: 'shotgun',
    },
  },
  wpn_ak105: {
    id: 'wpn_ak105',
    name: 'Автомат АК-105 «Тактик»',
    shortName: 'АК-105',
    category: 'weapon',
    description: 'Укороченный штурмовой карабин 5.45. Баланс пробития брони, дальности и контроля.',
    valueRub: 13500,
    weightKg: 3.4,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#c98838',
    weapon: {
      damage: 33,
      rpm: 620,
      magSize: 30,
      reloadSec: 2.1,
      spreadDeg: 2.8,
      pellets: 1,
      range: 36,
      muzzleSpeed: 96,
      suppressed: false,
      noiseRadius: 30,
      ammoId: 'ammo_545',
      auto: true,
      recoilKick: 0.36,
      color: '#25292e',
      lengthClass: 'carbine',
    },
  },
  wpn_mcx_silenced: {
    id: 'wpn_mcx_silenced',
    name: 'Карабин MCX «Фантом» (ПБС)',
    shortName: 'MCX Фантом',
    category: 'weapon',
    description: 'Интегрированный глушитель снижает радиус тревоги в 3 раза. Идеален для ночных налётов.',
    valueRub: 22000,
    weightKg: 3.1,
    stackMax: 1,
    rarity: 'epic',
    colorHex: '#3f7c85',
    weapon: {
      damage: 36,
      rpm: 690,
      magSize: 30,
      reloadSec: 1.9,
      spreadDeg: 2.1,
      pellets: 1,
      range: 38,
      muzzleSpeed: 98,
      suppressed: true,
      noiseRadius: 9,
      ammoId: 'ammo_545',
      auto: true,
      recoilKick: 0.25,
      color: '#1e242a',
      lengthClass: 'rifle',
    },
  },
  wpn_svch: {
    id: 'wpn_svch',
    name: 'Марксманка СВЧ-7.62',
    shortName: 'СВЧ-7.62',
    category: 'weapon',
    description: 'Тяжёлая полуавтоматическая винтовка. Пробивает бронежилеты элитной охраны.',
    valueRub: 31000,
    weightKg: 4.3,
    stackMax: 1,
    rarity: 'legendary',
    colorHex: '#c95b38',
    weapon: {
      damage: 68,
      rpm: 210,
      magSize: 10,
      reloadSec: 2.4,
      spreadDeg: 0.9,
      pellets: 1,
      range: 52,
      muzzleSpeed: 120,
      suppressed: false,
      noiseRadius: 38,
      ammoId: 'ammo_762',
      auto: false,
      recoilKick: 0.72,
      color: '#2a2b2e',
      lengthClass: 'dmr',
    },
  },

  // ================= AMMO =================
  ammo_9mm: {
    id: 'ammo_9mm',
    name: 'Патроны 9×19 Parabellum',
    shortName: '9×19',
    category: 'ammo',
    description: 'Стандартный боеприпас для пистолета «Корсар-9».',
    valueRub: 25,
    weightKg: 0.015,
    stackMax: 90,
    rarity: 'common',
    colorHex: '#8d99a6',
  },
  ammo_45: {
    id: 'ammo_45',
    name: 'Патроны .45 ACP',
    shortName: '.45 ACP',
    category: 'ammo',
    description: 'Тяжёлые дозвуковые пули для ПП «Вектор-45».',
    valueRub: 35,
    weightKg: 0.02,
    stackMax: 90,
    rarity: 'common',
    colorHex: '#8d99a6',
  },
  ammo_12g: {
    id: 'ammo_12g',
    name: 'Картечь 12/70',
    shortName: '12G',
    category: 'ammo',
    description: 'Охотничья и штурмовая картечь для дробовика M870.',
    valueRub: 60,
    weightKg: 0.045,
    stackMax: 32,
    rarity: 'uncommon',
    colorHex: '#b34c3d',
  },
  ammo_545: {
    id: 'ammo_545',
    name: 'Патроны 5.45×39 БП',
    shortName: '5.45 БП',
    category: 'ammo',
    description: 'Бронебойные патроны для АК-105 и MCX «Фантом».',
    valueRub: 55,
    weightKg: 0.018,
    stackMax: 120,
    rarity: 'uncommon',
    colorHex: '#c98838',
  },
  ammo_762: {
    id: 'ammo_762',
    name: 'Патроны 7.62×54R СН',
    shortName: '7.62 СН',
    category: 'ammo',
    description: 'Снайперские бронебойные патроны для СВЧ-7.62.',
    valueRub: 130,
    weightKg: 0.028,
    stackMax: 40,
    rarity: 'rare',
    colorHex: '#c95b38',
  },

  // ================= CLOTHING & GEAR WITH STATS =================
  head_cap: {
    id: 'head_cap',
    name: 'Балаклава-бини',
    shortName: 'Балаклава',
    category: 'head',
    description: 'Лёгкая ткань, скрывает лицо и чуть снижает заметность.',
    valueRub: 750,
    weightKg: 0.2,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#3c434d',
    buffs: { armorRating: 4, noiseMult: 0.96 },
  },
  head_tac_helmet: {
    id: 'head_tac_helmet',
    name: 'Шлем ЗШ-1 «Алтын-Лайт»',
    shortName: 'Шлем ЗШ-1',
    category: 'head',
    description: 'Баллистический шлем класса 3 с креплением под фонарь.',
    valueRub: 7800,
    weightKg: 1.4,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#4f6250',
    buffs: { armorRating: 22, moveSpeedMult: 0.98 },
  },
  head_ops_visor: {
    id: 'head_ops_visor',
    name: 'Шлем Ops-Core с забралом',
    shortName: 'Ops-Core',
    category: 'head',
    description: 'Элитный шлем со встроенным тактическим визором. +12% скорости взлома.',
    valueRub: 18500,
    weightKg: 1.7,
    stackMax: 1,
    rarity: 'epic',
    colorHex: '#2f3842',
    buffs: { armorRating: 34, breachSpeedMult: 1.12 },
  },

  torso_jacket: {
    id: 'torso_jacket',
    name: 'Уличная куртка «Докер»',
    shortName: 'Куртка Докер',
    category: 'torso',
    description: 'Прочная нейлоновая куртка со скрытыми карманами.',
    valueRub: 1100,
    weightKg: 0.8,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#4a5562',
    buffs: { armorRating: 5, moveSpeedMult: 1.03 },
  },
  torso_gorka: {
    id: 'torso_gorka',
    name: 'Анорак «Горка-Тактик»',
    shortName: 'Горка-Тактик',
    category: 'torso',
    description: 'Непродуваемая штормовка с усиленными локтями и тихой тканью.',
    valueRub: 5600,
    weightKg: 1.1,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#5a6b4e',
    buffs: { armorRating: 12, noiseMult: 0.88, staminaRegenMult: 1.1 },
  },
  torso_syndicate: {
    id: 'torso_syndicate',
    name: 'Куртка оперативника «Тень»',
    shortName: 'Куртка Тень',
    category: 'torso',
    description: 'Сшита из кевларовой нити. Заметно ускоряет работу с электроникой.',
    valueRub: 14800,
    weightKg: 1.0,
    stackMax: 1,
    rarity: 'epic',
    colorHex: '#252930',
    buffs: { armorRating: 18, moveSpeedMult: 1.05, noiseMult: 0.84, breachSpeedMult: 1.15 },
  },

  armor_kevlar: {
    id: 'armor_kevlar',
    name: 'Скрытый жилет 2 класса',
    shortName: 'Кевлар Кл.2',
    category: 'armor',
    description: 'Лёгкий кевларовый бронежилет, почти не замедляет шаг.',
    valueRub: 4200,
    weightKg: 2.2,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#424d59',
    buffs: { armorRating: 28, moveSpeedMult: 0.98 },
  },
  armor_plate4: {
    id: 'armor_plate4',
    name: 'Плитник «Панцирь-4»',
    shortName: 'Панцирь-4',
    category: 'armor',
    description: 'Керамические плиты 4 класса. Держит очереди из автоматов.',
    valueRub: 12500,
    weightKg: 5.4,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#59503d',
    buffs: { armorRating: 55, moveSpeedMult: 0.93 },
  },
  armor_juggernaut: {
    id: 'armor_juggernaut',
    name: 'Штурмовой бронекомплект «Бастион»',
    shortName: 'Бастион Кл.6',
    category: 'armor',
    description: 'Максимальная защита для штурма Банка и Цитадели Синдиката.',
    valueRub: 29000,
    weightKg: 8.8,
    stackMax: 1,
    rarity: 'legendary',
    colorHex: '#2c3035',
    buffs: { armorRating: 85, moveSpeedMult: 0.88, staminaRegenMult: 0.92 },
  },

  legs_cargo: {
    id: 'legs_cargo',
    name: 'Брюки карго «Рейдер»',
    shortName: 'Карго Рейдер',
    category: 'legs',
    description: 'Обычные усиленные штаны с боковыми карманами.',
    valueRub: 900,
    weightKg: 0.7,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#3c4245',
    buffs: { armorRating: 4, extraSlots: 1 },
  },
  legs_tactical: {
    id: 'legs_tactical',
    name: 'Тактические штаны Crye G3',
    shortName: 'Crye G3',
    category: 'legs',
    description: 'Наколенники и эргономичный крой повышают мобильность и вместимость.',
    valueRub: 6800,
    weightKg: 0.9,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#4f5440',
    buffs: { armorRating: 14, moveSpeedMult: 1.04, extraSlots: 2 },
  },

  boots_sneakers: {
    id: 'boots_sneakers',
    name: 'Треккинговые кроссовки',
    shortName: 'Кроссовки',
    category: 'boots',
    description: 'Лёгкая подошва даёт хорошую скорость бега по асфальту.',
    valueRub: 1200,
    weightKg: 0.8,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#50565e',
    buffs: { moveSpeedMult: 1.04, noiseMult: 0.92 },
  },
  boots_combat: {
    id: 'boots_combat',
    name: 'Берцы «Сталкер» с тихой подошвой',
    shortName: 'Берцы Сталкер',
    category: 'boots',
    description: 'Смягчают шаг на 20%, ускоряют восстановление выносливости.',
    valueRub: 5900,
    weightKg: 1.3,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#2f2b27',
    buffs: { armorRating: 8, moveSpeedMult: 1.06, noiseMult: 0.8, staminaRegenMult: 1.15 },
  },

  pack_sling: {
    id: 'pack_sling',
    name: 'Сумка через плечо (8 слотов)',
    shortName: 'Сумка 8 сл.',
    category: 'backpack',
    description: 'Компактная городская сумка для первых вылазок.',
    valueRub: 1000,
    weightKg: 0.6,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#454a52',
    buffs: { extraSlots: 8 },
  },
  pack_assault: {
    id: 'pack_assault',
    name: 'Штурмовой рюкзак «Титан» (14 слотов)',
    shortName: 'Титан 14 сл.',
    category: 'backpack',
    description: 'Вместительный тактический рюкзак с жёсткой спинкой.',
    valueRub: 6500,
    weightKg: 1.5,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#4b5946',
    buffs: { extraSlots: 14, moveSpeedMult: 0.98 },
  },
  pack_vaultbag: {
    id: 'pack_vaultbag',
    name: 'Экспедиционный баул «Налётчик» (20 слотов)',
    shortName: 'Баул 20 сл.',
    category: 'backpack',
    description: 'Огромный инкассаторский баул для выноса золотых слитков из банка.',
    valueRub: 17500,
    weightKg: 2.3,
    stackMax: 1,
    rarity: 'epic',
    colorHex: '#63533d',
    buffs: { extraSlots: 20, moveSpeedMult: 0.95 },
  },

  // ================= BREACHING DEVICES (Progression chain) =================
  breach_lockpick: {
    id: 'breach_lockpick',
    name: 'Набор отмычек (Ур. 1)',
    shortName: 'Отмычки Ур.1',
    category: 'breacher',
    description: 'Механические отмычки. Вскрывают обычные сейфы 1 уровня.',
    valueRub: 600,
    weightKg: 0.2,
    stackMax: 1,
    rarity: 'common',
    colorHex: '#9aa4b0',
    breachTier: 1,
    buffs: { breachSpeedMult: 1.0 },
  },
  breach_decoder: {
    id: 'breach_decoder',
    name: 'Электронный декодер МК-1 (Ур. 2)',
    shortName: 'Декодер МК-1',
    category: 'breacher',
    description: 'Перехватывает ПИН-коды кодовых замков 2 уровня (мотели и склады).',
    valueRub: 4800,
    weightKg: 0.5,
    stackMax: 1,
    rarity: 'uncommon',
    colorHex: '#e58e26',
    breachTier: 2,
    buffs: { breachSpeedMult: 1.2 },
  },
  breach_cryptokey: {
    id: 'breach_cryptokey',
    name: 'Крипто-ключ «Спектр» (Ур. 3)',
    shortName: 'Спектр Ур.3',
    category: 'breacher',
    description: 'Взламывает банковские терминалы и бронированные сейфы 3 уровня.',
    valueRub: 14000,
    weightKg: 0.6,
    stackMax: 1,
    rarity: 'rare',
    colorHex: '#3fa3b0',
    breachTier: 3,
    buffs: { breachSpeedMult: 1.4 },
  },
  breach_cutter: {
    id: 'breach_cutter',
    name: 'Термитный резак «Вулкан» (Ур. 4)',
    shortName: 'Вулкан Ур.4',
    category: 'breacher',
    description: 'Прожигает банковские двери и главные хранилища Синдиката 4 уровня.',
    valueRub: 32000,
    weightKg: 2.2,
    stackMax: 1,
    rarity: 'legendary',
    colorHex: '#d9483b',
    breachTier: 4,
    buffs: { breachSpeedMult: 1.65 },
  },

  // ================= MEDICAL =================
  med_bandage: {
    id: 'med_bandage',
    name: 'Индивидуальный перевязочный пакет',
    shortName: 'Бинт',
    category: 'medical',
    description: 'Восстанавливает +25 HP за секунду.',
    valueRub: 350,
    weightKg: 0.15,
    stackMax: 5,
    rarity: 'common',
    colorHex: '#b8c2cc',
    healAmount: 25,
  },
  med_ifak: {
    id: 'med_ifak',
    name: 'Тактическая аптечка IFAK',
    shortName: 'IFAK',
    category: 'medical',
    description: 'Быстро восстанавливает +65 HP и +30 выносливости.',
    valueRub: 1600,
    weightKg: 0.4,
    stackMax: 3,
    rarity: 'rare',
    colorHex: '#4f8c5a',
    healAmount: 65,
    staminaRestore: 30,
  },
  med_adrenaline: {
    id: 'med_adrenaline',
    name: 'Стимулятор «Адреналин-Т»',
    shortName: 'Адреналин',
    category: 'medical',
    description: 'Мгновенно даёт +40 HP и полностью восстанавливает стамину.',
    valueRub: 2900,
    weightKg: 0.1,
    stackMax: 3,
    rarity: 'epic',
    colorHex: '#d97b29',
    healAmount: 40,
    staminaRestore: 100,
  },

  // ================= CRAFTING MATERIALS & RAID VALUABLES =================
  mat_scrap: {
    id: 'mat_scrap',
    name: 'Оружейный металлолом',
    shortName: 'Металл',
    category: 'material',
    description: 'Базовый ресурс для укрепления базы и сборки верстаков.',
    valueRub: 280,
    weightKg: 0.6,
    stackMax: 20,
    rarity: 'common',
    colorHex: '#737d87',
  },
  mat_electronics: {
    id: 'mat_electronics',
    name: 'Силовые платы и микрочипы',
    shortName: 'Электроника',
    category: 'material',
    description: 'Нужны для лаборатории дешифровки, декодеров и крипто-ключей.',
    valueRub: 850,
    weightKg: 0.3,
    stackMax: 15,
    rarity: 'uncommon',
    colorHex: '#468a74',
  },
  mat_kevlar_cloth: {
    id: 'mat_kevlar_cloth',
    name: 'Рулон кевларовой ткани',
    shortName: 'Кевлар',
    category: 'material',
    description: 'Используется в бронецехе для пошива бронежилетов и шлемов.',
    valueRub: 1200,
    weightKg: 0.8,
    stackMax: 10,
    rarity: 'uncommon',
    colorHex: '#5c6e80',
  },
  mat_gunparts: {
    id: 'mat_gunparts',
    name: 'Прецизионные оружейные детали',
    shortName: 'Оруж. детали',
    category: 'material',
    description: 'Затворы, УСМ и ствольные коробки для сборки штурмового оружия.',
    valueRub: 1650,
    weightKg: 0.5,
    stackMax: 10,
    rarity: 'rare',
    colorHex: '#b3884d',
  },
  mat_thermite: {
    id: 'mat_thermite',
    name: 'Термитный заряд (капсула)',
    shortName: 'Термит',
    category: 'material',
    description: 'Редкий химический компонент для резаков «Вулкан» и элитного крафта.',
    valueRub: 3200,
    weightKg: 0.7,
    stackMax: 8,
    rarity: 'epic',
    colorHex: '#c95138',
  },

  val_watch: {
    id: 'val_watch',
    name: 'Золотые хронометры',
    shortName: 'Хронометр',
    category: 'valuable',
    description: 'Дорогие швейцарские часы из мотельных сейфов.',
    valueRub: 3400,
    weightKg: 0.2,
    stackMax: 4,
    rarity: 'rare',
    colorHex: '#d4a33b',
  },
  val_cash_bundle: {
    id: 'val_cash_bundle',
    name: 'Банковская пачка купюр',
    shortName: 'Купюры',
    category: 'valuable',
    description: 'Меченые инкассаторские пачки, легко сбываются через схрон.',
    valueRub: 2400,
    weightKg: 0.3,
    stackMax: 6,
    rarity: 'uncommon',
    colorHex: '#5d8c61',
  },
  val_ssd: {
    id: 'val_ssd',
    name: 'Шифрованный серверный диск',
    shortName: 'Сервер SSD',
    category: 'valuable',
    description: 'Содержит корпоративные ключи доступа Сектора-7.',
    valueRub: 6800,
    weightKg: 0.25,
    stackMax: 3,
    rarity: 'epic',
    colorHex: '#4e8ca3',
  },
  val_gold_bar: {
    id: 'val_gold_bar',
    name: 'Банковский золотой слиток 999',
    shortName: 'Слиток золота',
    category: 'valuable',
    description: 'Тяжёлый трофей из главного депозитария «Авангард-Банка».',
    valueRub: 18500,
    weightKg: 1.5,
    stackMax: 2,
    rarity: 'legendary',
    colorHex: '#ebb434',
  },
  val_ledger: {
    id: 'val_ledger',
    name: 'Чёрная книга Синдиката',
    shortName: 'Книга Синдиката',
    category: 'valuable',
    description: 'Главный компромат из Цитадели. Стоит баснословных денег.',
    valueRub: 42000,
    weightKg: 0.8,
    stackMax: 1,
    rarity: 'legendary',
    colorHex: '#c94040',
  },
};

export interface TattooDef {
  id: string;
  name: string;
  description: string;
  requiredPrestige: number;
  color: string;
}

export const TATTOO_CATALOG: TattooDef[] = [
  { id: 'none', name: 'Без татуировок', description: 'Чистые предплечья и кисти.', requiredPrestige: 0, color: '#000000' },
  { id: 'tat_barcode', name: 'Штрихкод «Сектор-0»', description: 'Стартовый контур на предплечье.', requiredPrestige: 0, color: '#1b222a' },
  { id: 'tat_cipher', name: 'Тату Вайпа I: «Дешифратор»', description: 'Открывается после 1-го Вайпа («Федеральная Зачистка»).', requiredPrestige: 1, color: '#c97a28' },
  { id: 'tat_iron_skull', name: 'Тату Вайпа II: «Чёрная Секция»', description: 'Открывается после 2-го Вайпа. Символ ветерана хранилищ.', requiredPrestige: 2, color: '#a83434' },
  { id: 'tat_gold_crown', name: 'Тату Вайпа III: «Золотой Взлом»', description: 'Элитная золотая инкрустация за 3-й Вайп.', requiredPrestige: 3, color: '#d4a33b' },
];

export interface WeaponSkinDef {
  id: string;
  name: string;
  description: string;
  requiredPrestige: number;
  tintHex: string;
  metalness: number;
  roughness: number;
}

export const WEAPON_SKIN_CATALOG: WeaponSkinDef[] = [
  { id: 'skin_factory', name: 'Заводское воронение', description: 'Стандартная матовая сталь.', requiredPrestige: 0, tintHex: '#2c323a', metalness: 0.78, roughness: 0.42 },
  { id: 'skin_sand', name: 'Тактический песок', description: 'Пустынно-бетонный камуфляж.', requiredPrestige: 0, tintHex: '#7d715c', metalness: 0.45, roughness: 0.58 },
  { id: 'skin_amber_line', name: 'Престиж I: «Янтарный Резак»', description: 'Воронёная сталь с янтарными вставками (Вайп 1).', requiredPrestige: 1, tintHex: '#b86e1d', metalness: 0.85, roughness: 0.32 },
  { id: 'skin_crimson_ops', name: 'Престиж II: «Тревога КБ»', description: 'Тёмный карбон с алой маркировкой (Вайп 2).', requiredPrestige: 2, tintHex: '#942929', metalness: 0.82, roughness: 0.28 },
  { id: 'skin_bullion', name: 'Престиж III: «Чистое Золото»', description: 'Легендарное покрытие из переплавленных слитков (Вайп 3).', requiredPrestige: 3, tintHex: '#c99b32', metalness: 0.94, roughness: 0.22 },
];

let uidCounter = 1;
export function createUid(prefix = 'it'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}_${Math.floor(Math.random() * 9999)}`;
}

export function makeItemStack(itemId: string, qty = 1): ItemStack {
  const def = ITEM_CATALOG[itemId];
  return {
    uid: createUid(),
    itemId,
    qty: Math.max(1, qty),
    ammoInMag: def?.weapon ? def.weapon.magSize : undefined,
  };
}

export function createStarterEquipment(): EquipmentLoadout {
  return {
    primaryWeapon: makeItemStack('wpn_korsar9', 1),
    secondaryWeapon: null,
    head: makeItemStack('head_cap', 1),
    torso: makeItemStack('torso_jacket', 1),
    armor: null,
    legs: makeItemStack('legs_cargo', 1),
    boots: makeItemStack('boots_sneakers', 1),
    backpack: makeItemStack('pack_sling', 1),
    breacher: makeItemStack('breach_lockpick', 1),
  };
}

export function createStarterProfile(callsign = 'Оперативник'): PlayerProfile {
  return {
    version: 1,
    callsign,
    rubles: 2500,
    prestigeRank: 0,
    totalRaids: 0,
    successfulExtractions: 0,
    totalKills: 0,
    safesCracked: 0,
    unlockedTechs: ['tech_locksmith'],
    unlockedCosmetics: ['none', 'tat_barcode', 'skin_factory', 'skin_sand'],
    baseLevels: {
      stash: 1,
      armory: 1,
      decryption_lab: 1,
      atelier: 1,
      medbay: 1,
      range: 1,
    },
    equipment: createStarterEquipment(),
    backpack: [
      makeItemStack('ammo_9mm', 45),
      makeItemStack('med_bandage', 2),
    ],
    safeBox: [
      makeItemStack('med_bandage', 1),
    ],
    stash: [
      makeItemStack('ammo_9mm', 60),
      makeItemStack('med_bandage', 2),
      makeItemStack('mat_scrap', 4),
      makeItemStack('mat_electronics', 1),
    ],
    customization: {
      skinTone: '#d4a98c',
      tattooId: 'tat_barcode',
      outfitAccent: '#e58e26',
      headgearStyle: 'default',
      weaponSkinId: 'skin_factory',
    },
  };
}

export function computeOperatorStats(equipment: EquipmentLoadout, prestigeRank = 0, medbayLevel = 1): ComputedOperatorStats {
  let armor = 0;
  let moveSpeedMult = 1.0 + prestigeRank * 0.02;
  let noiseMult = 1.0;
  let breachSpeedMult = 1.0 + prestigeRank * 0.05;
  let extraSlots = 4; // Base pockets
  let staminaRegenMult = 1.0 + (medbayLevel - 1) * 0.08;

  for (const stack of Object.values(equipment)) {
    if (!stack) continue;
    const def = ITEM_CATALOG[stack.itemId];
    if (!def?.buffs) continue;
    if (def.buffs.armorRating) armor += def.buffs.armorRating;
    if (def.buffs.moveSpeedMult) moveSpeedMult *= def.buffs.moveSpeedMult;
    if (def.buffs.noiseMult) noiseMult *= def.buffs.noiseMult;
    if (def.buffs.breachSpeedMult) breachSpeedMult *= def.buffs.breachSpeedMult;
    if (def.buffs.extraSlots) extraSlots += def.buffs.extraSlots;
    if (def.buffs.staminaRegenMult) staminaRegenMult *= def.buffs.staminaRegenMult;
  }

  return {
    armor: Math.round(armor),
    moveSpeedMult: Number(moveSpeedMult.toFixed(2)),
    noiseMult: Number(noiseMult.toFixed(2)),
    breachSpeedMult: Number(breachSpeedMult.toFixed(2)),
    backpackSlots: Math.max(8, Math.min(28, extraSlots)),
    staminaRegenMult: Number(staminaRegenMult.toFixed(2)),
  };
}

export function getBreachTier(equipment: EquipmentLoadout): number {
  const stack = equipment.breacher;
  if (!stack) return 0;
  return ITEM_CATALOG[stack.itemId]?.breachTier ?? 0;
}

export function countItemInContainers(profile: PlayerProfile, itemId: string): number {
  let total = 0;
  for (const list of [profile.stash, profile.backpack, profile.safeBox]) {
    for (const s of list) {
      if (s.itemId === itemId) total += s.qty;
    }
  }
  return total;
}

export function addItemToStash(stash: ItemStack[], itemId: string, qty: number): void {
  const def = ITEM_CATALOG[itemId];
  if (!def) return;
  let remaining = qty;
  if (def.stackMax > 1) {
    for (const stack of stash) {
      if (stack.itemId === itemId && stack.qty < def.stackMax) {
        const take = Math.min(remaining, def.stackMax - stack.qty);
        stack.qty += take;
        remaining -= take;
        if (remaining <= 0) return;
      }
    }
  }
  while (remaining > 0) {
    const chunk = Math.min(remaining, def.stackMax);
    stash.push(makeItemStack(itemId, chunk));
    remaining -= chunk;
  }
}

export function consumeMaterials(profile: PlayerProfile, materials: Record<string, number>): boolean {
  for (const [itemId, need] of Object.entries(materials)) {
    if (countItemInContainers(profile, itemId) < need) return false;
  }
  for (const [itemId, need] of Object.entries(materials)) {
    let rem = need;
    for (const list of [profile.stash, profile.backpack, profile.safeBox]) {
      for (let i = list.length - 1; i >= 0 && rem > 0; i--) {
        if (list[i].itemId !== itemId) continue;
        const take = Math.min(rem, list[i].qty);
        list[i].qty -= take;
        rem -= take;
        if (list[i].qty <= 0) list.splice(i, 1);
      }
    }
  }
  return true;
}

export function getAmmoQty(list: ItemStack[], ammoId: AmmoTypeId): number {
  let total = 0;
  for (const s of list) {
    if (s.itemId === ammoId) total += s.qty;
  }
  return total;
}

export function takeAmmoQty(list: ItemStack[], ammoId: AmmoTypeId, maxNeed: number): number {
  let taken = 0;
  for (let i = list.length - 1; i >= 0 && taken < maxNeed; i--) {
    if (list[i].itemId !== ammoId) continue;
    const pull = Math.min(maxNeed - taken, list[i].qty);
    list[i].qty -= pull;
    taken += pull;
    if (list[i].qty <= 0) list.splice(i, 1);
  }
  return taken;
}
