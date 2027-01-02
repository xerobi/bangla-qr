import { defineConfig } from 'vitepress'

/**
 * Documentation site, served from https://xerobi.github.io/bangla-qr/.
 *
 * @see https://vitepress.dev/reference/site-config
 */
export default defineConfig({
  lang: 'en',
  title: 'bangla-qr',
  description: 'Build, parse and validate Bangla QR merchant payment codes',
  base: '/bangla-qr/',
  lastUpdated: true,
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/getting-started' },
      { text: 'API', link: '/api' },
      { text: 'CLI', link: '/cli' },
      { text: 'Playground', link: '/playground' },
      { text: 'npm', link: 'https://www.npmjs.com/package/bangla-qr' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Payload format', link: '/format' },
          { text: 'Playground', link: '/playground' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'API', link: '/api' },
          { text: 'Command line', link: '/cli' },
          { text: 'Errors', link: '/errors' },
        ],
      },
      { text: 'Project', items: [{ text: 'Releasing', link: '/releasing' }] },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/xerobi/bangla-qr' }],
    search: { provider: 'local' },
    editLink: { pattern: 'https://github.com/xerobi/bangla-qr/edit/main/docs/:path' },
    footer: { message: 'Released under the MIT License.', copyright: 'Copyright © 2027 Xerobi' },
  },
})
