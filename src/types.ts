export type Kind =
  | 'bed' | 'bunk' | 'crib' | 'nightstand' | 'wardrobe' | 'bookshelf' | 'dresser' | 'desk' | 'sofa'
  | 'tv' | 'coffee' | 'side' | 'armchair' | 'chair' | 'pouf' | 'bench' | 'bedbench' | 'dining'
  | 'lamp' | 'plant' | 'decor' | 'rug' | 'piano' | 'equipment' | 'game' | 'appliance' | 'bath' | 'other';

export type Unit = 'cm' | 'in';

/** All lengths are stored in centimetres. */
export interface Item {
  id: number;
  name: string;
  kind: Kind;
  /** Width along the front face. */
  w: number;
  /** Depth from back to front. */
  d: number;
  /** Must stand with its back against a wall. */
  wall: boolean;
  /** Tall pieces must not cover windows. */
  tall: boolean;
  /** Clear space needed in front, to use it. */
  front: number;
  /** Clear space needed on every side (dining tables). */
  around: number;
  /** Drawn as a circle or ellipse. */
  round?: boolean;
  /** Lies flat on the floor (rugs): others may stand on it. */
  flat?: boolean;
}

/** A door or window. Wall 0 top, 1 right, 2 bottom, 3 left. */
export interface Opening {
  wall: number;
  /** From the left end of top/bottom walls, the top end of side walls. */
  off: number;
  w: number;
}

export interface Room { W: number; H: number }

export interface Project {
  room: Room;
  doors: Opening[];
  windows: Opening[];
  items: Item[];
  unit: Unit;
  /** 0 = most open floor, 100 = best looking. */
  prio: number;
  nid: number;
}

/**
 * Where one item sits. r is the direction its front faces:
 * 0 down, 1 left, 2 up, 3 right. Wall pieces also carry the wall s
 * and t, their centre's position along it; free pieces have s = -1.
 */
export interface Placement { x: number; y: number; r: number; s: number; t?: number }

export interface Layout {
  P: Placement[];
  orig: Placement[];
  hist: Placement[][];
}

export type Rect = [number, number, number, number];

export interface Door extends Opening {
  /** The area the door sweeps as it opens. */
  sw: Rect;
  /** A point just inside the doorway. */
  en: [number, number];
}

/** Everything the scorer needs, precomputed once per search. */
export interface Ctx {
  W: number;
  H: number;
  /** Grid cell size for walkway checks. */
  c: number;
  nx: number;
  ny: number;
  its: Item[];
  doors: Door[];
  wins: Opening[];
  prio: number;
  unit: Unit;
}

export type Note = [good: boolean, text: string];

export interface Evaluation {
  cost: number;
  hard: number;
  bad: Set<number>;
  notes: Note[];
  sub: [string, number][];
}
