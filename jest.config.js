module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^axios-cookiejar-support$': '<rootDir>/__mocks__/axios-cookiejar-support.js',
    '^tough-cookie$': '<rootDir>/__mocks__/tough-cookie.js',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 85,
      statements: 85
    }
  },
  coverageDirectory: 'coverage',
  verbose: true,
  testTimeout: 30000 // 실제 API 호출 시 필요
};
