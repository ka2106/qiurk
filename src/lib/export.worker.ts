/// <reference lib="webworker" />
import { buildWorkbookBuffer, type ExportWorkbookOptions } from './excel';

interface ExportWorkerRequest {
  id: number;
  kind?: string;
  options: ExportWorkbookOptions;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<ExportWorkerRequest>) => {
  const { id, options } = event.data;
  try {
    const buffer = await buildWorkbookBuffer(options, (value) => {
      ctx.postMessage({ id, type: 'progress', value });
    });
    ctx.postMessage({ id, type: 'done', buffer }, [buffer]);
  } catch (error) {
    ctx.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
