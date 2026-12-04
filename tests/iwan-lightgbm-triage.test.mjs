import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeTriageMetrics,
  partitionEvidenceForTriage,
} from '../src/lib/iwanTriage.ts';

test('partitionEvidenceForTriage keeps legacy unified ordering when mlTriageEnabled is false', () => {
  const sample = [
    { id: '1', detectedAt: '2026-12-05T08:00:00Z', triageTier: 'low', isAuditSample: false },
    { id: '2', detectedAt: '2026-12-05T09:00:00Z', triageTier: 'high', softArchivedAt: '2026-12-05T09:05:00Z', label: 'detector_false_positive' },
  ];

  const legacyRows = partitionEvidenceForTriage(sample, 'primary', false);
  assert.deepEqual(
    legacyRows.map((r) => r.id),
    ['2', '1'],
  );
});

test('partitionEvidenceForTriage separates low queue while retaining 15% audit samples in primary', () => {
  const sample = [
    { id: 'med', detectedAt: '2026-12-05T09:00:00Z', triageTier: 'medium' },
    { id: 'high', detectedAt: '2026-12-05T08:00:00Z', triageTier: 'high' },
    { id: 'low-audit', detectedAt: '2026-12-05T10:00:00Z', triageTier: 'low', isAuditSample: true },
    { id: 'low-plain', detectedAt: '2026-12-05T10:05:00Z', triageTier: 'low', isAuditSample: false },
    { id: 'fp', detectedAt: '2026-12-05T10:10:00Z', triageTier: 'high', label: 'detector_false_positive', softArchivedAt: '2026-12-05T10:11:00Z' },
  ];

  const primary = partitionEvidenceForTriage(sample, 'primary', true);
  assert.deepEqual(
    primary.map((r) => r.id),
    ['high', 'med', 'low-audit'],
  );

  const lowOnly = partitionEvidenceForTriage(sample, 'low_audit', true);
  assert.deepEqual(
    lowOnly.map((r) => r.id),
    ['low-plain'],
  );

  const labeled = partitionEvidenceForTriage(sample, 'labeled', true);
  assert.deepEqual(
    labeled.map((r) => r.id),
    ['fp'],
  );
});

test('computeTriageMetrics handles empty dataset and computes coverage & detector FPR cleanly', () => {
  const empty = computeTriageMetrics([]);
  assert.equal(empty.total, 0);
  assert.equal(empty.labelCoverage, 0);
  assert.equal(empty.detectorFpr, 0);

  const metrics = computeTriageMetrics([
    { id: '1', detectedAt: '2026-12-05T01:00:00Z', label: 'confirmed_violation', triageTier: 'high' },
    { id: '2', detectedAt: '2026-12-05T02:00:00Z', label: 'detector_false_positive', triageTier: 'low', softArchivedAt: '2026-12-05T02:01:00Z' },
    { id: '3', detectedAt: '2026-12-05T03:00:00Z', label: 'allowed_context', triageTier: 'medium', softArchivedAt: '2026-12-05T03:01:00Z' },
    { id: '4', detectedAt: '2026-12-05T04:00:00Z', triageTier: 'medium' },
  ]);

  assert.equal(metrics.total, 4);
  assert.equal(metrics.labeled, 3);
  assert.equal(metrics.labelCoverage, 0.75);
  assert.equal(metrics.detectorFpr, 0.5);
  assert.equal(metrics.primaryCount, 1);
  assert.equal(metrics.lowCount, 0);
  assert.equal(metrics.labeledCount, 3);
});
