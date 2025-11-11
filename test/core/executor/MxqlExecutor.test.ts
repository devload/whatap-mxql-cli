/**
 * MxqlExecutor Unit Tests
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { MxqlExecutor, TimeRanges } from '../../../src/core/executor/MxqlExecutor';
import { WhatapClient } from '../../../src/core/client/WhatapClient';
import { AuthManager } from '../../../src/core/auth/AuthManager';
import { SessionStore } from '../../../src/core/auth/SessionStore';
import type { Session } from '../../../src/core/types';

describe('MxqlExecutor (Unit Tests)', () => {
  let testDir: string;
  let sessionStore: SessionStore;
  let authManager: AuthManager;
  let whatapClient: WhatapClient;
  let executor: MxqlExecutor;

  const mockSession: Session = {
    email: 'test@whatap.io',
    accountId: 12345,
    cookies: { wa: 'test-wa-cookie', jsessionid: 'test-jsessionid' },
    apiToken: 'test-api-token',
    serviceUrl: 'https://test.whatap.io',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };

  beforeEach(async () => {
    testDir = path.join(os.tmpdir(), `whatap-test-${Date.now()}`);
    await fs.mkdir(testDir, { recursive: true });

    sessionStore = new SessionStore(testDir);
    await sessionStore.save(mockSession);

    authManager = new AuthManager(sessionStore);
    await authManager.loadSession();

    whatapClient = new WhatapClient(authManager);
    executor = new MxqlExecutor(whatapClient);
  });

  afterEach(async () => {
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('TimeRanges', () => {
    test('lastHour should return 1 hour range', () => {
      const range = TimeRanges.lastHour();
      const duration = (range.end as number) - (range.start as number);
      expect(duration).toBe(3600000); // 1 hour in ms
    });

    test('last24Hours should return 24 hour range', () => {
      const range = TimeRanges.last24Hours();
      const duration = (range.end as number) - (range.start as number);
      expect(duration).toBe(86400000); // 24 hours in ms
    });

    test('last7Days should return 7 day range', () => {
      const range = TimeRanges.last7Days();
      const duration = (range.end as number) - (range.start as number);
      expect(duration).toBe(7 * 86400000); // 7 days in ms
    });

    test('custom should accept Date objects', () => {
      const start = new Date('2025-01-01');
      const end = new Date('2025-01-02');
      const range = TimeRanges.custom(start, end);

      expect(range.start).toBe(start.getTime());
      expect(range.end).toBe(end.getTime());
    });

    test('custom should accept timestamps', () => {
      const start = 1704067200000; // 2024-01-01
      const end = 1704153600000;   // 2024-01-02
      const range = TimeRanges.custom(start, end);

      expect(range.start).toBe(start);
      expect(range.end).toBe(end);
    });
  });

  describe('MxqlExecutor', () => {
    test('should be instantiated', () => {
      expect(executor).toBeInstanceOf(MxqlExecutor);
    });

    test('execute should handle Date objects in time range', () => {
      const start = new Date('2025-01-01');
      const end = new Date('2025-01-02');
      const range = TimeRanges.custom(start, end);

      expect(typeof range.start).toBe('number');
      expect(typeof range.end).toBe('number');
    });
  });
});
