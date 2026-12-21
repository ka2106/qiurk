import {
  buildWorkbookBuffer,
  downloadBlob,
  sanitizeFileName,
  type ExportWorkbookOptions,
} from './excel';
import { createPdfBlob } from './pdf';
import type { ExportPdfOptions } from './exportShared';

export interface ExportProgressHandler {
  (value: number): void;
}

interface WorkerResponse {
  id?: number;
  type?: 'progress' | 'done' | 'error';
  value?: number;
  buffer?: ArrayBuffer;
  message?: string;
}

function runExportWorker(
  createWorker: () => Worker,
  options: ExportWorkbookOptions | ExportPdfOptions,
  onProgress?: ExportProgressHandler,
): Promise<ArrayBuffer | null> {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = createWorker();
    } catch {
      resolve(null);
      return;
    }

    let settled = false;
    const finish = (buffer: ArrayBuffer | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      resolve(buffer);
    };
    const timer = window.setTimeout(() => finish(null), 300_000);

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data ?? {};
      if (data.type === 'progress' && typeof data.value === 'number') {
        onProgress?.(data.value);
        return;
      }
      if (data.type === 'done' && data.buffer) {
        finish(data.buffer);
        return;
      }
      if (data.type === 'error') {
        finish(null);
      }
    };
    worker.onerror = () => finish(null);
    worker.postMessage({ id: 1, kind: 'export', options });
  });
}

export async function generateExcelBuffer(
  options: ExportWorkbookOptions,
  onProgress?: ExportProgressHandler,
): Promise<ArrayBuffer> {
  const fromWorker = await runExportWorker(
    () => new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' }),
    options,
    onProgress,
  );
  if (fromWorker) return fromWorker;
  return buildWorkbookBuffer(options, onProgress);
}

export async function exportExcelFile(
  options: ExportWorkbookOptions,
  onProgress?: ExportProgressHandler,
): Promise<string> {
  onProgress?.(0.01);
  const buffer = await generateExcelBuffer(options, onProgress);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeName = sanitizeFileName(options.fileName);
  downloadBlob(blob, safeName);
  onProgress?.(1);
  return safeName;
}

export async function generatePdfFile(
  options: ExportPdfOptions,
  onProgress?: ExportProgressHandler,
): Promise<{ blob: Blob; fileName: string }> {
  onProgress?.(0.01);
  const safeName = sanitizeFileName(options.fileName, 'pdf');
  const fromWorker = await runExportWorker(
    () => new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' }),
    options,
    onProgress,
  );
  const blob = fromWorker
    ? new Blob([fromWorker], { type: 'application/pdf' })
    : await createPdfBlob(options, onProgress);
  onProgress?.(1);
  return { blob, fileName: safeName };
}

export { downloadBlob, sanitizeFileName };
