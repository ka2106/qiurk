/// <reference lib="webworker" />
import { createPdfBlob } from './pdf';
import type { ExportPdfOptions } from './exportShared';

interface PdfWorkerRequest {
  id: number;
  kind?: string;
  options: ExportPdfOptions;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<PdfWorkerRequest>) => {
  const { id, options } = event.data;
  try {
    const blob = await createPdfBlob(options, (value) => {
      ctx.postMessage({ id, type: 'progress', value });
    });
    const buffer = await blob.arrayBuffer();
    ctx.postMessage({ id, type: 'done', buffer }, [buffer]);
  } catch (error) {
    ctx.postMessage({
      id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
