import { type UnitOfWork, UseCase } from '@meal-today/domain-driven-design-application';
import { Uuid } from '@meal-today/domain-driven-design-domain';
import { toFamily, toPerson } from '@meal-today/meals-sync';

import type { FamilyRepository } from '../ports/family-repository';
import type { FieldRepository } from '../ports/field-repository';

export interface LeaveFamilyInput {
  userId: string;
  /** Whether to take a copy of the recipes and of what was eaten, or start from nothing. */
  keepCopy: boolean;
}

/**
 * A member leaves the family, which goes on with the others, and starts a family of one. A copy is a
 * copy: from then on each side changes its own. Their bans go with them.
 */
export class LeaveFamilyUseCase extends UseCase<LeaveFamilyInput> {
  constructor(
    private readonly families: FamilyRepository,
    private readonly fields: FieldRepository,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  execute({ userId, keepCopy }: LeaveFamilyInput): Promise<void> {
    return this.uow.run(async () => {
      const from = await this.families.familyOf(userId);
      (await this.families.lock(from)).mayLeave(userId);

      const to = Uuid.generate().toPrimitives();
      await this.families.create(to);
      await this.fields.lock(to);

      if (keepCopy) {
        const copy = (await this.fields.findAll(from)).flatMap(change => {
          const mine = !change.record.startsWith('shopping/') && toPerson(change, userId);

          return mine ? [toFamily(mine, userId)] : [];
        });
        await this.fields.save(to, copy);
      }

      await this.families.move(userId, to);
    });
  }
}
