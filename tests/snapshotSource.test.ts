// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('fetch', async (input: string | URL) => {
  const url = String(input);
  const marker = '/data/';
  const index = url.indexOf(marker);
  if (index === -1) return new Response('not found', { status: 404 });
  const relative = url.slice(index + marker.length);
  try {
    const bytes = readFileSync(resolve(process.cwd(), 'public/data', relative));
    return new Response(bytes);
  } catch {
    return new Response('not found', { status: 404 });
  }
});

describe('snapshot source', () => {
  it('читает индекс снимков и сжатый снимок даты', async () => {
    const source = await import('../src/data/source');
    const index = await source.fetchSnapshotIndex();
    expect(index.map((item) => item.date)).toContain('2026-12-21');
    const snapshot = await source.fetchSnapshotDataset('2026-12-21');
    expect(snapshot.meta?.today).toBe('2026-12-21');
    expect(snapshot.contracts.length).toBeGreaterThan(1000);
    expect(snapshot.summary.version).toBe(1);
  });
});
