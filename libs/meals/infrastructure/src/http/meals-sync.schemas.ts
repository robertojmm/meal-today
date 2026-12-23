import { MAX_CHANGES_AT_ONCE } from '@meal-today/meals-application';
import { type GetSchema, Schema } from '@meal-today/schema';

const ChangeSchema = (Type: Parameters<Parameters<typeof Schema.create>[0]>[0]) =>
  Type.Object(
    {
      record: Type.String({ minLength: 1, maxLength: 200, examples: ['day/2026-12-23'] }),
      field: Type.String({ minLength: 1, maxLength: 200, examples: ['craving'] }),
      value: Type.Unknown({ description: 'Any JSON; null when the field is not there' }),
      hlc: Type.String({
        minLength: 1,
        maxLength: 100,
        examples: ['001798000000000:00000:aaaaaaaa-1111-4111-8111-111111111111'],
      }),
    },
    { additionalProperties: false },
  );

export const PushChangesRequestSchema = Schema.create(Type =>
  Type.Object(
    { changes: Type.Array(ChangeSchema(Type), { maxItems: MAX_CHANGES_AT_ONCE }) },
    { additionalProperties: false },
  ),
);

export type PushChangesRequest = GetSchema<typeof PushChangesRequestSchema>;

export const PushChangesResponseSchema = Schema.create(Type =>
  Type.Object({
    results: Type.Array(
      Type.Object({
        status: Type.Union([
          Type.Literal('accepted'),
          Type.Literal('superseded'),
          Type.Literal('rejected'),
        ]),
        reason: Type.Optional(Type.Union([Type.Literal('invalid'), Type.Literal('clock-ahead')])),
      }),
      { description: 'One for each change, in the same order' },
    ),
    serverTime: Type.Number({ description: 'Milliseconds since 1970, by the server' }),
  }),
);

export const PullChangesRequestSchema = Schema.create(Type =>
  Type.Object(
    {
      since: Type.Optional(
        Type.String({
          pattern: '^\\d{1,15}$',
          description: 'The cursor of the last pull',
          examples: ['0'],
        }),
      ),
    },
    { additionalProperties: false },
  ),
);

export type PullChangesRequest = GetSchema<typeof PullChangesRequestSchema>;

export const PullChangesResponseSchema = Schema.create(Type =>
  Type.Object({
    changes: Type.Array(ChangeSchema(Type)),
    cursor: Type.Integer(),
    hasMore: Type.Boolean(),
    familyId: Type.String({ description: 'When it changes, a device pulls everything again' }),
    recipeBookId: Type.String(),
    shoppingListId: Type.String(),
  }),
);
