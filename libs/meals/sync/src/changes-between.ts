import type { Snapshot } from './aggregate-fields';
import type { FieldChange, FieldValue } from './field-store';

/**
 * The changes that turn one snapshot into another, all stamped with the same HLC: what one save on the
 * device decided. A dish that is gone is deleted, leaving a tombstone; any other record that is gone
 * has its fields emptied. A record that is new brings every field, the empty ones too, so that bringing
 * back a deleted dish, by undoing, clears its tombstone.
 */
export function changesBetween(before: Snapshot, after: Snapshot, hlc: string): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const [record, fields] of after) {
    const previous = before.get(record);

    for (const field of new Set([...Object.keys(previous ?? {}), ...Object.keys(fields)])) {
      const value = fields[field] ?? null;

      if (!previous || !isSame(value, previous[field] ?? null)) {
        changes.push({ record, field, value, hlc });
      }
    }
  }

  for (const [record, fields] of before) {
    if (after.has(record)) {
      continue;
    }
    if (record.startsWith('dish/')) {
      changes.push({ record, field: 'deleted', value: true, hlc });
    } else {
      for (const field of Object.keys(fields)) {
        if (fields[field] !== null) {
          changes.push({ record, field, value: null, hlc });
        }
      }
    }
  }

  return changes;
}

function isSame(a: FieldValue, b: FieldValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
