import { parseSourceBundle } from './semanticParser';
import type { SourceBundle } from './sourceBundle';
import type { RuleProfileId } from '@/rules/types';

type WorkerRequest = {
  id: number;
  bundle: SourceBundle;
  ruleProfileId?: RuleProfileId;
};

type WorkerResponse =
  | { id: number; type: 'progress'; completed: number; total: number }
  | { id: number; type: 'result'; result: Awaited<ReturnType<typeof parseSourceBundle>> }
  | { id: number; type: 'error'; message: string };

interface WorkerScope {
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<WorkerRequest>) => void,
  ): void;
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
}

const workerScope = self as unknown as WorkerScope;

workerScope.addEventListener('message', async (event) => {
  const { id, bundle, ruleProfileId } = event.data;
  try {
    const result = await parseSourceBundle(bundle, (completed, total) => {
      workerScope.postMessage({ id, type: 'progress', completed, total });
    }, ruleProfileId);
    workerScope.postMessage(
      { id, type: 'result', result },
      result.assets.map((asset) => asset.data),
    );
  } catch (error) {
    workerScope.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
