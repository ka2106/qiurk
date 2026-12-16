const URL_PATTERN = /https?:\/\/[^\s]+/gi;

export interface LinkSegment {
  type: 'text' | 'link';
  value: string;
}

export function splitLinks(text: string): LinkSegment[] {
  const segments: LinkSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  URL_PATTERN.lastIndex = 0;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    const raw = match[0];
    const trailing = /[.,;:!?)]+$/.exec(raw)?.[0] ?? '';
    const url = trailing ? raw.slice(0, -trailing.length) : raw;
    if (!url) continue;

    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'link', value: url });
    if (trailing) segments.push({ type: 'text', value: trailing });
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

export function extractLinks(text: string | null | undefined): string[] {
  if (!text) return [];
  return splitLinks(text)
    .filter((segment) => segment.type === 'link')
    .map((segment) => segment.value);
}

export function stripLinks(text: string | null | undefined): string {
  if (!text) return '';
  return splitLinks(text)
    .filter((segment) => segment.type === 'text')
    .map((segment) => segment.value)
    .join('')
    .trim();
}
