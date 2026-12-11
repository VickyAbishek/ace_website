/** Plain-English labels for audit actions (PLAN §8.2 Audit log). Unknown actions fall back to their code. */
const LABELS: Record<string, string> = {
  PERSON_APPROVED: 'Approved a person',
  PERSON_REJECTED: 'Rejected a person',
  PERSON_ROLE_CHANGED: 'Changed a role',
  PERSON_STATUS_CHANGED: 'Changed account status',
  PERSON_ANONYMISED: 'Removed personal data',
  PEOPLE_UPSERTED: 'Added or updated people from a list',
  LOGIN_CONFLICT: 'Sign-in conflict (two Google accounts, one email)',
  BATCH_MEMBER_ADDED: 'Added a batch member',
  BATCH_MEMBER_REMOVED: 'Removed a batch member',
};

const ENTITY_LABELS: Record<string, string> = {
  people: 'Person',
  batches: 'Batch',
  exam_categories: 'Exam category',
  subjects: 'Subject',
  topics: 'Topic',
};

export function auditActionLabel(action: string): string {
  if (LABELS[action]) return LABELS[action];
  const m = /^(EXAM_CATEGORIES|BATCHES|SUBJECTS|TOPICS)_(CREATED|UPDATED|ARCHIVED|RESTORED|DELETED)$/.exec(
    action,
  );
  if (m) {
    const thing = {
      EXAM_CATEGORIES: 'an exam category',
      BATCHES: 'a batch',
      SUBJECTS: 'a subject',
      TOPICS: 'a topic',
    }[m[1] as string];
    const verb = {
      CREATED: 'Created',
      UPDATED: 'Edited',
      ARCHIVED: 'Archived',
      RESTORED: 'Restored',
      DELETED: 'Deleted',
    }[m[2] as string];
    return `${verb} ${thing}`;
  }
  return action;
}

export function auditEntityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity;
}

export const AUDIT_ENTITIES = Object.keys(ENTITY_LABELS);
