export interface AppConfig {
  environment: 'dev' | 'staging' | 'prod';
  version: string;
  backendUrl: string;
  secret: string;
  redisUrl?: string;
  databaseUrl: string;
  isOnVercel: boolean;
}

export const APP_CONFIG = Symbol('App Config');
