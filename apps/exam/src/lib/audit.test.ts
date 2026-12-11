import { describe, expect, it } from 'vitest';
import { auditActionLabel, auditEntityLabel } from './audit';

describe('auditActionLabel', () => {
  it('names RPC actions', () => {
    expect(auditActionLabel('PERSON_APPROVED')).toBe('Approved a person');
  });

  it('names trigger actions on taxonomy and batches', () => {
    expect(auditActionLabel('BATCHES_ARCHIVED')).toBe('Archived a batch');
    expect(auditActionLabel('EXAM_CATEGORIES_CREATED')).toBe('Created an exam category');
  });

  it('shows unknown codes as they are', () => {
    expect(auditActionLabel('TEST_PUBLISHED')).toBe('TEST_PUBLISHED');
    expect(auditEntityLabel('tests')).toBe('tests');
  });
});
