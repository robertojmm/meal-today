import { Query } from '@meal-today/domain-driven-design-application';
import { UserId } from '@meal-today/shared-kernel';

import type { RecoveryCodeRepository } from '../ports/recovery-code.repository';

export interface GetRecoveryCodeStatusInput {
  userId: string;
}

export interface RecoveryCodeStatusView {
  hasCode: boolean;
  createdAt?: string;
}

export class GetRecoveryCodeStatusQuery extends Query<
  GetRecoveryCodeStatusInput,
  RecoveryCodeStatusView
> {
  constructor(private readonly codes: RecoveryCodeRepository) {
    super();
  }

  async execute(input: GetRecoveryCodeStatusInput): Promise<RecoveryCodeStatusView> {
    const createdAt = await this.codes.findCreatedAt(UserId.fromString(input.userId));

    return createdAt ? { hasCode: true, createdAt: createdAt.toISOString() } : { hasCode: false };
  }
}
