import assert from 'node:assert/strict';
import { test } from 'node:test';

import { REDACTED, redactHeaders, redactRequest } from './log-redaction.js';

test('keeps only the headers known to be harmless', () => {
  const headers = redactHeaders({
    'User-Agent': 'Edge',
    cookie: 'session=secret',
    'x-vercel-oidc-token': 'token',
    'x-forwarded-for': '1.2.3.4',
  });

  assert.deepEqual(headers, {
    'User-Agent': 'Edge',
    cookie: REDACTED,
    'x-vercel-oidc-token': REDACTED,
    'x-forwarded-for': REDACTED,
  });
});

test('hides where requests come from, and keeps the rest as it comes', () => {
  const params = { splat: ['v1', 'account', 'recovery-code'] };
  const request = redactRequest({
    url: '/api/v1/account/recovery-code',
    params,
    headers: { referer: 'https://meal-today.example/account', cookie: 'secret' },
    remoteAddress: '1.2.3.4',
  });

  assert.equal(request.url, '/api/v1/account/recovery-code');
  assert.equal(request.params, params);
  assert.deepEqual(request.headers, {
    referer: 'https://meal-today.example/account',
    cookie: REDACTED,
  });
  assert.equal(request.remoteAddress, REDACTED);
});
