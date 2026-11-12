import { useLayoutEffect, useRef } from 'react';

/** Below this width the element keeps its natural height and the page scrolls as usual. */
const FILL_MIN_WIDTH = 1024;
const FILL_MIN_HEIGHT = 320;

/**
 * Sizes the element to the space left in the page area (`<main>`), so the page itself does not
 * scroll and long content scrolls inside it. `max` caps the height; `exact` sets it, for layouts
 * whose columns fill the area. Content above the element (alerts, summaries) is followed.
 */
export function useFillPageArea<T extends HTMLElement>(mode: 'max' | 'exact') {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const scroller = element?.closest('main');
    if (!element || !scroller || typeof ResizeObserver === 'undefined') return;
    const property = mode === 'max' ? 'max-height' : 'height';
    const update = () => {
      if (window.innerWidth < FILL_MIN_WIDTH) {
        element.style.removeProperty(property);
        return;
      }
      const area = scroller.getBoundingClientRect();
      const bottom = area.bottom - (parseFloat(getComputedStyle(scroller).paddingBottom) || 0);
      const top = element.getBoundingClientRect().top + scroller.scrollTop;
      element.style.setProperty(
        property,
        `${Math.max(FILL_MIN_HEIGHT, Math.floor(bottom - top))}px`,
      );
    };
    update();
    // Alerts or summaries above the element move it; the window changes the space available.
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [mode]);
  return ref;
}
