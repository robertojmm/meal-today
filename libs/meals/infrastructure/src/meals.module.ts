import { Module } from '@nestjs/common';

import type { Database } from '@meal-today/database';
import { Clock, UnitOfWork } from '@meal-today/domain-driven-design-application';
import { KyselyUnitOfWork, KyselyUnitOfWorkModule } from '@meal-today/kysely-unit-of-work';
import {
  FamilyRepository,
  FieldRepository,
  GetFamilyLinkQuery,
  GetFamilyQuery,
  JoinFamilyUseCase,
  LeaveFamilyUseCase,
  PullChangesQuery,
  PushChangesUseCase,
  ShareFamilyLinkUseCase,
} from '@meal-today/meals-application';
import { SystemClockModule } from '@meal-today/system-clock';

import { FamilyController } from './http/family.controller';
import { MealsSyncController } from './http/meals-sync.controller';
import { KyselyFamilyRepository } from './persistence/kysely-family.repository';
import { KyselyFieldRepository } from './persistence/kysely-field.repository';

@Module({
  imports: [KyselyUnitOfWorkModule, SystemClockModule],
  controllers: [MealsSyncController, FamilyController],
  providers: [
    {
      provide: FieldRepository,
      useFactory: (uow: KyselyUnitOfWork<Database>) => new KyselyFieldRepository(uow),
      inject: [KyselyUnitOfWork],
    },
    {
      provide: FamilyRepository,
      useFactory: (uow: KyselyUnitOfWork<Database>) => new KyselyFamilyRepository(uow),
      inject: [KyselyUnitOfWork],
    },
    {
      provide: PushChangesUseCase,
      useFactory: (
        fields: FieldRepository,
        families: FamilyRepository,
        uow: UnitOfWork,
        clock: Clock,
      ) => new PushChangesUseCase(fields, families, uow, clock),
      inject: [FieldRepository, FamilyRepository, UnitOfWork, Clock],
    },
    {
      provide: PullChangesQuery,
      useFactory: (fields: FieldRepository, families: FamilyRepository) =>
        new PullChangesQuery(fields, families),
      inject: [FieldRepository, FamilyRepository],
    },
    {
      provide: GetFamilyQuery,
      useFactory: (families: FamilyRepository, clock: Clock) => new GetFamilyQuery(families, clock),
      inject: [FamilyRepository, Clock],
    },
    {
      provide: GetFamilyLinkQuery,
      useFactory: (families: FamilyRepository, clock: Clock) =>
        new GetFamilyLinkQuery(families, clock),
      inject: [FamilyRepository, Clock],
    },
    {
      provide: ShareFamilyLinkUseCase,
      useFactory: (families: FamilyRepository, uow: UnitOfWork, clock: Clock) =>
        new ShareFamilyLinkUseCase(families, uow, clock),
      inject: [FamilyRepository, UnitOfWork, Clock],
    },
    {
      provide: JoinFamilyUseCase,
      useFactory: (
        families: FamilyRepository,
        fields: FieldRepository,
        uow: UnitOfWork,
        clock: Clock,
      ) => new JoinFamilyUseCase(families, fields, uow, clock),
      inject: [FamilyRepository, FieldRepository, UnitOfWork, Clock],
    },
    {
      provide: LeaveFamilyUseCase,
      useFactory: (families: FamilyRepository, fields: FieldRepository, uow: UnitOfWork) =>
        new LeaveFamilyUseCase(families, fields, uow),
      inject: [FamilyRepository, FieldRepository, UnitOfWork],
    },
  ],
})
export class MealsModule {}
