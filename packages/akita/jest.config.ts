const esModules = ['@ngrx', '@ngrx/signals',''].join('*/|');

/* eslint-disable */
export default {
  displayName: 'akita',
  preset: '../../jest.preset.js',
  moduleNameMapper: {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '^@ngrx/signals$': '@local-tests/ngrx-signals',
  },
  globals: {
    'ts-jest': {
      tsconfig: '<rootDir>/tsconfig.spec.json',
      isolatedModules: true,
    },
  },
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(ts|mjs|js|html)$': 'jest-preset-angular',
  },
  transformIgnorePatterns: ['node_modules/(?!.*\\.mjs$|@ngrx/signals)'],

  moduleFileExtensions: ['ts', 'js'],
  coverageDirectory: '../../coverage/packages/akita',
};
