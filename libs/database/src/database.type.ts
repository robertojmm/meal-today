import {
  AccountTable,
  MealSyncTable,
  ProfileTable,
  RecoveryCodeTable,
  UserTable,
} from './db-tables/index';

export interface Database
  extends AccountTable,
    MealSyncTable,
    ProfileTable,
    RecoveryCodeTable,
    UserTable {}
