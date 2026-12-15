module.exports = {
  docs: [
    {
      type: 'doc',
      id: 'installation',
    },
    'signal-store',
    {
      type: 'doc',
      id: 'store',
    },
    {
      type: 'doc',
      id: 'query',
    },
    {
      type: 'doc',
      id: 'config',
    },
    {
      type: 'category',
      label: 'Entities Management',
      items: ['entities/entity-store', 'entities/query-entity', 'entities/active', 'entities/sorting'],
    },
    {
      type: 'doc',
      id: 'ui',
    },
    {
      type: 'doc',
      id: 'transactions',
    },
    {
      type: 'doc',
      id: 'best-practices',
    },
    {
      type: 'doc',
      id: 'immer',
    },
    {
      type: 'category',
      label: 'Additional Functionality',
      items: [
        'additional/cache',
        'additional/middleware',
        'additional/reset',
        'additional/events',
        'additional/operators',
        'additional/array',
        'additional/notifications',
        'additional/functional-api',
        'additional/class',
      ],
    },
    {
      type: 'category',
      label: 'Plugins',
      items: ['plugins/state-history', 'plugins/dirty-check', 'plugins/pagination'],
    },
    {
      type: 'category',
      label: 'Enhancers',
      items: ['enhancers/devtools', 'enhancers/persist-state', 'enhancers/snapshot', 'enhancers/cli'],
    },
    {
      type: 'category',
      label: 'Angular',
      items: [
        'angular/architecture',
        'angular/local-state',
        'angular/entity-service',
        'angular/effects',
        {
          type: 'link',
          label: 'NgEntityService - OData Pattern',
          href: 'https://github.com/rosostolato/akita-ng-odata-service',
        },
        {
          type: 'link',
          label: 'Akita Firebase',
          href: 'https://github.com/dappsnation/akita-ng-fire',
        },
        'angular/router',
        {
          type: 'link',
          label: 'Filters Manager',
          href: 'https://manudss.github.io/akita-filters-plugin/',
        },
        'angular/tests',
        'angular/hmr',
      ],
    },
  ],
};
