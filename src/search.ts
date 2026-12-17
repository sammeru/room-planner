import { itersFor, pickDiverse, type Candidate } from './optimizer';
import type { Project } from './types';
import type { WorkerReply, WorkerRequest } from './optimizer.worker';

export const RESTARTS = 24;

export interface SearchResult { layouts: Candidate[]; tried: number }

/**
 * Runs independent annealing restarts across a pool of Web Workers and keeps
 * the best, mutually different layouts. Returns a cancel function.
 */
export function search(
  project: Project,
  onProgress: (fraction: number) => void,
  onDone: (r: SearchResult) => void,
): () => void {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
  const pool = Math.max(1, Math.min(4, cores - 1));
  const per = Math.ceil(RESTARTS / pool);
  const workers: Worker[] = [];
  const progress = new Array(pool).fill(0);
  const all: Candidate[] = [];
  let finished = 0, cancelled = false;

  for (let w = 0; w < pool; w++) {
    const worker = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' });
    workers.push(worker);
    worker.onmessage = (e: MessageEvent<WorkerReply>) => {
      if (cancelled) return;
      const m = e.data;
      if (m.type === 'progress') {
        progress[w] = m.done;
        onProgress(progress.reduce((a, b) => a + b, 0) / (per * pool));
        return;
      }
      all.push(...m.results);
      worker.terminate();
      if (++finished === pool) onDone({ layouts: pickDiverse(all), tried: per * pool * itersFor(project.items.length) });
    };
    worker.postMessage({ project, restarts: per } satisfies WorkerRequest);
  }
  return () => { cancelled = true; workers.forEach(w => w.terminate()); };
}
