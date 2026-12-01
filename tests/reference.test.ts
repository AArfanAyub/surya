import { describe, expect, it } from 'vitest';
import { generateReference } from '../src/lib/reference';

describe('order references', () => {
  it('uses the SURYA-YYYYMMDD-XXXXX shape with uppercase alphanumerics', () => {
    const reference = generateReference(new Date('2026-12-01T10:00:00Z'));
    expect(reference).toMatch(/^SURYA-20261201-[A-Z0-9]{5}$/);
  });

  it('uses Malaysia local date (UTC+8) for the date stamp', () => {
    const reference = generateReference(new Date('2026-12-01T16:30:00Z'));
    expect(reference).toMatch(/^SURYA-20261202-/);
  });

  it('generates practically collision-free unique suffixes', () => {
    // The spec fixes a 5-character alphanumeric suffix: 36^5 = 60,466,176 values.
    // Drawing 5000 at random has an expected ~0.21 birthday-paradox collisions,
    // so requiring all 5000 to be unique is statistically invalid. Assert a
    // >=99.8% unique rate instead, which still catches a low-entropy generator.
    const references = new Set(Array.from({ length: 5000 }, () => generateReference()));
    expect(references.size).toBeGreaterThanOrEqual(4990);
  });
});
