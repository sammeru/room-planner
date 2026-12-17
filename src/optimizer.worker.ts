/// <reference lib="webworker" />
import { makeCtx } from './geometry';
import { anneal, itersFor } from './optimizer';
import type { Project } from './types';

export interface WorkerRequest { project: Project; restarts: number }
export type WorkerReply =
  | { type: 'progress'; done: number }
  | { type: 'done'; results: { P: import('./types').Placement[]; c: number }[] };

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { project, restarts } = e.data;
  const C = makeCtx(project), iters = itersFor(C.its.length), results = [];
  for (let k = 0; k < restarts; k++) {
    results.push(anneal(C, iters));
    (self as unknown as Worker).postMessage({ type: 'progress', done: k + 1 } satisfies WorkerReply);
  }
  (self as unknown as Worker).postMessage({ type: 'done', results } satisfies WorkerReply);
};
