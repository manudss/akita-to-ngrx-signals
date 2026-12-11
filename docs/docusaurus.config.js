const repo = 'https://github.com/manudss/akita-to-ngrx-signals';

module.exports = {
  title: 'Akita on NgRx Signals',
  tagline: 'Akita Store and Query APIs for Angular',
  baseUrl: '/akita-to-ngrx-signals/',
  url: 'https://manudss.github.io',
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'warn',
  favicon: 'img/favicon.ico',
  organizationName: 'manudss',
  projectName: 'akita-to-ngrx-signals',
  themeConfig: {
    navbar: {
      title: 'Akita on NgRx Signals',
      items: [
        { to: 'docs/installation', label: 'Get started', position: 'left' },
        { to: 'docs/signal-store', label: 'SignalStore bridge', position: 'left' },
        { to: 'sample-app', label: 'Local examples', position: 'left' },
        { href: repo, label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        { title: 'Docs', items: [
          { label: 'The Store', to: 'docs/store' },
          { label: 'The Query', to: 'docs/query' },
        ] },
        { title: 'Project', items: [
          { label: 'Repository', href: repo },
          { label: 'Issues', href: `${repo}/issues` },
        ] },
      ],
      copyright: 'Fork maintained by manudss. Based on Akita by Netanel Basal and upstream contributors. Original documentation: Salesforce, Inc. See the project license.',
    },
    prism: {
      theme: require('prism-react-renderer/themes/nightOwlLight'),
      darkTheme: require('prism-react-renderer/themes/nightOwl'),
    },
  },
  presets: [
    [
      '@docusaurus/preset-classic',
      {
        docs: { sidebarCollapsible: true, sidebarPath: require.resolve('./sidebars.js') },
        theme: { customCss: require.resolve('./src/css/custom.css') },
      },
    ],
  ],
};
