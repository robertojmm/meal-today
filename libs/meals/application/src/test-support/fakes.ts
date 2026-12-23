import { Clock, UnitOfWork } from '@meal-today/domain-driven-design-application';
import { Family } from '@meal-today/meals-domain';
import type { FieldChange } from '@meal-today/meals-sync';

import { type FamilyLink, FamilyRepository, type PersonView } from '../ports/family-repository';
import { FieldRepository, type NumberedChange, type SyncAccount } from '../ports/field-repository';

export class InMemoryFields extends FieldRepository {
  readonly accounts = new Map<string, SyncAccount>();
  readonly rows = new Map<string, Map<string, NumberedChange>>();
  private lastId = 0;

  async lock(familyId: string): Promise<SyncAccount> {
    return this.findOrCreate(familyId);
  }

  async findOrCreate(familyId: string): Promise<SyncAccount> {
    const account = this.accounts.get(familyId) ?? {
      seq: 0,
      recipeBookId: this.nextId(),
      shoppingListId: this.nextId(),
    };

    this.accounts.set(familyId, account);

    return account;
  }

  async findAll(familyId: string): Promise<FieldChange[]> {
    return [...(this.rows.get(familyId)?.values() ?? [])].map(({ change }) => change);
  }

  async save(familyId: string, changes: readonly FieldChange[]): Promise<void> {
    const account = await this.findOrCreate(familyId);
    const rows = this.rows.get(familyId) ?? new Map<string, NumberedChange>();

    for (const change of changes) {
      account.seq += 1;
      rows.set(`${change.record}\n${change.field}`, { seq: account.seq, change });
    }
    this.rows.set(familyId, rows);
  }

  async findSince(familyId: string, seq: number, limit: number): Promise<NumberedChange[]> {
    return [...(this.rows.get(familyId)?.values() ?? [])]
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

/** Families in memory. Like the database, moving someone forgets their bans and empties families. */
export class InMemoryFamilies extends FamilyRepository {
  readonly memberships = new Map<string, string>();
  readonly families = new Set<string>();
  readonly links = new Map<string, FamilyLink>();

  constructor(private readonly fields: InMemoryFields) {
    super();
  }

  async familyOf(userId: string): Promise<string> {
    if (!this.memberships.has(userId)) {
      this.families.add(userId);
      this.memberships.set(userId, userId);
    }

    return this.memberships.get(userId) as string;
  }

  async lock(familyId: string): Promise<Family> {
    const members = [...this.memberships].filter(([, id]) => id === familyId).map(([user]) => user);

    return Family.fromPrimitives({ id: familyId, members });
  }

  async create(familyId: string): Promise<void> {
    this.families.add(familyId);
  }

  async move(userId: string, familyId: string): Promise<void> {
    const from = this.memberships.get(userId);

    this.memberships.set(userId, familyId);
    if (!from) {
      return;
    }
    this.fields.rows.get(from)?.forEach((row, key) => {
      if (row.change.field === `bannedAt/${userId}`) {
        this.fields.rows.get(from)?.delete(key);
      }
    });
    if (![...this.memberships.values()].includes(from)) {
      this.families.delete(from);
      this.fields.rows.delete(from);
      this.fields.accounts.delete(from);
      this.links.delete(from);
    }
  }

  async saveLink(link: FamilyLink): Promise<void> {
    this.links.set(link.familyId, link);
  }

  async findLink(token: string): Promise<FamilyLink | undefined> {
    return [...this.links.values()].find(link => link.token === token);
  }

  async linkOf(familyId: string): Promise<FamilyLink | undefined> {
    return this.links.get(familyId);
  }

  async membersOf(familyId: string): Promise<PersonView[]> {
    return [...this.memberships]
      .filter(([, id]) => id === familyId)
      .map(([user]) => ({ userId: user, name: user, avatar: null }));
  }
}
