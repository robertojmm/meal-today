import type { Family } from '@meal-today/meals-domain';

/** The link any member shares for others to join the family. */
export interface FamilyLink {
  familyId: string;
  token: string;
  createdBy: string;
  expiresAt: Date;
}

/** A person as others see them: their name and their face, if they chose one. */
export interface PersonView {
  userId: string;
  name: string;
  avatar: { style: string; seed: string } | null;
}

export interface FamilyView {
  members: PersonView[];
  /** The link to join, while it lasts. */
  link: { token: string; expiresAt: string } | null;
}

/** Who is in each family, and the links to join one. */
export abstract class FamilyRepository {
  /** The family of the person, creating a family of one on their first visit. */
  abstract familyOf(userId: string): Promise<string>;

  /** The family with its members, locked until the end of the unit of work. */
  abstract lock(familyId: string): Promise<Family>;

  /** A new family, with no one in it yet. */
  abstract create(familyId: string): Promise<void>;

  /**
   * Moves the person to another family. Their bans stay behind, to be forgotten, and a family left
   * with no one goes away with its fields.
   */
  abstract move(userId: string, familyId: string): Promise<void>;

  /** Keeps the link of the family, replacing the one it had. */
  abstract saveLink(link: FamilyLink): Promise<void>;

  abstract findLink(token: string): Promise<FamilyLink | undefined>;

  abstract linkOf(familyId: string): Promise<FamilyLink | undefined>;

  abstract membersOf(familyId: string): Promise<PersonView[]>;
}
