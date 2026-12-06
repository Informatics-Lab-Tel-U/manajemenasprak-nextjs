import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  classifyPattern,
  MAX_FORBIDDEN_PATTERNS,
  normalizeBlocklistPattern,
  parseBlocklistInput,
  saveIwanPolicy,
  setNullgenFeedEnabled,
  syncNullgenFeed,
} from '../src/lib/iwanPolicy.ts';

test('normalizeBlocklistPattern cleans protocols, wildcards, www, ports, paths, and trailing dots', () => {
  assert.equal(normalizeBlocklistPattern('https://*.OpenAI.com/chat?foo=1#top'), 'openai.com');
  assert.equal(normalizeBlocklistPattern('http://www.claude.ai:8443/new'), 'claude.ai');
  assert.equal(normalizeBlocklistPattern('chatgpt.com.'), 'chatgpt.com');
  assert.equal(normalizeBlocklistPattern('https://'), '');
  assert.equal(normalizeBlocklistPattern('www.'), '');
});

test('parseBlocklistInput handles separators, limits, and short keyword warnings', () => {
  const parsed = parseBlocklistInput('claude.ai, https://perplexity.ai/search\n ai  v0.dev\nclaude.ai');
  assert.deepEqual(parsed.patterns, ['claude.ai', 'perplexity.ai', 'ai', 'v0.dev']);
  assert.deepEqual(parsed.shortKeywords, ['ai']);
  assert.equal(parsed.overflowCount, 0);
  assert.deepEqual(parsed.tooLongItems, []);

  const many = Array.from({ length: MAX_FORBIDDEN_PATTERNS + 12 }, (_, i) => `host-${i}.ai`).join('\n');
  const overflowed = parseBlocklistInput(`${many}\n${'x'.repeat(125)}.com`);
  assert.equal(overflowed.patterns.length, MAX_FORBIDDEN_PATTERNS);
  assert.equal(overflowed.overflowCount, 12);
  assert.equal(overflowed.tooLongItems.length, 1);
});

test('classifyPattern distinguishes domain hostnames from title keywords', () => {
  assert.equal(classifyPattern('claude.ai'), 'domain');
  assert.equal(classifyPattern('gemini.google.com'), 'domain');
  assert.equal(classifyPattern('chatgpt'), 'keyword');
  assert.equal(classifyPattern('deepseek'), 'keyword');
});

test('policy persistence helpers handle success and non-JSON proxy errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === '/api/iwan/policy' && init?.method === 'PUT') {
      return new Response(
        JSON.stringify({
          ok: true,
          data: {
            forbiddenPatterns: ['chatgpt', 'claude.ai'],
            feedDomains: ['perplexity.ai'],
            feedConfig: {
              enabled: true,
              sourceUrl: 'https://raw.githubusercontent.com/nullgen-inc/ai-blocklist/main/lists/ai.domains.txt',
              etag: '"e1"',
              lastSyncedAt: '2026-12-07T00:00:00Z',
              lastError: null,
              domainCount: 1,
            },
            updatedAt: '2026-12-07T00:00:00Z',
          },
        }),
        { status: 200 },
      );
    }
    if (url === '/api/iwan/policy/feed/sync') {
      return new Response('<html>502 Bad Gateway</html>', { status: 502 });
    }
    if (url === '/api/iwan/policy/feed') {
      return new Response(JSON.stringify({ ok: false, error: 'Forbidden' }), { status: 403 });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });

  const saved = await saveIwanPolicy(['chatgpt', 'claude.ai']);
  assert.deepEqual(saved.forbiddenPatterns, ['chatgpt', 'claude.ai']);
  assert.deepEqual(saved.feedDomains, ['perplexity.ai']);

  await assert.rejects(() => syncNullgenFeed(), /HTTP 502/);
  await assert.rejects(() => setNullgenFeedEnabled(false), /Forbidden/);
});
