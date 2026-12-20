import type { BrowserParseResult } from './semanticParser';
import type { SourceBundle } from './sourceBundle';
import type { RuleProfileId } from '@/rules/types';

export interface BrowserParseProgress {
  completed: number;
  total: number;
}

type WorkerResponse =
  | { id: number; type: 'progress'; completed: number; total: number }
  | { id: number; type: 'result'; result: BrowserParseResult }
  | { id: number; type: 'error'; message: string };

let nextRequestId = 1;

export function parseInWorker(
  bundle: SourceBundle,
  options: {
    signal?: AbortSignal;
    ruleProfileId?: RuleProfileId;
    onProgress?: (progress: BrowserParseProgress) => void;
  } = {},
): Promise<BrowserParseResult> {
  if (options.signal?.aborted) {
    return Promise.reject(new DOMException('Import cancelled.', 'AbortError'));
  }

  const worker = new Worker(new URL('./parserWorker.ts', import.meta.url), {
    type: 'module',
  });
  const id = nextRequestId++;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error, result?: BrowserParseResult) => {
      if (settled) return;
      settled = true;
      options.signal?.removeEventListener('abort', handleAbort);
      worker.terminate();
      if (error) reject(error);
      else if (result) resolve(result);
      else reject(new Error('The parser worker returned no result.'));
    };
    const handleAbort = () => {
      finish(new DOMException('Import cancelled.', 'AbortError'));
    };
    options.signal?.addEventListener('abort', handleAbort, { once: true });

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      if (response.id !== id) return;
      if (response.type === 'progress') {
        options.onProgress?.({
          completed: response.completed,
          total: response.total,
        });
      } else if (response.type === 'result') {
        finish(undefined, response.result);
      } else {
        finish(new Error(response.message));
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      finish(new Error(event.message || 'The parser worker failed.'));
    };
    worker.onmessageerror = () => {
      finish(new Error('The parser worker returned unreadable data.'));
    };

    try {
      const transfer = bundle.files.map((file) => file.data);
      worker.postMessage({ id, bundle, ruleProfileId: options.ruleProfileId }, transfer);
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
