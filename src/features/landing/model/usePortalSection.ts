import { useEffect, useState, type RefObject } from 'react';

/** Follow the visible section without changing the URL or adding history entries on scroll. */
export function usePortalSection(
  headerRef: RefObject<HTMLElement | null>,
  sectionKey: string,
  locationKey: string,
  enabled: boolean,
) {
  const [current, setCurrent] = useState<{ locationKey: string; id: string } | null>(null);

  useEffect(() => {
    const header = headerRef.current;
    const portal = header?.parentElement;
    if (!header || !portal) return;
    const previousHeight = portal.style.getPropertyValue('--portal-header-height');
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = header.getBoundingClientRect();
      if (!bounds.height) return;
      portal.style.setProperty('--portal-header-height', `${bounds.height}px`);
      if (!enabled) return;

      const sections = sectionKey
        .split(',')
        .map((id) => document.getElementById(id))
        .filter((section): section is HTMLElement => !!section);
      let id = sections[0]?.id;
      // The active section is the one crossing a line in the upper third of the area below the
      // sticky header. The header height varies (one or two rows), so a fixed offset under it
      // left the previous section highlighted while the reader already looked at the next one.
      const line = bounds.bottom + Math.max(48, (window.innerHeight - bounds.bottom) * 0.3);
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) id = section.id;
      }
      // A short footer cannot reach the header when the document has reached its end.
      if (
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      )
        id = sections.at(-1)?.id;
      if (id) {
        const selectedId = id;
        setCurrent((previous) =>
          previous?.locationKey === locationKey && previous.id === selectedId
            ? previous
            : { locationKey, id: selectedId },
        );
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(header);
    observer?.observe(portal);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (previousHeight) portal.style.setProperty('--portal-header-height', previousHeight);
      else portal.style.removeProperty('--portal-header-height');
    };
  }, [headerRef, sectionKey, locationKey, enabled]);

  return current?.locationKey === locationKey ? current.id : null;
}
