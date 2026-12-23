import { ColumnType } from 'kysely';

export interface ProfileTable {
  profile: ProfileTuple;
}

export interface ProfileTuple {
  userId: string;
  avatarStyle: string;
  avatarSeed: string;
  updatedAt: ColumnType<Date, Date | undefined, Date>;
}
