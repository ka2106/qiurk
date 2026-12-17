export interface ReturnCardTarget {
  to: string;
  label: string;
  title: string;
}

export function buildReturnCardTarget(
  kind: 'contractor' | 'object',
  value: string,
): ReturnCardTarget {
  const param = kind === 'object' ? 'objectCard' : 'contractorCard';
  const entityLabel = kind === 'object' ? 'объекта' : 'подрядчика';
  return {
    to: `/entities?${param}=${encodeURIComponent(value)}`,
    label: `В карточку ${entityLabel}`,
    title: `Вернуться в карточку ${entityLabel}: ${value}`,
  };
}
