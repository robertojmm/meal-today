import { AccountTable, RecoveryCodeTable, UserTable } from './db-tables/index';

export interface Database extends AccountTable, RecoveryCodeTable, UserTable {}
