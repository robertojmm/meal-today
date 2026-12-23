import {
  AVATAR_STYLES,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from '@meal-today/account-domain';
import { type GetSchema, Schema } from '@meal-today/schema';

export const RecoveryCodeResponseSchema = Schema.create(Type =>
  Type.Object(
    {
      code: Type.String({
        examples: ['K7QM-2XRP-9VDA-H4TN'],
        description: 'Shown this once: only its hash is kept',
      }),
    },
    { additionalProperties: false },
  ),
);

export const RecoveryCodeStatusResponseSchema = Schema.create(Type =>
  Type.Object(
    {
      hasCode: Type.Boolean(),
      createdAt: Type.Optional(
        Type.String({ description: 'When the code was made, as an ISO date' }),
      ),
    },
    { additionalProperties: false },
  ),
);

export const RecoverAccountRequestSchema = Schema.create(Type =>
  Type.Object(
    {
      username: Type.String({ minLength: 1, maxLength: 64 }),
      code: Type.String({ minLength: 1, maxLength: 64, examples: ['K7QM-2XRP-9VDA-H4TN'] }),
      newPassword: Type.String({ minLength: MIN_PASSWORD_LENGTH, maxLength: MAX_PASSWORD_LENGTH }),
    },
    { additionalProperties: false },
  ),
);

export type RecoverAccountRequest = GetSchema<typeof RecoverAccountRequestSchema>;

const AvatarSchema = Schema.create(Type =>
  Type.Object(
    {
      style: Type.Union(AVATAR_STYLES.map(style => Type.Literal(style))),
      seed: Type.String({ pattern: '^[A-Za-z0-9_-]{1,64}$', examples: ['k3x9a7q2mz'] }),
    },
    { additionalProperties: false },
  ),
);

export const ChangeAvatarRequestSchema = AvatarSchema;

export type ChangeAvatarRequest = GetSchema<typeof ChangeAvatarRequestSchema>;

export const ProfileResponseSchema = Schema.create(Type =>
  Type.Object({ avatar: AvatarSchema.getSchema() }, { additionalProperties: false }),
);
