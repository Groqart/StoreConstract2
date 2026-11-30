import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consumeFreemiumQuota,
  FREEMIUM_DAILY_QUOTA_LIMIT,
  getFreemiumQuotaStatus,
  resetFreemiumQuotaForTests,
} from './aiRouter.ts';

test('Freemium AI quota allows up to 15 requests per day and resets on next UTC day', () => {
  resetFreemiumQuotaForTests();
  const day1 = new Date('2026-11-30T10:00:00Z');
  const day2 = new Date('2026-12-01T00:05:00Z');

  for (let i = 1; i <= FREEMIUM_DAILY_QUOTA_LIMIT; i++) {
    const res = consumeFreemiumQuota('ip-1.2.3.4', day1);
    assert.equal(res.allowed, true);
    assert.equal(res.used, i);
    assert.equal(res.remaining, FREEMIUM_DAILY_QUOTA_LIMIT - i);
  }

  const blocked = consumeFreemiumQuota('ip-1.2.3.4', day1);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  // Next day resets cleanly
  const statusDay2 = getFreemiumQuotaStatus('ip-1.2.3.4', day2);
  assert.equal(statusDay2.used, 0);
  assert.equal(statusDay2.remaining, FREEMIUM_DAILY_QUOTA_LIMIT);
});
