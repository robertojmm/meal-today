import { Module } from '@nestjs/common';

import {
  ChangeAvatarUseCase,
  CreateRecoveryCodeUseCase,
  Credentials,
  GetProfileQuery,
  GetRecoveryCodeStatusQuery,
  ProfileRepository,
  RecoverAccountUseCase,
  RecoveryCodeRepository,
  RecoveryCodeSecrets,
} from '@meal-today/account-application';
import { AUTH, type Auth } from '@meal-today/auth';
import type { Database } from '@meal-today/database';
import { KyselyUnitOfWork, KyselyUnitOfWorkModule } from '@meal-today/kysely-unit-of-work';

import { BetterAuthCredentials } from './adapters/better-auth-credentials';
import { CryptoRecoveryCodeSecrets } from './adapters/crypto-recovery-code-secrets';
import { AccountController } from './http/account.controller';
import { ProfileController } from './http/profile.controller';
import { RecoveryController } from './http/recovery.controller';
import { KyselyProfileRepository } from './persistence/kysely-profile.repository';
import { KyselyRecoveryCodeRepository } from './persistence/kysely-recovery-code.repository';

@Module({
  imports: [KyselyUnitOfWorkModule],
  controllers: [AccountController, ProfileController, RecoveryController],
  providers: [
    {
      provide: RecoveryCodeRepository,
      useFactory: (uow: KyselyUnitOfWork<Database>) => new KyselyRecoveryCodeRepository(uow),
      inject: [KyselyUnitOfWork],
    },
    {
      provide: ProfileRepository,
      useFactory: (uow: KyselyUnitOfWork<Database>) => new KyselyProfileRepository(uow),
      inject: [KyselyUnitOfWork],
    },
    {
      provide: GetProfileQuery,
      useFactory: (profiles: ProfileRepository) => new GetProfileQuery(profiles),
      inject: [ProfileRepository],
    },
    {
      provide: ChangeAvatarUseCase,
      useFactory: (profiles: ProfileRepository) => new ChangeAvatarUseCase(profiles),
      inject: [ProfileRepository],
    },
    { provide: RecoveryCodeSecrets, useValue: new CryptoRecoveryCodeSecrets() },
    {
      provide: Credentials,
      useFactory: (auth: Auth, uow: KyselyUnitOfWork<Database>) =>
        new BetterAuthCredentials(auth, uow),
      inject: [AUTH, KyselyUnitOfWork],
    },
    {
      provide: GetRecoveryCodeStatusQuery,
      useFactory: (codes: RecoveryCodeRepository) => new GetRecoveryCodeStatusQuery(codes),
      inject: [RecoveryCodeRepository],
    },
    {
      provide: CreateRecoveryCodeUseCase,
      useFactory: (codes: RecoveryCodeRepository, secrets: RecoveryCodeSecrets) =>
        new CreateRecoveryCodeUseCase(codes, secrets),
      inject: [RecoveryCodeRepository, RecoveryCodeSecrets],
    },
    {
      provide: RecoverAccountUseCase,
      useFactory: (
        credentials: Credentials,
        codes: RecoveryCodeRepository,
        secrets: RecoveryCodeSecrets,
      ) => new RecoverAccountUseCase(credentials, codes, secrets),
      inject: [Credentials, RecoveryCodeRepository, RecoveryCodeSecrets],
    },
  ],
})
export class AccountModule {}
