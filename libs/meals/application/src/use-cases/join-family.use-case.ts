import { type Clock, type UnitOfWork, UseCase } from '@meal-today/domain-driven-design-application';
import { FieldStore, settle } from '@meal-today/meals-sync';

import { FamilyLinkNotFoundException } from '../exceptions/family-link-not-found.exception';
import type { FamilyRepository } from '../ports/family-repository';
import type { FieldRepository } from '../ports/field-repository';
import { type FieldKey, keyOf, latestOf, serverStamps } from '../services/stored-fields';

export interface JoinFamilyInput {
  userId: string;
  /** Of the link a member shared. */
  token: string;
}

/**
 * Someone alone in their family joins another one, with the link a member shared. Their fields go into it, as if
 * another device pushed them: the latest value of each field wins, and dishes with the same name
 * merge. Their old family is no more.
 */
export class JoinFamilyUseCase extends UseCase<JoinFamilyInput> {
  constructor(
    private readonly families: FamilyRepository,
    private readonly fields: FieldRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {
    super();
  }

  execute({ userId, token }: JoinFamilyInput): Promise<void> {
    return this.uow.run(async () => {
      const link = await this.families.findLink(token);
      const now = this.clock.now();

      if (!link || link.expiresAt <= now) {
        throw new FamilyLinkNotFoundException();
      }

      const from = await this.families.familyOf(userId);
      const to = link.familyId;
      // Always in the same order, so that two families joining each other cannot wait for ever.
      for (const id of [from, to].sort()) {
        await this.families.lock(id);
        await this.fields.lock(id);
      }
      (await this.families.lock(to)).mayBeJoinedBy(userId);
      (await this.families.lock(from)).mayJoinAnother(userId);

      const store = FieldStore.of(await this.fields.findAll(to));
      const touched = new Map<string, FieldKey>();

      for (const change of await this.fields.findAll(from)) {
        if (store.apply(change)) {
          touched.set(keyOf(change), change);
        }
      }
      for (const change of settle(store, serverStamps(store, now.getTime()))) {
        touched.set(keyOf(change), change);
      }
      await this.fields.save(to, latestOf(store, touched.values()));

      await this.families.move(userId, to);
    });
  }
}
