import { Fragment, type MouseEvent } from 'react';
import { cn } from '../../lib/cn';
import { splitLinks } from '../../lib/links';

export interface LinkifiedTextProps {
  text: string;
  className?: string;
  linkClassName?: string;
  stopPropagation?: boolean;
}

export function LinkifiedText({
  text,
  className,
  linkClassName,
  stopPropagation = false,
}: LinkifiedTextProps) {
  const segments = splitLinks(text);

  const handleClick = stopPropagation
    ? (event: MouseEvent<HTMLAnchorElement>) => event.stopPropagation()
    : undefined;

  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.type === 'link' ? (
          <a
            key={`${segment.value}-${index}`}
            href={segment.value}
            target="_blank"
            rel="noopener noreferrer"
            title={segment.value}
            onClick={handleClick}
            onKeyDown={stopPropagation ? (event) => event.stopPropagation() : undefined}
            className={cn(
              'break-all text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent',
              linkClassName,
            )}
          >
            {segment.value}
          </a>
        ) : (
          <Fragment key={index}>{segment.value}</Fragment>
        ),
      )}
    </span>
  );
}
