import { type GetSchema, Schema } from '@meal-today/schema';

export const LeaveRequestSchema = Schema.create(Type =>
  Type.Object(
    {
      keepCopy: Type.Boolean({
        description: 'Whether to take a copy of the recipes and of what was eaten',
      }),
    },
    { additionalProperties: false },
  ),
);

export type LeaveRequest = GetSchema<typeof LeaveRequestSchema>;

export const LinkParamsSchema = Schema.create(Type =>
  Type.Object(
    { token: Type.String({ pattern: '^[0-9a-fA-F-]{36}$', description: 'Of the shared link' }) },
    { additionalProperties: false },
  ),
);

export type LinkParams = GetSchema<typeof LinkParamsSchema>;

const Person = (Type: Parameters<Parameters<typeof Schema.create>[0]>[0]) =>
  Type.Object({
    userId: Type.String(),
    name: Type.String(),
    avatar: Type.Union([
      Type.Object({ style: Type.String(), seed: Type.String() }),
      Type.Null({ description: 'They have not chosen one: the one by default' }),
    ]),
  });

const Link = (Type: Parameters<Parameters<typeof Schema.create>[0]>[0]) =>
  Type.Object({ token: Type.String(), expiresAt: Type.String({ format: 'date-time' }) });

export const FamilyResponseSchema = Schema.create(Type =>
  Type.Object({
    members: Type.Array(Person(Type)),
    link: Type.Union([Link(Type), Type.Null({ description: 'None, or it expired' })]),
  }),
);

export const SharedLinkResponseSchema = Schema.create(Type => Link(Type));

export const FamilyLinkResponseSchema = Schema.create(Type =>
  Type.Object({
    members: Type.Array(Person(Type)),
    isYours: Type.Boolean(),
    mustLeaveFirst: Type.Boolean(),
  }),
);
