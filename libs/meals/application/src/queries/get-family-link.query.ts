import { type Clock, Query } from '@meal-today/domain-driven-design-application';

import { FamilyLinkNotFoundException } from '../exceptions/family-link-not-found.exception';
import type { FamilyRepository, PersonView } from '../ports/family-repository';

export interface FamilyLinkView {
  /** Who is in the family the link leads to. */
  members: PersonView[];
  /** Whoever opens it is in that family already. */
  isYours: boolean;
  /** Whoever opens it shares a family with others, and must leave it before joining. */
  mustLeaveFirst: boolean;
}

/** What someone sees when they open a link to join a family, before they decide. */
export class GetFamilyLinkQuery extends Query<{ userId: string; token: string }, FamilyLinkView> {
  constructor(
    private readonly families: FamilyRepository,
    private readonly clock: Clock,
  ) {
    super();
  }

  async execute({ userId, token }: { userId: string; token: string }): Promise<FamilyLinkView> {
    const link = await this.families.findLink(token);

    if (!link || link.expiresAt <= this.clock.now()) {
      throw new FamilyLinkNotFoundException();
    }

    const members = await this.families.membersOf(link.familyId);
    const isYours = members.some(member => member.userId === userId);
    const own = await this.families.membersOf(await this.families.familyOf(userId));

    return { members, isYours, mustLeaveFirst: !isYours && own.length > 1 };
  }
}
