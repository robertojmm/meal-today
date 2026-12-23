import { type Clock, Query } from '@meal-today/domain-driven-design-application';

import type { FamilyRepository, FamilyView } from '../ports/family-repository';

/** Who is in the person's family, and the link to join it while it lasts. */
export class GetFamilyQuery extends Query<{ userId: string }, FamilyView> {
  constructor(
    private readonly families: FamilyRepository,
    private readonly clock: Clock,
  ) {
    super();
  }

  async execute({ userId }: { userId: string }): Promise<FamilyView> {
    const familyId = await this.families.familyOf(userId);
    const [members, link] = await Promise.all([
      this.families.membersOf(familyId),
      this.families.linkOf(familyId),
    ]);
    const lasts = link && link.expiresAt > this.clock.now();

    return {
      members,
      link: lasts ? { token: link.token, expiresAt: link.expiresAt.toISOString() } : null,
    };
  }
}
