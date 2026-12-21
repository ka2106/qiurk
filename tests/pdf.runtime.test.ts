// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const fontFiles: Record<string, string> = {
  'RobotoCondensed-Regular': 'src/assets/fonts/RobotoCondensed-Regular.woff',
  'RobotoCondensed-Bold': 'src/assets/fonts/RobotoCondensed-Bold.woff',
  'RobotoCondensed-Italic': 'src/assets/fonts/RobotoCondensed-Italic.woff',
  'RobotoCondensed-BoldItalic': 'src/assets/fonts/RobotoCondensed-BoldItalic.woff',
};

vi.stubGlobal('fetch', async (input: string | URL) => {
  const url = String(input);
  const key = Object.keys(fontFiles)
    .sort((a, b) => b.length - a.length)
    .find((name) => url.includes(name));
  if (!key) throw new Error(`Unexpected fetch: ${url}`);
  const data = readFileSync(resolve(process.cwd(), fontFiles[key]));
  return new Response(data);
});

describe('pdf runtime', () => {
  it('генерирует настоящий PDF через pdfmake', async () => {
    const { createPdfBlob } = await import('../src/lib/pdf');
    const blob = await createPdfBlob({
      fileName: 'runtime.pdf',
      meta: {
        title: 'Проверка PDF',
        context: ['Объекты: Омск', 'Подрядчики: ООО Тест'],
      },
      sheets: [
        {
          name: 'Лист',
          columns: [
            { header: 'Название' },
            { header: 'Сумма', format: 'money' },
          ],
          rows: [['Тест', 1234.5]],
        },
      ],
    });
    expect(blob.size).toBeGreaterThan(1000);
    expect(blob.type).toBe('application/pdf');
    const text = Buffer.from(await blob.arrayBuffer()).subarray(0, 5).toString();
    expect(text).toBe('%PDF-');
  });
});
