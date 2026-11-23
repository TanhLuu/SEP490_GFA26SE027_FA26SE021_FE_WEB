import type { ComponentProps, MouseEvent } from 'react';
import { useLinkClickHandler } from 'react-router';

type TableRowProps = Omit<ComponentProps<'tr'>, 'onClick'> & {
  href?: string;
  onOpen?: () => void;
};

/** Expand the primary link/button target without intercepting controls or text selection. */
function canOpen(event: MouseEvent<HTMLTableRowElement>) {
  const target = event.target;
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    target instanceof Element &&
    !target.closest(
      'a, button, input, select, textarea, label, summary, [role="button"], [role="switch"], [role="checkbox"], [contenteditable="true"], [data-row-action]',
    ) &&
    !event.currentTarget.ownerDocument.getSelection()?.toString()
  );
}

function LinkedTableRow({ href, ...props }: TableRowProps & { href: string }) {
  const open = useLinkClickHandler<HTMLTableRowElement>(href);
  return <OpenTableRow {...props} open={open} />;
}

function OpenTableRow({
  open,
  className = '',
  ...props
}: Omit<TableRowProps, 'href' | 'onOpen'> & {
  open?: (event: MouseEvent<HTMLTableRowElement>) => void;
}) {
  return (
    <tr
      {...props}
      onClick={open ? (event) => canOpen(event) && open(event) : undefined}
      className={`${open ? 'cursor-pointer hover:bg-subtle/60 focus-within:bg-subtle/60' : ''} ${className}`}
    />
  );
}

/** Keep a real link or button in a cell for keyboard access; the row retains table semantics. */
export function TableRow({ href, onOpen, ...props }: TableRowProps) {
  return href ? (
    <LinkedTableRow {...props} href={href} />
  ) : (
    <OpenTableRow {...props} open={onOpen} />
  );
}
