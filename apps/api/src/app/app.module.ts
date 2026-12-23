import { DynamicModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { LoggerModule } from 'nestjs-pino';

import { AccountModule } from '@meal-today/account-infrastructure';
import { AuthModule } from '@meal-today/auth';
import { DatabaseModule } from '@meal-today/database';
import { MealsModule } from '@meal-today/meals-infrastructure';
import { TemporaryStoreModule } from '@meal-today/temporary-store';

import { APP_CONFIG, AppConfig } from '../app.config.js';
import { ExceptionFilter } from '../exception.filter.js';
import { HealthCheckController } from '../health-check.controller.js';
import { redactHeaders, redactRequest } from './log-redaction.js';

export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot({
          pinoHttp: {
            level: config.environment === 'prod' ? 'info' : 'debug',
            transport:
              config.environment === 'prod'
                ? undefined
                : { target: 'pino-pretty', options: { singleLine: true, colorize: true } },
            serializers: {
              req: redactRequest,
              res: res => ({ ...res, headers: redactHeaders(res.headers ?? {}) }),
            },
          },
        }),
        TerminusModule,
        AuthModule.forRoot(
          {
            secret: config.secret,
            url: config.backendUrl,
          },
          { global: true },
        ),
        DatabaseModule.forRoot({ url: config.databaseUrl }, { global: true }),
        TemporaryStoreModule.forRoot({ redisUrl: config.redisUrl }, { global: true }),
        AccountModule,
        MealsModule,
      ],
      controllers: [HealthCheckController],
      providers: [
        {
          provide: APP_CONFIG,
          useValue: config,
        },
        {
          provide: APP_FILTER,
          useClass: ExceptionFilter,
        },
      ],
    };
  }
}
