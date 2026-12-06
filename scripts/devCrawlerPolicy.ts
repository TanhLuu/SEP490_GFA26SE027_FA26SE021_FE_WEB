import type { Plugin } from 'vite';

/** The development server is never indexed; production rules live in deploy/nginx.conf. */
export function devCrawlerPolicy(): Plugin {
  return {
    name: 'bizconnect-dev-crawler-policy',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        response.setHeader('X-Robots-Tag', 'noindex, nofollow');
        if (request.url?.split('?')[0] === '/robots.txt') {
          response.setHeader('Content-Type', 'text/plain; charset=utf-8');
          response.end('User-agent: *\nDisallow: /\n');
          return;
        }
        next();
      });
    },
  };
}
