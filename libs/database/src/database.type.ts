import { AccountTable, MealSyncTable, RecoveryCodeTable, UserTable } from './db-tables/index';

export interface Database extends AccountTable, MealSyncTable, RecoveryCodeTable, UserTable {}
