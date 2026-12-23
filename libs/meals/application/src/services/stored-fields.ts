import {
  type FieldChange,
  type FieldStore,
  Hlc,
  HybridClock,
  SERVER_DEVICE_ID,
} from '@meal-today/meals-sync';

export interface FieldKey {
  record: string;
  field: string;
}

export function keyOf({ record, field }: FieldKey): string {
  return `${record}\n${field}`;
}

/** The fields as the store has them now, to be saved. */
export function latestOf(store: FieldStore, fields: Iterable<FieldKey>): FieldChange[] {
  return [...fields].map(({ record, field }) => {
    const { value, hlc } = store.get(record, field) as { value: FieldChange['value']; hlc: string };

    return { record, field, value, hlc };
  });
}

/** Stamps of the server, after every change it knows of. */
export function serverStamps(store: FieldStore, now: number): () => string {
  const clock = new HybridClock(SERVER_DEVICE_ID, () => now);

  for (const { hlc } of store.changes()) {
    clock.receive(Hlc.fromString(hlc));
  }

  return () => clock.tick().toPrimitives();
}
