import { ColumnType } from 'kysely';

export interface FamilyTable {
  family: FamilyTuple;
  familyMember: FamilyMemberTuple;
  familyLink: FamilyLinkTuple;
}

export interface FamilyTuple {
  id: string;
  createdAt: ColumnType<Date, Date | undefined, never>;
}

export interface FamilyMemberTuple {
  userId: string;
  familyId: string;
  joinedAt: ColumnType<Date, Date | undefined, Date>;
}

export interface FamilyLinkTuple {
  familyId: string;
  token: string;
  createdBy: string;
  expiresAt: Date;
}
