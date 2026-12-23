import {
  AccountTable,
  FamilyTable,
  MealSyncTable,
  ProfileTable,
  RecoveryCodeTable,
  UserTable,
} from './db-tables/index';

export interface Database
  extends AccountTable,
    FamilyTable,
    MealSyncTable,
    ProfileTable,
    RecoveryCodeTable,
    UserTable {}
