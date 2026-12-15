const esModules = ['@ngrx', '@ngrx/signals',''].join('*/|');

/* eslint-disable */
export default {
  displayName: 'akita',
  preset: '../../jest.preset.js',
  setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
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
