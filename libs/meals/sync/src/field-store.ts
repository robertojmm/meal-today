/** A value that can travel as JSON. `null` means the field is not there. */
export type FieldValue =
  | null
  | boolean
  | number
  | string
  | FieldValue[]
  | { [key: string]: FieldValue };

/** A record and its fields, as an aggregate describes itself. */
export type Fields = Record<string, FieldValue>;

/** Setting one field of one record, decided at the time of its HLC. */
export interface FieldChange {
  record: string;
  field: string;
  value: FieldValue;
  hlc: string;
}

export interface StoredField {
  value: FieldValue;
  hlc: string;
}

export type RecordKind = 'dish' | 'day' | 'shopping';

export function recordOf(kind: RecordKind, id: string): string {
  return `${kind}/${id}`;
}

export function idOf(record: string): string {
  return record.slice(record.indexOf('/') + 1);
}

/**
 * The fields of every record, each with the latest value known. Applying a change keeps whichever
 * has the later HLC, so the order and the number of times changes arrive do not matter.
 */
export class FieldStore {
  private readonly records = new Map<string, Map<string, StoredField>>();

  static of(changes: Iterable<FieldChange>): FieldStore {
    const store = new FieldStore();

    for (const change of changes) {
      store.apply(change);
    }

    return store;
  }

  /** Applies a change, and tells whether it won: `false` if the field already had a later one. */
  apply({ record, field, value, hlc }: FieldChange): boolean {
    const fields = this.records.get(record) ?? new Map<string, StoredField>();
    const current = fields.get(field);

    if (current && current.hlc >= hlc) {
      return false;
    }

    fields.set(field, { value, hlc });
    this.records.set(record, fields);

    return true;
  }

  get(record: string, field: string): StoredField | undefined {
    return this.records.get(record)?.get(field);
  }

  value(record: string, field: string): FieldValue {
    return this.get(record, field)?.value ?? null;
  }

  /** The fields of a record that are there, without the ones set to `null`. */
  fieldsOf(record: string): Map<string, StoredField> {
    const present = new Map<string, StoredField>();

    for (const [field, stored] of this.records.get(record) ?? []) {
      if (stored.value !== null) {
        present.set(field, stored);
      }
    }

    return present;
  }

  recordsOf(kind: RecordKind): string[] {
    return [...this.records.keys()].filter(record => record.startsWith(`${kind}/`));
  }

  /** Every field as the change that set it, in a stable order. */
  changes(): FieldChange[] {
    const all: FieldChange[] = [];

    for (const [record, fields] of this.records) {
      for (const [field, { value, hlc }] of fields) {
        all.push({ record, field, value, hlc });
      }
    }

    return all.sort(
      (a, b) => compare(a.record, b.record) || compare(a.field, b.field) || compare(a.hlc, b.hlc),
    );
  }
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
