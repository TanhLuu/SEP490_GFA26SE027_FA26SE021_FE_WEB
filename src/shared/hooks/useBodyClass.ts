import { useLayoutEffect } from 'react';

/**
 * Marks `<body>` while a component is mounted, so styles can reach its portals (dialogs, menus).
 * An explicit marker avoids body-level relational selectors observing changes throughout the page.
 */
export function useBodyClass(className: string) {
  useLayoutEffect(() => {
    document.body.classList.add(className);
    return () => document.body.classList.remove(className);
  }, [className]);
}
