/* Enforces docs/RULES.md section 3 and docs/ARCHITECTURE.md sections 2 and 3. */
const API = '^apps/api/src';
const adapterOnly = (name, packagePattern, allowedPaths) => ({
  name: `vendor-${name}-only-in-adapter`,
  comment: `${name} may be imported only inside its adapter (docs/RULES.md section 5).`,
  severity: 'error',
  from: { pathNot: allowedPaths.concat(['\\.test\\.ts$', '^apps/api/test/']) },
  to: { dependencyTypes: ['npm', 'npm-dev', 'npm-peer', 'npm-optional'], path: packagePattern },
});

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Modules may not depend on each other in a circle.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      comment: 'A file nobody uses is dead code (Knip also checks exports).',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '\\.d\\.ts$',
          '(^|/)\\.[^/]+\\.(js|cjs|mjs|ts)$',
          'config\\.(js|ts|cjs|mjs)$',
          '\\.(test|spec)\\.ts$',
          'scripts/',
          'test/',
          'server\\.ts$',
          // Next.js loads these by name, so nothing imports them.
          'apps/web/src/app/.*(page|layout|template|route)\\.tsx?$',
        ],
      },
      to: {},
    },
    {
      name: 'shared-stands-alone',
      comment: 'packages/shared may not import from either app.',
      severity: 'error',
      from: { path: '^packages/shared/' },
      to: { path: '^apps/' },
    },
    {
      name: 'apps-do-not-import-each-other',
      comment: 'The web and the API talk over HTTP and share only packages/shared.',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: '^apps/api/' },
    },
    {
      name: 'api-does-not-import-web',
      severity: 'error',
      from: { path: '^apps/api/' },
      to: { path: '^apps/web/' },
    },
    {
      name: 'module-entry-is-index',
      comment: 'Another module is used only through its index.ts (docs/RULES.md section 3).',
      severity: 'error',
      from: { path: `${API}/modules/([^/]+)/` },
      to: {
        path: `${API}/modules/[^/]+/`,
        pathNot: [`${API}/modules/$1/`, `${API}/modules/[^/]+/index\\.ts$`],
      },
    },
    {
      name: 'controller-does-not-touch-data',
      comment: 'Controllers map input and output; data goes through the service.',
      severity: 'error',
      from: { path: '\\.controller\\.ts$' },
      to: { path: ['\\.repository(\\.mongo)?\\.ts$', '\\.model\\.ts$'] },
    },
    {
      name: 'service-stays-pure',
      comment: 'Services hold rules only: no routes, controllers, models or Mongo repositories.',
      severity: 'error',
      from: { path: '\\.service\\.ts$' },
      to: {
        path: [
          '\\.routes\\.ts$',
          '\\.controller\\.ts$',
          '\\.model\\.ts$',
          '\\.repository\\.mongo\\.ts$',
        ],
      },
    },
    {
      name: 'repository-does-not-reach-up',
      severity: 'error',
      from: { path: '\\.repository(\\.mongo)?\\.ts$' },
      to: { path: ['\\.service\\.ts$', '\\.controller\\.ts$', '\\.routes\\.ts$'] },
    },
    {
      name: 'routes-do-not-reach-data',
      severity: 'error',
      from: { path: '\\.routes\\.ts$' },
      to: { path: ['\\.repository(\\.mongo)?\\.ts$', '\\.model\\.ts$', '\\.service\\.ts$'] },
    },
    {
      name: 'model-is-private-to-its-repository',
      comment: 'A model is imported only by the Mongo repository next to it.',
      severity: 'error',
      from: { pathNot: ['\\.repository\\.mongo\\.ts$', '\\.model\\.ts$', '\\.test\\.ts$'] },
      to: { path: '\\.model\\.ts$' },
    },
    {
      name: 'production-code-does-not-import-tests',
      severity: 'error',
      from: {
        pathNot: [
          '\\.test\\.ts$',
          '\\.contract\\.ts$',
          '^apps/api/test/',
          '^apps/e2e/',
          'vitest\\.config',
        ],
      },
      to: { path: ['\\.test\\.ts$', '^apps/api/test/'] },
    },
    adapterOnly('mongoose', '^mongoose$', [
      '\\.model\\.ts$',
      '\\.repository\\.mongo\\.ts$',
      `${API}/platform/database/`,
      `${API}/platform/auth/`,
      `${API}/platform/migrations/`,
    ]),
    adapterOnly('pino', '^pino$', [`${API}/platform/logging/providers/pino/`]),
    adapterOnly('better-auth', '^better-auth', [`${API}/platform/auth/providers/better-auth/`]),
    adapterOnly('aws-sdk', '^@aws-sdk/', [`${API}/platform/storage/providers/`]),
    adapterOnly('sentry', '^@sentry/', [
      `${API}/platform/error-reporting/providers/sentry/`,
      '^apps/web/src/lib/errors/',
    ]),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.depcruise.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    exclude: { path: ['/dist/', '/\\.next/', 'node_modules'] },
  },
};
