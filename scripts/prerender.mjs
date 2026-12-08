import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

// Render only pure public content. No auth initialization, API requests or customer data.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { renderMarketing } = await server.ssrLoadModule('/src/features/landing/seo-entry.tsx');
  const { html, title, description } = renderMarketing();
  const escape = (value) =>
    value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const origin = '__BIZCONNECT_ORIGIN__'; // Replaced by the existing container bootstrap, never a tenant canonical.
  let template = await readFile(resolve('dist/index.html'), 'utf8');
  template = template.replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`);
  const metadata = [
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${origin}/" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="vi_VN" />',
    '<meta property="og:site_name" content="BizConnect" />',
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${origin}/" />`,
    `<meta property="og:image" content="${origin}/brand/bizconnect-social.png?v=bc1" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="BizConnect — Quản lý hiệp hội và kết nối doanh nghiệp" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escape(title)}" />`,
    `<meta name="twitter:description" content="${escape(description)}" />`,
    `<meta name="twitter:image" content="${origin}/brand/bizconnect-social.png?v=bc1" />`,
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'BizConnect', url: origin + '/', description, inLanguage: 'vi' }).replaceAll('<', '\\u003c')}</script>`,
  ];
  // Route CSS is normally loaded by JS; the HTML fallback needs its stylesheet immediately.
  for (const name of await readdir(resolve('dist/assets'))) {
    if (
      name.endsWith('.css') &&
      (await readFile(resolve('dist/assets', name), 'utf8')).includes('.marketing-hero')
    )
      metadata.push(`<link rel="stylesheet" href="/assets/${name}" />`);
  }
  template = template.replace('</head>', metadata.join('\n') + '\n</head>');
  template = template.replace('<div id="root"></div>', `<div id="root">${html}</div>`);
  await writeFile(resolve('dist/marketing.html'), template);
  console.log('Public homepage prerendered; application and tenant hosts retain the SPA shell.');
} finally {
  await server.close();
}
