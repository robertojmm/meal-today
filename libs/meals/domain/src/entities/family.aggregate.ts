import { AloneInFamilyException } from '../exceptions/alone-in-family.exception';
import { AlreadyInFamilyException } from '../exceptions/already-in-family.exception';
import { NotAloneInFamilyException } from '../exceptions/not-alone-in-family.exception';
import { NotInFamilyException } from '../exceptions/not-in-family.exception';

export interface FamilyPrimitives {
  id: string;
  /** The ids of the accounts in it, one at least. */
  members: string[];
}

/**
 * The people who share a recipe book, its days and its shopping list. Everyone is in one; alone, a
 * family of one. Any member may share the link to join it, and only someone alone may join another.
 */
export class Family {
  private constructor(
    readonly id: string,
    private readonly members: readonly string[],
  ) {}

  static fromPrimitives({ id, members }: FamilyPrimitives): Family {
    return new Family(id, [...members]);
  }

  get isAlone(): boolean {
    return this.members.length === 1;
  }

  has(userId: string): boolean {
    return this.members.includes(userId);
  }

  /** Checks that the member may share the link to join the family. */
  mayInvite(userId: string): void {
    this.mustHave(userId);
  }

  /** Checks that someone may come into this family. */
  mayBeJoinedBy(userId: string): void {
    if (this.has(userId)) {
      throw new AlreadyInFamilyException();
    }
  }

  /** Checks that the member may leave this family to join another one. */
  mayJoinAnother(userId: string): void {
    this.mustHave(userId);
    if (!this.isAlone) {
      throw new NotAloneInFamilyException();
    }
  }

  /** Checks that the member may leave, which leaves the others together. */
  mayLeave(userId: string): void {
    this.mustHave(userId);
    if (this.isAlone) {
      throw new AloneInFamilyException();
    }
  }

  private mustHave(userId: string): void {
    if (!this.has(userId)) {
      throw new NotInFamilyException();
    }
  }
}
