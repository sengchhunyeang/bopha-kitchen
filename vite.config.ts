import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function resolveSiteUrl(): string {
  const candidates = [
    process.env.VITE_SITE_URL,
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];
  for (const raw of candidates) {
    const val = (raw ?? '').trim().replace(/\/+$/, '');
    if (!val || val === 'MY_APP_URL') continue;
    if (/^https?:\/\//i.test(val)) return val;
    return `https://${val}`;
  }
  return '';
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default defineConfig(() => {
  const siteUrl = resolveSiteUrl();
  const googleVerification = (
    process.env.VITE_GOOGLE_SITE_VERIFICATION ||
    process.env.GOOGLE_SITE_VERIFICATION ||
    ''
  ).trim();

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'seo-assets',
        transformIndexHtml(html: string) {
          let out = html;
          const extraTags: string[] = [];

          if (googleVerification) {
            extraTags.push(
              `    <meta name="google-site-verification" content="${escapeAttr(googleVerification)}" />`
            );
          }

          if (siteUrl) {
            const safeOrigin = escapeAttr(siteUrl);
            extraTags.push(`    <link rel="canonical" href="${safeOrigin}/" />`);
            extraTags.push(
              `    <meta property="og:url" content="${safeOrigin}/" />`
            );
            out = out
              .replace(
                /content="\/src\/assets\/images\/hero_khmer_table_1796560091265\.jpg"/g,
                `content="${safeOrigin}/src/assets/images/hero_khmer_table_1796560091265.jpg"`
              )
              .replace(
                /"image": "\/src\/assets\/images\/hero_khmer_table_1796560091265\.jpg"/,
                `"url": ${JSON.stringify(`${siteUrl}/`)},\n        "image": ${JSON.stringify(`${siteUrl}/src/assets/images/hero_khmer_table_1796560091265.jpg`)}`
              );
          }

          if (extraTags.length > 0) {
            out = out.replace('</head>', `${extraTags.join('\n')}\n  </head>`);
          }
          return out;
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          const robotsLines = [
            'User-agent: *',
            'Allow: /',
            'Disallow: /admin',
            'Disallow: /api/',
          ];
          if (siteUrl) {
            robotsLines.push(`Sitemap: ${siteUrl}/sitemap.xml`);
          }
          fs.writeFileSync(
            path.join(distDir, 'robots.txt'),
            `${robotsLines.join('\n')}\n`,
            'utf8'
          );

          if (siteUrl) {
            const lastmod = new Date().toISOString().slice(0, 10);
            const urls = [
              {loc: `${siteUrl}/`, priority: '1.0', changefreq: 'weekly'},
              {loc: `${siteUrl}/menu`, priority: '0.9', changefreq: 'daily'},
              {loc: `${siteUrl}/contact`, priority: '0.8', changefreq: 'monthly'},
            ];
            const xml = [
              '<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
              ...urls.map(
                (u) =>
                  `  <url>\n    <loc>${escapeAttr(u.loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
              ),
              '</urlset>',
              '',
            ].join('\n');
            fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
