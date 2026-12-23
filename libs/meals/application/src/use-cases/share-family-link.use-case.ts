import { type Clock, type UnitOfWork, UseCase } from '@meal-today/domain-driven-design-application';
import { Uuid } from '@meal-today/domain-driven-design-domain';

import type { FamilyRepository } from '../ports/family-repository';

/** Long enough to pass it around; short enough that an old message does not open the door. */
export const FAMILY_LINK_DAYS = 7;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

export interface SharedLink {
  token: string;
  expiresAt: string;
}

/**
 * A member gets a new link to join their family, which replaces the one before. Alone, this is how a
 * family starts.
 */
export class ShareFamilyLinkUseCase extends UseCase<{ userId: string }, SharedLink> {
  constructor(
    private readonly families: FamilyRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {
    super();
  }

  execute({ userId }: { userId: string }): Promise<SharedLink> {
    return this.uow.run(async () => {
      const family = await this.families.lock(await this.families.familyOf(userId));
      family.mayInvite(userId);

      // A random UUID: 122 bits that nobody can guess.
      const token = Uuid.generate().toPrimitives();
      const expiresAt = new Date(this.clock.now().getTime() + FAMILY_LINK_DAYS * DAY_IN_MS);
      await this.families.saveLink({ familyId: family.id, token, createdBy: userId, expiresAt });

      return { token, expiresAt: expiresAt.toISOString() };
    });
  }
}
