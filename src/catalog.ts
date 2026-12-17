import type { Item, Kind, Opening, Project } from './types';

/** What a piece does in a layout; the scorer and search work by role. */
export type Role =
  | 'bed' | 'nightstand' | 'desk' | 'sofa' | 'tv' | 'coffee' | 'seat' | 'beside'
  | 'corner' | 'footbench' | 'rug' | 'table' | 'none';

/** How a piece is drawn on the plan. */
export type Look =
  | 'bed' | 'bunk' | 'crib' | 'drawers' | 'doors' | 'shelf' | 'desk' | 'sofa' | 'tv' | 'plain'
  | 'armchair' | 'chair' | 'cushion' | 'bench' | 'table' | 'lamp' | 'plant' | 'rug' | 'piano'
  | 'equipment' | 'game' | 'appliance' | 'bath';

/** Colour family; each furniture palette gives every material a colour. */
export type Material = 'fabric' | 'wood' | 'metal' | 'light' | 'green' | 'neutral' | 'soft' | 'white' | 'felt';

export interface KindInfo {
  name: string;
  role: Role;
  look: Look;
  mat: Material;
  wall: boolean;
  tall?: boolean;
  front?: number;
  around?: number;
  /** No walkway needed to reach it (reached from the piece beside it). */
  noAccess?: boolean;
  round?: boolean;
  flat?: boolean;
}

export const KINDS: Record<Kind, KindInfo> = {
  bed: { name: 'Bed', role: 'bed', look: 'bed', mat: 'fabric', wall: true, front: 60 },
  bunk: { name: 'Bunk or loft bed', role: 'bed', look: 'bunk', mat: 'wood', wall: true, tall: true, front: 60 },
  crib: { name: 'Crib', role: 'none', look: 'crib', mat: 'wood', wall: true, front: 60 },
  nightstand: { name: 'Nightstand', role: 'nightstand', look: 'drawers', mat: 'wood', wall: true, noAccess: true },
  wardrobe: { name: 'Wardrobe', role: 'none', look: 'doors', mat: 'wood', wall: true, tall: true, front: 75 },
  bookshelf: { name: 'Shelving', role: 'none', look: 'shelf', mat: 'wood', wall: true, tall: true, front: 60 },
  dresser: { name: 'Drawers or cabinet', role: 'none', look: 'drawers', mat: 'wood', wall: true, front: 70 },
  desk: { name: 'Desk', role: 'desk', look: 'desk', mat: 'wood', wall: true, front: 80 },
  sofa: { name: 'Sofa', role: 'sofa', look: 'sofa', mat: 'fabric', wall: true, front: 35 },
  tv: { name: 'TV or media unit', role: 'tv', look: 'tv', mat: 'metal', wall: true, noAccess: true },
  coffee: { name: 'Coffee table', role: 'coffee', look: 'plain', mat: 'wood', wall: false, noAccess: true },
  side: { name: 'Side table', role: 'beside', look: 'plain', mat: 'wood', wall: false, noAccess: true },
  armchair: { name: 'Armchair', role: 'seat', look: 'armchair', mat: 'fabric', wall: false, front: 40 },
  chair: { name: 'Chair', role: 'seat', look: 'chair', mat: 'fabric', wall: false, front: 30 },
  pouf: { name: 'Pouf or stool', role: 'none', look: 'cushion', mat: 'fabric', wall: false, noAccess: true },
  bench: { name: 'Bench', role: 'none', look: 'bench', mat: 'wood', wall: false, noAccess: true },
  bedbench: { name: 'Bed-end bench', role: 'footbench', look: 'bench', mat: 'wood', wall: false, noAccess: true },
  dining: { name: 'Table', role: 'table', look: 'table', mat: 'wood', wall: false, around: 75 },
  lamp: { name: 'Lamp', role: 'beside', look: 'lamp', mat: 'light', wall: false, noAccess: true, round: true },
  plant: { name: 'Plant', role: 'corner', look: 'plant', mat: 'green', wall: false, noAccess: true, round: true },
  decor: { name: 'Decor', role: 'corner', look: 'plain', mat: 'neutral', wall: false, noAccess: true },
  rug: { name: 'Rug', role: 'rug', look: 'rug', mat: 'soft', wall: false, noAccess: true, flat: true },
  piano: { name: 'Piano', role: 'none', look: 'piano', mat: 'wood', wall: true, front: 90 },
  equipment: { name: 'Equipment', role: 'none', look: 'equipment', mat: 'metal', wall: false, front: 60 },
  game: { name: 'Game table', role: 'table', look: 'game', mat: 'felt', wall: false, around: 80 },
  appliance: { name: 'Appliance', role: 'none', look: 'appliance', mat: 'white', wall: true, front: 80 },
  bath: { name: 'Bath or basin', role: 'none', look: 'bath', mat: 'white', wall: true, front: 60 },
  other: { name: 'Other', role: 'none', look: 'plain', mat: 'neutral', wall: true, front: 60 },
};

export const roleOf = (it: Pick<Item, 'kind'>): Role => (KINDS[it.kind] ?? KINDS.other).role;

type Over = Partial<Pick<Item, 'round' | 'around' | 'front' | 'tall' | 'wall' | 'flat'>>;
export type CatalogEntry = [name: string, kind: Kind, w: number, d: number, over?: Over];

const R: Over = { round: true };

/** Typical sizes in cm. Width runs along the front; depth from back to front (a bed's length). */
export const CATALOG: [group: string, entries: CatalogEntry[]][] = [
  ['Beds', [
    ['Single bed', 'bed', 90, 200], ['Small double bed', 'bed', 120, 190], ['Double bed', 'bed', 140, 200],
    ['Queen bed', 'bed', 160, 200], ['King bed', 'bed', 180, 200], ['Super king bed', 'bed', 200, 200],
    ['US twin bed', 'bed', 99, 191], ['US full bed', 'bed', 137, 191], ['US queen bed', 'bed', 152, 203],
    ['US king bed', 'bed', 193, 203], ['California king bed', 'bed', 183, 213], ['Four-poster bed', 'bed', 170, 215],
    ['Platform bed', 'bed', 170, 215], ['Tatami platform', 'bed', 200, 200], ['Waterbed', 'bed', 160, 213],
    ['Round bed', 'bed', 210, 210, R], ['Daybed', 'bed', 95, 205], ['Trundle bed', 'bed', 95, 200],
    ['Bunk bed', 'bunk', 100, 205], ['Loft bed with desk', 'bunk', 100, 205], ['Triple bunk', 'bunk', 100, 205],
    ['Murphy bed (folded)', 'wardrobe', 165, 45, { front: 215 }], ['Futon', 'sofa', 140, 90],
  ]],
  ['Bedroom storage', [
    ['Nightstand', 'nightstand', 45, 40], ['Slim nightstand', 'nightstand', 35, 35], ['Bedside shelf', 'nightstand', 40, 25],
    ['Chest of drawers', 'dresser', 80, 48], ['Wide dresser', 'dresser', 160, 50], ['Tallboy', 'dresser', 60, 45, { tall: true }],
    ['Wardrobe, 1 door', 'wardrobe', 50, 60], ['Wardrobe, 2 doors', 'wardrobe', 100, 60], ['Wardrobe, 3 doors', 'wardrobe', 150, 60],
    ['Wardrobe, 4 doors', 'wardrobe', 200, 60], ['Sliding-door wardrobe', 'wardrobe', 200, 65, { front: 45 }],
    ['Armoire', 'wardrobe', 120, 60], ['Open clothes rail', 'wardrobe', 120, 45, { front: 50 }],
    ['Dressing table', 'desk', 100, 45], ['Full-length mirror', 'decor', 50, 40], ['Hope chest', 'bedbench', 100, 45],
    ['Bed-end bench', 'bedbench', 120, 40], ['Storage ottoman', 'bedbench', 90, 45], ['Valet stand', 'decor', 45, 40],
  ]],
  ['Sofas & seating', [
    ['2-seat sofa', 'sofa', 170, 90], ['3-seat sofa', 'sofa', 220, 95], ['4-seat sofa', 'sofa', 270, 100],
    ['Loveseat', 'sofa', 150, 85], ['Chesterfield', 'sofa', 230, 95], ['Sleeper sofa', 'sofa', 200, 95],
    ['Sectional (as a rectangle)', 'sofa', 280, 160], ['Camelback sofa', 'sofa', 210, 90], ['Settee', 'sofa', 160, 75],
    ['Chaise longue', 'armchair', 70, 170], ['Fainting couch', 'armchair', 65, 180],
    ['Armchair', 'armchair', 80, 85], ['Wingback chair', 'armchair', 80, 90], ['Club chair', 'armchair', 85, 85],
    ['Recliner', 'armchair', 90, 95, { front: 70 }], ['Lift chair', 'armchair', 85, 95, { front: 70 }],
    ['Massage chair', 'armchair', 85, 150], ['Glider with ottoman', 'armchair', 70, 130],
    ['Rocking chair', 'chair', 65, 90, { front: 50 }], ['Accent chair', 'chair', 65, 70], ['Barrel chair', 'chair', 75, 75, R],
    ['Egg chair', 'armchair', 85, 85, R], ['Hanging chair with stand', 'chair', 105, 105, R], ['Papasan chair', 'chair', 115, 115, R],
    ['Gaming chair', 'chair', 70, 70], ['Bean bag', 'chair', 90, 90, R], ['Giant bean bag', 'chair', 140, 110, R],
    ['Floor cushion', 'pouf', 60, 60], ['Pouf', 'pouf', 50, 50, R], ['Ottoman', 'pouf', 80, 60], ['Footstool', 'pouf', 45, 45],
    ['Meditation cushion', 'pouf', 40, 40, R],
  ]],
  ['Coffee & side tables', [
    ['Coffee table', 'coffee', 110, 60], ['Large coffee table', 'coffee', 130, 70], ['Round coffee table', 'coffee', 80, 80, R],
    ['Oval coffee table', 'coffee', 120, 65, R], ['Trunk coffee table', 'coffee', 90, 50], ['Lift-top coffee table', 'coffee', 110, 55],
    ['Kotatsu', 'coffee', 80, 80, { around: 40 }], ['Side table', 'side', 45, 45], ['Round side table', 'side', 40, 40, R],
    ['C-table', 'side', 45, 30], ['Nesting tables', 'side', 60, 45], ['Drum stool table', 'side', 35, 35, R],
  ]],
  ['Living & media', [
    ['TV bench', 'tv', 160, 40], ['Wide TV bench', 'tv', 200, 45], ['Corner TV unit', 'tv', 100, 50],
    ['Media wall unit', 'tv', 240, 45, { tall: true }], ['Projector screen', 'tv', 200, 10], ['TV on a stand', 'tv', 110, 50],
    ['Electric fireplace', 'dresser', 120, 40, { front: 90 }], ['Wood stove', 'dresser', 60, 55, { front: 90 }],
    ['Bookcase', 'bookshelf', 80, 30], ['Tall bookcase', 'bookshelf', 80, 40], ['Wide bookcase', 'bookshelf', 160, 40],
    ['Cube shelf 4×4', 'bookshelf', 147, 39], ['Ladder shelf', 'bookshelf', 65, 35], ['Barrister bookcase', 'bookshelf', 90, 35],
    ['Display cabinet', 'bookshelf', 80, 40], ['Curio cabinet', 'bookshelf', 70, 40], ['Sideboard', 'dresser', 160, 45],
    ['Credenza', 'dresser', 180, 45], ['Record player console', 'dresser', 100, 40, { front: 60 }],
    ['Bar cabinet', 'dresser', 90, 45], ['Console table', 'dresser', 120, 35, { front: 40 }], ['Globe bar', 'side', 55, 55, R],
  ]],
  ['Dining', [
    ['Table for 2', 'dining', 75, 75], ['Round table for 2', 'dining', 70, 70, R], ['Table for 4', 'dining', 120, 80],
    ['Round table for 4', 'dining', 110, 110, R], ['Table for 6', 'dining', 180, 90], ['Oval table for 6', 'dining', 180, 100, R],
    ['Table for 8', 'dining', 240, 100], ['Banquet table for 10', 'dining', 300, 100], ['Extendable table (extended)', 'dining', 220, 90],
    ['Drop-leaf table', 'dining', 90, 50, { around: 60 }], ['Bistro table', 'dining', 60, 60, { round: true, around: 55 }],
    ['Pub table', 'dining', 70, 70, { round: true, around: 55 }], ['Dining bench', 'bench', 140, 35],
    ['Buffet hutch', 'dresser', 150, 45, { tall: true }], ['China cabinet', 'bookshelf', 110, 45], ['Bar stool', 'pouf', 40, 40, R],
    ['Tea trolley', 'side', 75, 45],
  ]],
  ['Office', [
    ['Desk', 'desk', 120, 60], ['Small desk', 'desk', 100, 50], ['Large desk', 'desk', 140, 70],
    ['Executive desk', 'desk', 180, 80], ['Standing desk', 'desk', 140, 70, { front: 90 }], ['Writing desk', 'desk', 90, 45],
    ['Secretary desk', 'desk', 90, 50], ['Gaming desk', 'desk', 160, 70], ['Drafting table', 'desk', 120, 80],
    ['Treadmill desk', 'equipment', 150, 80, { around: 50 }], ['Filing cabinet', 'dresser', 40, 60, { front: 80 }],
    ['Lateral file cabinet', 'dresser', 90, 45, { front: 70 }], ['Printer stand', 'dresser', 60, 45, { front: 50 }],
    ['Meeting table', 'dining', 160, 90], ['Server rack', 'appliance', 60, 100, { tall: true, front: 100 }],
    ['Whiteboard on wheels', 'equipment', 120, 60], ['Office pod (booth)', 'other', 130, 130, { front: 80, tall: true }],
  ]],
  ['Kids & nursery', [
    ['Crib', 'crib', 70, 130], ['Mini crib', 'crib', 60, 100], ['Bassinet', 'crib', 50, 90, { wall: false }],
    ['Changing table', 'dresser', 90, 55], ['Toddler bed', 'bed', 75, 145], ['Kids single bed', 'bed', 90, 190],
    ['Car bed', 'bed', 105, 210], ['Toy chest', 'dresser', 90, 45, { front: 50 }], ['Kids table & chairs', 'dining', 60, 60, { around: 45 }],
    ['Play tent', 'decor', 120, 120], ['Ball pit', 'decor', 120, 120, R], ['Rocking horse', 'decor', 90, 35],
    ['Play kitchen', 'dresser', 80, 35, { front: 60 }], ['Train table', 'dining', 120, 80, { around: 50 }],
    ['Kids wardrobe', 'wardrobe', 80, 50], ['Bookshelf for kids', 'bookshelf', 80, 30, { tall: false }],
    ['Dollhouse', 'decor', 80, 40], ['Playpen', 'decor', 120, 120], ['Indoor slide', 'equipment', 75, 180],
  ]],
  ['Music & hobbies', [
    ['Upright piano', 'piano', 150, 60], ['Digital piano', 'piano', 140, 40, { front: 80 }],
    ['Baby grand piano', 'piano', 150, 160, { wall: false, front: 80 }], ['Grand piano', 'piano', 155, 190, { wall: false, front: 80 }],
    ['Harpsichord', 'piano', 95, 210, { wall: false, front: 80 }], ['Pipe organ console', 'piano', 150, 90],
    ['Drum kit', 'equipment', 160, 150, { front: 50 }], ['Electronic drum kit', 'equipment', 120, 110, { front: 50 }],
    ['Harp', 'equipment', 60, 100], ['Double bass on stand', 'decor', 60, 50], ['Guitar stand', 'decor', 40, 40],
    ['Guitar amp', 'decor', 60, 30], ['Music stand', 'decor', 50, 50], ['DJ booth', 'desk', 120, 60],
    ['Recording desk', 'desk', 180, 80], ['Sewing table', 'desk', 100, 50], ['Craft table', 'desk', 150, 75],
    ['Art easel', 'equipment', 70, 70, { front: 80 }], ['Pottery wheel', 'equipment', 60, 70, { front: 70 }],
    ['Loom', 'equipment', 120, 100, { front: 70 }], ['3D printer table', 'desk', 80, 60, { front: 60 }],
    ['Workbench', 'desk', 180, 75, { front: 90 }], ['Model railway table', 'dining', 240, 120, { around: 60 }],
    ['Telescope', 'decor', 90, 90, R], ['Aquarium on stand', 'dresser', 120, 45, { tall: true }],
    ['Terrarium on stand', 'dresser', 90, 45], ['Reading nook', 'bench', 120, 50], ['Puzzle table', 'dining', 100, 70, { around: 60 }],
  ]],
  ['Fitness', [
    ['Treadmill', 'equipment', 80, 180, { around: 60 }], ['Exercise bike', 'equipment', 55, 110], ['Spin bike', 'equipment', 55, 120],
    ['Rowing machine', 'equipment', 60, 240], ['Elliptical', 'equipment', 70, 200], ['Weight bench', 'equipment', 60, 140],
    ['Power rack', 'equipment', 140, 130, { tall: true }], ['Cable machine', 'equipment', 160, 110, { tall: true }],
    ['Dumbbell rack', 'dresser', 120, 45, { front: 80 }], ['Yoga mat area', 'equipment', 61, 183, { around: 30, front: 0 }],
    ['Punching bag stand', 'equipment', 120, 120, { round: true, around: 60 }], ['Massage table', 'equipment', 75, 190, { around: 70 }],
    ['Infrared sauna', 'appliance', 120, 110, { tall: true }], ['Mirror wall panel', 'decor', 120, 5],
  ]],
  ['Games', [
    ['Pool table, 7 ft', 'game', 200, 110, { around: 140 }], ['Pool table, 9 ft', 'game', 254, 142, { around: 145 }],
    ['Snooker table, 12 ft', 'game', 366, 183, { around: 150 }], ['Ping-pong table', 'game', 274, 152, { around: 150 }],
    ['Foosball table', 'game', 140, 75, { around: 70 }], ['Air hockey table', 'game', 210, 110, { around: 80 }],
    ['Shuffleboard table', 'game', 400, 70, { around: 70 }], ['Poker table', 'game', 210, 110, { round: true, around: 75 }],
    ['Card table', 'dining', 90, 90], ['Chess table', 'dining', 60, 60, { around: 50 }],
    ['Arcade cabinet', 'appliance', 70, 85, { tall: true }], ['Pinball machine', 'appliance', 75, 140],
    ['Dartboard (throw line)', 'other', 60, 10, { front: 240 }], ['Racing sim cockpit', 'equipment', 70, 150],
  ]],
  ['Pets', [
    ['Small dog bed', 'decor', 60, 45], ['Large dog bed', 'decor', 110, 80], ['Dog crate, medium', 'decor', 90, 60],
    ['Dog crate, large', 'decor', 120, 75], ['Cat tree', 'decor', 60, 50], ['Cat condo tower', 'decor', 80, 60],
    ['Litter box cabinet', 'decor', 60, 50], ['Bird cage on stand', 'decor', 60, 60, R], ['Rabbit hutch', 'dresser', 150, 60, { front: 50 }],
    ['Reptile vivarium', 'dresser', 120, 60, { front: 60 }], ['Fish tank cabinet', 'dresser', 100, 40, { tall: true }],
    ['Feeding station', 'decor', 45, 30],
  ]],
  ['Kitchen & bar', [
    ['Kitchen island', 'dining', 180, 90, { around: 100 }], ['Small kitchen island', 'dining', 120, 70, { around: 90 }],
    ['Kitchen cart', 'side', 80, 50], ['Bar cart', 'side', 75, 45], ['Butcher block', 'side', 60, 60],
    ['Wine fridge', 'appliance', 60, 57, { front: 70 }], ['Mini fridge', 'appliance', 50, 50, { front: 60 }],
    ['Fridge freezer', 'appliance', 60, 65, { tall: true, front: 90 }], ['American fridge', 'appliance', 90, 75, { tall: true, front: 100 }],
    ['Chest freezer', 'appliance', 100, 65, { front: 70 }], ['Pantry cabinet', 'wardrobe', 80, 60], ["Baker's rack", 'bookshelf', 90, 40],
    ['Home bar counter', 'desk', 180, 60, { front: 100 }], ['Kegerator', 'appliance', 60, 65],
  ]],
  ['Bath & laundry', [
    ['Bathtub', 'bath', 170, 75], ['Clawfoot tub', 'bath', 165, 75, { wall: false, around: 40 }], ['Corner bath', 'bath', 140, 140],
    ['Shower tray', 'bath', 90, 90], ['Walk-in shower', 'bath', 140, 90], ['Vanity unit', 'bath', 80, 46, { front: 70 }],
    ['Double vanity', 'bath', 140, 50, { front: 70 }], ['Pedestal sink', 'bath', 55, 45], ['Toilet', 'bath', 40, 70],
    ['Bidet', 'bath', 40, 55], ['Washing machine', 'appliance', 60, 60, { front: 90 }], ['Tumble dryer', 'appliance', 60, 60, { front: 90 }],
    ['Laundry hamper', 'decor', 45, 35], ['Drying rack', 'equipment', 140, 60, { front: 0 }], ['Ironing board', 'equipment', 120, 40],
    ['Hot tub', 'bath', 210, 210, { wall: false, around: 60 }],
  ]],
  ['Entry & hall', [
    ['Hall tree', 'dresser', 90, 40, { tall: true, front: 60 }], ['Shoe bench', 'bench', 100, 35], ['Shoe cabinet', 'dresser', 80, 30, { front: 50 }],
    ['Coat stand', 'decor', 45, 45, R], ['Umbrella stand', 'decor', 25, 25, R], ['Grandfather clock', 'decor', 50, 30],
    ['Key cabinet', 'decor', 40, 10], ['Storage bench', 'bench', 120, 45], ['Room divider screen', 'decor', 160, 45],
  ]],
  ['Lighting', [
    ['Floor lamp', 'lamp', 40, 40], ['Arc lamp', 'lamp', 45, 45], ['Tripod lamp', 'lamp', 60, 60], ['Torchiere', 'lamp', 30, 30],
    ['Reading lamp', 'lamp', 35, 35], ['Salt lamp on stand', 'lamp', 30, 30], ['Paper lantern floor lamp', 'lamp', 50, 50],
  ]],
  ['Plants & decor', [
    ['Small plant', 'plant', 35, 35], ['Plant', 'plant', 45, 45], ['Large plant', 'plant', 60, 60], ['Fiddle-leaf fig', 'plant', 70, 70],
    ['Monstera', 'plant', 80, 80], ['Olive tree', 'plant', 80, 80], ['Bird of paradise', 'plant', 90, 90], ['Cactus', 'plant', 30, 30],
    ['Bonsai on stand', 'plant', 45, 45], ['Plant stand', 'decor', 40, 40, R], ['Floor vase', 'decor', 30, 30, R],
    ['Sculpture plinth', 'decor', 40, 40], ['Suit of armour', 'decor', 60, 50], ['Mannequin', 'decor', 45, 45, R],
    ['Jukebox', 'appliance', 90, 70], ['Antique radio', 'decor', 60, 40], ['Taxidermy stand', 'decor', 50, 50],
  ]],
  ['Rugs', [
    ['Small rug', 'rug', 120, 170], ['Medium rug', 'rug', 160, 230], ['Large rug', 'rug', 200, 300], ['Extra-large rug', 'rug', 250, 350],
    ['Round rug', 'rug', 160, 160, R], ['Large round rug', 'rug', 200, 200, R], ['Runner', 'rug', 80, 250], ['Sheepskin', 'rug', 60, 90],
    ['Cowhide rug', 'rug', 180, 200], ['Tatami mats', 'rug', 180, 180],
  ]],
  ['Outdoor & balcony', [
    ['Bistro set', 'dining', 60, 60, { round: true, around: 50 }], ['Patio dining set', 'dining', 150, 90], ['Sun lounger', 'chair', 70, 200],
    ['Outdoor sofa', 'sofa', 200, 80], ['Adirondack chair', 'chair', 75, 90], ['Garden bench', 'bench', 150, 60],
    ['Fire pit', 'coffee', 90, 90, { round: true, around: 60 }], ['Barbecue', 'appliance', 120, 60, { front: 90 }],
    ['Hammock with stand', 'equipment', 110, 300, { front: 0, around: 30 }], ['Planter box', 'plant', 100, 40, { round: false }],
    ['Parasol base', 'decor', 50, 50, R], ['Outdoor heater', 'lamp', 50, 50],
  ]],
];

const BY_NAME = new Map(CATALOG.flatMap(([, list]) => list.map(e => [e[0], e] as const)));
export const catalogCount = BY_NAME.size;

export function makeItem(p: Pick<Project, 'nid'>, name: string, kind: Kind, w: number, d: number, wall?: boolean, over: Over = {}): Item {
  const k = KINDS[kind] ?? KINDS.other;
  return {
    id: p.nid++, name, kind, w, d,
    wall: wall ?? over.wall ?? k.wall,
    tall: over.tall ?? !!k.tall,
    front: over.front ?? k.front ?? 0,
    around: over.around ?? k.around ?? 0,
    round: over.round ?? !!k.round,
    flat: !!k.flat,
  };
}

export const fromEntry = (p: Pick<Project, 'nid'>, e: CatalogEntry) => makeItem(p, e[0], e[1], e[2], e[3], undefined, e[4]);

export interface RoomType {
  id: string;
  name: string;
  size: [number, number];
  doors: Opening[];
  windows: Opening[];
  items: string[];
}

/** Furniture sets to start from. Item names refer to catalogue entries. */
export const ROOM_TYPES: RoomType[] = [
  { id: 'bed', name: 'Bedroom + study', size: [380, 420], doors: [{ wall: 2, off: 30, w: 85 }], windows: [{ wall: 0, off: 120, w: 140 }],
    items: ['Double bed', 'Nightstand', 'Nightstand', 'Wardrobe, 3 doors', 'Desk', 'Bookcase', 'Plant'] },
  { id: 'living', name: 'Living room', size: [460, 520], doors: [{ wall: 3, off: 390, w: 90 }], windows: [{ wall: 0, off: 130, w: 200 }, { wall: 1, off: 200, w: 120 }],
    items: ['3-seat sofa', 'Coffee table', 'TV bench', 'Armchair', 'Bookcase', 'Floor lamp', 'Plant', 'Medium rug'] },
  { id: 'studio', name: 'Studio flat', size: [520, 600], doors: [{ wall: 2, off: 40, w: 90 }], windows: [{ wall: 0, off: 80, w: 150 }, { wall: 0, off: 320, w: 150 }],
    items: ['Queen bed', 'Nightstand', 'Wardrobe, 3 doors', '2-seat sofa', 'Coffee table', 'TV bench', 'Desk', 'Table for 4'] },
  { id: 'master', name: 'Main bedroom', size: [450, 500], doors: [{ wall: 2, off: 40, w: 85 }], windows: [{ wall: 0, off: 150, w: 160 }],
    items: ['King bed', 'Nightstand', 'Nightstand', 'Bed-end bench', 'Wardrobe, 4 doors', 'Wide dresser', 'Armchair', 'Floor lamp', 'Large rug'] },
  { id: 'kids', name: 'Kids room', size: [330, 380], doors: [{ wall: 2, off: 30, w: 80 }], windows: [{ wall: 0, off: 100, w: 120 }],
    items: ['Kids single bed', 'Nightstand', 'Kids wardrobe', 'Toy chest', 'Kids table & chairs', 'Bookshelf for kids', 'Play tent', 'Round rug'] },
  { id: 'nursery', name: 'Nursery', size: [300, 340], doors: [{ wall: 2, off: 30, w: 80 }], windows: [{ wall: 1, off: 120, w: 110 }],
    items: ['Crib', 'Changing table', 'Glider with ottoman', 'Chest of drawers', 'Floor lamp', 'Round rug'] },
  { id: 'office', name: 'Home office', size: [300, 360], doors: [{ wall: 2, off: 30, w: 85 }], windows: [{ wall: 0, off: 90, w: 130 }],
    items: ['Large desk', 'Lateral file cabinet', 'Tall bookcase', 'Reading lamp', 'Armchair', 'Plant'] },
  { id: 'dining', name: 'Dining room', size: [400, 450], doors: [{ wall: 3, off: 40, w: 90 }], windows: [{ wall: 1, off: 150, w: 160 }],
    items: ['Table for 6', 'Sideboard', 'China cabinet', 'Large plant', 'Large rug'] },
  { id: 'music', name: 'Music room', size: [450, 500], doors: [{ wall: 2, off: 40, w: 90 }], windows: [{ wall: 0, off: 150, w: 160 }],
    items: ['Baby grand piano', 'Drum kit', 'Guitar stand', 'Guitar amp', 'Loveseat', 'Wide bookcase', 'Floor lamp'] },
  { id: 'gym', name: 'Home gym', size: [400, 500], doors: [{ wall: 2, off: 40, w: 90 }], windows: [{ wall: 0, off: 140, w: 140 }],
    items: ['Treadmill', 'Rowing machine', 'Power rack', 'Weight bench', 'Dumbbell rack', 'Yoga mat area', 'Large plant'] },
  { id: 'games', name: 'Games room', size: [550, 600], doors: [{ wall: 2, off: 40, w: 90 }], windows: [{ wall: 0, off: 200, w: 160 }],
    items: ['Pool table, 7 ft', 'Arcade cabinet', 'Pinball machine', '3-seat sofa', 'TV bench', 'Bar cart', 'Foosball table'] },
  { id: 'empty', name: 'Empty room', size: [400, 450], doors: [{ wall: 2, off: 40, w: 85 }], windows: [{ wall: 0, off: 130, w: 140 }], items: [] },
];

/** Common room sizes in cm: [name, width, length]. */
export const ROOM_SIZES: [string, number, number][] = [
  ['Box room', 240, 270], ['Small bedroom', 300, 300], ['Dorm room', 300, 450], ['Medium bedroom', 360, 400],
  ['Large bedroom', 450, 500], ['Narrow room', 250, 600], ['Living room', 460, 520], ['Studio', 520, 600],
  ['Open plan', 600, 800], ['Loft', 800, 1000], ['Single garage', 300, 550], ['Balcony', 150, 400],
];

export type PresetName = string;

export function preset(id: PresetName, unit: Project['unit'] = 'cm', size?: [number, number]): Project {
  const t = ROOM_TYPES.find(r => r.id === id) ?? ROOM_TYPES[0];
  const p: Project = {
    unit, prio: 50, nid: 1, items: [],
    room: { W: size?.[0] ?? t.size[0], H: size?.[1] ?? t.size[1] },
    doors: t.doors.map(o => ({ ...o })), windows: t.windows.map(o => ({ ...o })),
  };
  for (const n of t.items) { const e = BY_NAME.get(n); if (e) p.items.push(fromEntry(p, e)); }
  return fitOpenings(p);
}

/** Keep doors and windows on their walls after the room is resized. */
export function fitOpenings(p: Project): Project {
  const fit = (o: Opening) => {
    const L = o.wall % 2 ? p.room.H : p.room.W, w = Math.min(o.w, Math.max(30, L - 20));
    return { ...o, w, off: Math.max(0, Math.min(o.off, L - w)) };
  };
  return { ...p, doors: p.doors.map(fit), windows: p.windows.map(fit) };
}
