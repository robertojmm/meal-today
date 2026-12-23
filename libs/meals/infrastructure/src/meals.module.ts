import { Module } from '@nestjs/common';

import type { Database } from '@meal-today/database';
import { Clock, UnitOfWork } from '@meal-today/domain-driven-design-application';
import { KyselyUnitOfWork, KyselyUnitOfWorkModule } from '@meal-today/kysely-unit-of-work';
import {
  FieldRepository,
  PullChangesQuery,
  PushChangesUseCase,
} from '@meal-today/meals-application';
import { SystemClockModule } from '@meal-today/system-clock';

import { MealsSyncController } from './http/meals-sync.controller';
import { KyselyFieldRepository } from './persistence/kysely-field.repository';

@Module({
  imports: [KyselyUnitOfWorkModule, SystemClockModule],
  controllers: [MealsSyncController],
  providers: [
    {
      provide: FieldRepository,
      useFactory: (uow: KyselyUnitOfWork<Database>) => new KyselyFieldRepository(uow),
      inject: [KyselyUnitOfWork],
    },
    {
      provide: PushChangesUseCase,
      useFactory: (fields: FieldRepository, uow: UnitOfWork, clock: Clock) =>
        new PushChangesUseCase(fields, uow, clock),
      inject: [FieldRepository, UnitOfWork, Clock],
    },
    {
      provide: PullChangesQuery,
      useFactory: (fields: FieldRepository) => new PullChangesQuery(fields),
      inject: [FieldRepository],
    },
  ],
})
export class MealsModule {}
