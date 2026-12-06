import { useEffect } from 'react';

interface PageSeoProps {
  title: string;
  description: string;
  path?: string;
  image?: string;
  noIndex?: boolean;
}

/** Scoped metadata: each portal keeps its own origin; private URLs and development are not indexed. */
export function PageSeo({ title, description, path = '/', image, noIndex = false }: PageSeoProps) {
  useEffect(() => {
    const previousTitle = document.title;
    const canonical = new URL(path, window.location.origin);
    canonical.search = '';
    canonical.hash = '';
    const local =
      /^(localhost|127\.0\.0\.1|\[::1\])$/.test(canonical.hostname) ||
      canonical.hostname.endsWith('.localhost');
    const restore: (() => void)[] = [];
    function set(selector: string, element: HTMLMetaElement | HTMLLinkElement) {
      const previous = [...document.head.querySelectorAll(selector)];
      previous.forEach((node) => node.remove());
      document.head.append(element);
      restore.push(() => {
        element.remove();
        previous.forEach((node) => document.head.append(node));
      });
    }
    function meta(name: string, content: string, property = false) {
      const element = document.createElement('meta');
      element.setAttribute(property ? 'property' : 'name', name);
      element.content = content;
      set(`meta[${property ? 'property' : 'name'}="${name}"]`, element);
    }
    document.title = title;
    meta('description', description);
    meta('robots', noIndex || local ? 'noindex, follow' : 'index, follow');
    const link = document.createElement('link');
    link.rel = 'canonical';
    link.href = canonical.href;
    set('link[rel="canonical"]', link);
    meta('og:type', 'website', true);
    meta('og:locale', 'vi_VN', true);
    meta('og:site_name', 'BizConnect', true);
    meta('og:title', title, true);
    meta('og:description', description, true);
    meta('og:url', canonical.href, true);
    meta('twitter:card', image ? 'summary_large_image' : 'summary');
    meta('twitter:title', title);
    meta('twitter:description', description);
    // Remove a platform preview image inherited from the static head on association pages.
    for (const [name, property] of [
      ['og:image', true],
      ['twitter:image', false],
    ] as const) {
      if (image) meta(name, new URL(image, canonical.origin).href, property);
      else {
        const selector = `meta[${property ? 'property' : 'name'}="${name}"]`;
        const old = [...document.head.querySelectorAll(selector)];
        old.forEach((node) => node.remove());
        restore.push(() => old.forEach((node) => document.head.append(node)));
      }
    }
    return () => {
      document.title = previousTitle;
      restore.reverse().forEach((undo) => undo());
    };
  }, [title, description, path, image, noIndex]);
  return null;
}
