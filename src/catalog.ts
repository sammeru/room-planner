import type { Item, Kind, Project } from './types';

export interface KindInfo {
  name: string;
  wall: boolean;
  tall?: boolean;
  front?: number;
  around?: number;
  color: string;
  /** No walkway needed to reach it (reached from the piece beside it). */
  noAccess?: boolean;
  round?: boolean;
}

export const KINDS: Record<Kind, KindInfo> = {
  bed: { name: 'Bed', wall: true, front: 60, color: '#c8d5f4' },
  nightstand: { name: 'Nightstand', wall: true, color: '#e8d3ae', noAccess: true },
  wardrobe: { name: 'Wardrobe', wall: true, tall: true, front: 75, color: '#d6bd94' },
  bookshelf: { name: 'Bookcase', wall: true, tall: true, front: 60, color: '#d6bd94' },
  dresser: { name: 'Dresser', wall: true, front: 70, color: '#e8d3ae' },
  desk: { name: 'Desk', wall: true, front: 80, color: '#f4c6ab' },
  sofa: { name: 'Sofa', wall: true, front: 35, color: '#b8d3e6' },
  tv: { name: 'TV bench', wall: true, color: '#cfd0d8', noAccess: true },
  coffee: { name: 'Coffee table', wall: false, color: '#e8d3ae', noAccess: true },
  armchair: { name: 'Armchair', wall: false, front: 40, color: '#b8d3e6' },
  dining: { name: 'Dining table', wall: false, around: 75, color: '#f4c6ab' },
  lamp: { name: 'Lamp', wall: false, color: '#f6e39a', noAccess: true, round: true },
  plant: { name: 'Plant', wall: false, color: '#a9d39f', noAccess: true, round: true },
  other: { name: 'Other', wall: true, front: 60, color: '#dcdcdc' },
};

export type CatalogEntry = [name: string, kind: Kind, w: number, d: number];

/** Typical sizes of common store pieces, in cm. */
export const CATALOG: [group: string, entries: CatalogEntry[]][] = [
  ['Bedroom', [
    ['Single bed', 'bed', 90, 200], ['Double bed', 'bed', 140, 200], ['Queen bed', 'bed', 160, 200],
    ['King bed', 'bed', 180, 200], ['Nightstand', 'nightstand', 45, 40],
    ['Wardrobe, 2 doors', 'wardrobe', 100, 60], ['Wardrobe, 3 doors', 'wardrobe', 150, 60],
    ['Chest of drawers', 'dresser', 80, 48], ['Dressing table', 'dresser', 100, 45],
  ]],
  ['Living', [
    ['3-seat sofa', 'sofa', 220, 95], ['2-seat sofa', 'sofa', 170, 90], ['Armchair', 'armchair', 80, 85],
    ['Coffee table', 'coffee', 110, 60], ['TV bench', 'tv', 160, 40], ['Bookcase', 'bookshelf', 80, 30],
    ['Floor lamp', 'lamp', 40, 40], ['Plant', 'plant', 45, 45],
  ]],
  ['Work', [['Desk', 'desk', 120, 60], ['Large desk', 'desk', 140, 70], ['Shelf unit', 'bookshelf', 77, 39]]],
  ['Dining', [['Table for 4', 'dining', 120, 80], ['Table for 6', 'dining', 180, 90]]],
];

export function makeItem(p: Pick<Project, 'nid'>, name: string, kind: Kind, w: number, d: number, wall?: boolean): Item {
  const k = KINDS[kind] ?? KINDS.other;
  return {
    id: p.nid++, name, kind, w, d,
    wall: wall ?? k.wall, tall: !!k.tall, front: k.front ?? 0, around: k.around ?? 0,
  };
}

export type PresetName = 'bed' | 'living' | 'studio';

export function preset(name: PresetName, unit: Project['unit'] = 'cm'): Project {
  const p: Project = { unit, prio: 50, nid: 1, items: [], room: { W: 380, H: 420 }, doors: [], windows: [] };
  const add = (n: string, k: Kind, w: number, d: number) => p.items.push(makeItem(p, n, k, w, d));
  if (name === 'living') {
    p.room = { W: 460, H: 520 };
    p.doors = [{ wall: 3, off: 390, w: 90 }];
    p.windows = [{ wall: 0, off: 130, w: 200 }, { wall: 1, off: 200, w: 120 }];
    add('3-seat sofa', 'sofa', 220, 95); add('Coffee table', 'coffee', 110, 60); add('TV bench', 'tv', 160, 40);
    add('Armchair', 'armchair', 80, 85); add('Bookcase', 'bookshelf', 80, 30); add('Floor lamp', 'lamp', 40, 40);
    add('Plant', 'plant', 45, 45);
  } else if (name === 'studio') {
    p.room = { W: 520, H: 600 };
    p.doors = [{ wall: 2, off: 40, w: 90 }];
    p.windows = [{ wall: 0, off: 80, w: 150 }, { wall: 0, off: 320, w: 150 }];
    add('Queen bed', 'bed', 160, 200); add('Nightstand', 'nightstand', 45, 40); add('Wardrobe', 'wardrobe', 150, 60);
    add('2-seat sofa', 'sofa', 170, 90); add('Coffee table', 'coffee', 110, 60); add('TV bench', 'tv', 160, 40);
    add('Desk', 'desk', 120, 60); add('Table for 4', 'dining', 120, 80);
  } else {
    p.doors = [{ wall: 2, off: 30, w: 85 }];
    p.windows = [{ wall: 0, off: 120, w: 140 }];
    add('Double bed', 'bed', 140, 200); add('Nightstand', 'nightstand', 45, 40); add('Nightstand', 'nightstand', 45, 40);
    add('Wardrobe', 'wardrobe', 150, 60); add('Desk', 'desk', 120, 60); add('Bookcase', 'bookshelf', 80, 30);
    add('Plant', 'plant', 45, 45);
  }
  return p;
}
