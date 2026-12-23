import { Clock, UnitOfWork } from '@meal-today/domain-driven-design-application';
import type { FieldChange } from '@meal-today/meals-sync';

import { FieldRepository, type NumberedChange, type SyncAccount } from '../ports/field-repository';

export class InMemoryFields extends FieldRepository {
  readonly accounts = new Map<string, SyncAccount>();
  readonly rows = new Map<string, Map<string, NumberedChange>>();
  private lastId = 0;

  async lock(userId: string): Promise<SyncAccount> {
    return this.findOrCreate(userId);
  }

  async findOrCreate(userId: string): Promise<SyncAccount> {
    const account = this.accounts.get(userId) ?? {
      seq: 0,
      recipeBookId: this.nextId(),
      shoppingListId: this.nextId(),
    };

    this.accounts.set(userId, account);

    return account;
  }

  async findAll(userId: string): Promise<FieldChange[]> {
    return [...(this.rows.get(userId)?.values() ?? [])].map(({ change }) => change);
  }

  async save(userId: string, changes: readonly FieldChange[]): Promise<void> {
    const account = await this.findOrCreate(userId);
    const rows = this.rows.get(userId) ?? new Map<string, NumberedChange>();

    for (const change of changes) {
      account.seq += 1;
      rows.set(`${change.record}\n${change.field}`, { seq: account.seq, change });
    }
    this.rows.set(userId, rows);
  }

  async findSince(userId: string, seq: number, limit: number): Promise<NumberedChange[]> {
    return [...(this.rows.get(userId)?.values() ?? [])]
      .filter(row => row.seq > seq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  private nextId(): string {
    this.lastId += 1;

    return `00000000-0000-4000-8000-${String(this.lastId).padStart(12, '0')}`;
  }
}

export class ImmediateUnitOfWork extends UnitOfWork {
  run<Result>(work: () => Promise<Result>): Promise<Result> {
    return work();
  }
}

export class FixedClock extends Clock {
  constructor(public time: number) {
    super();
  }

  now(): Date {
    return new Date(this.time);
  }
}
