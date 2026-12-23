import type { Database } from '@meal-today/database';
import { Uuid } from '@meal-today/domain-driven-design-domain';
import type { KyselyUnitOfWork } from '@meal-today/kysely-unit-of-work';
import { type FamilyLink, FamilyRepository, type PersonView } from '@meal-today/meals-application';
import { Family } from '@meal-today/meals-domain';

interface PersonRow {
  id: string;
  name: string;
  avatarStyle: string | null;
  avatarSeed: string | null;
}

export class KyselyFamilyRepository extends FamilyRepository {
  constructor(private readonly uow: KyselyUnitOfWork<Database>) {
    super();
  }

  async familyOf(userId: string): Promise<string> {
    const found = await this.findFamilyOf(userId);

    if (found) {
      return found;
    }

    const id = Uuid.generate().toPrimitives();
    await this.create(id);
    await this.uow.db
      .insertInto('familyMember')
      .values({ userId, familyId: id })
      .onConflict(conflict => conflict.column('userId').doNothing())
      .execute();
    const familyId = (await this.findFamilyOf(userId)) as string;

    // Someone else made it first, at the same time: ours stays empty.
    if (familyId !== id) {
      await this.uow.db.deleteFrom('family').where('id', '=', id).execute();
    }

    return familyId;
  }

  async lock(familyId: string): Promise<Family> {
    await this.uow.db
      .selectFrom('family')
      .select('id')
      .where('id', '=', familyId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const members = await this.uow.db
      .selectFrom('familyMember')
      .select('userId')
      .where('familyId', '=', familyId)
      .execute();

    return Family.fromPrimitives({ id: familyId, members: members.map(({ userId }) => userId) });
  }

  async create(familyId: string): Promise<void> {
    await this.uow.db.insertInto('family').values({ id: familyId }).execute();
  }

  async move(userId: string, familyId: string): Promise<void> {
    // Deleting the membership lets the database forget the bans, and the family if it is empty.
    await this.uow.db.deleteFrom('familyMember').where('userId', '=', userId).execute();
    await this.uow.db.insertInto('familyMember').values({ userId, familyId }).execute();
  }

  async saveLink(link: FamilyLink): Promise<void> {
    await this.uow.db
      .insertInto('familyLink')
      .values(link)
      .onConflict(conflict =>
        conflict.column('familyId').doUpdateSet(eb => ({
          token: eb.ref('excluded.token'),
          createdBy: eb.ref('excluded.createdBy'),
          expiresAt: eb.ref('excluded.expiresAt'),
        })),
      )
      .execute();
  }

  findLink(token: string): Promise<FamilyLink | undefined> {
    return this.uow.db
      .selectFrom('familyLink')
      .select(['familyId', 'token', 'createdBy', 'expiresAt'])
      .where('token', '=', token)
      .executeTakeFirst();
  }

  linkOf(familyId: string): Promise<FamilyLink | undefined> {
    return this.uow.db
      .selectFrom('familyLink')
      .select(['familyId', 'token', 'createdBy', 'expiresAt'])
      .where('familyId', '=', familyId)
      .executeTakeFirst();
  }

  /** The members, in the order they joined. */
  async membersOf(familyId: string): Promise<PersonView[]> {
    const rows = await this.uow.db
      .selectFrom('user')
      .innerJoin('familyMember', 'familyMember.userId', 'user.id')
      .leftJoin('profile', 'profile.userId', 'user.id')
      .select(eb => [
        'user.id',
        eb.fn
          .coalesce('user.displayUsername', 'user.username', 'user.name')
          .$castTo<string>()
          .as('name'),
        'profile.avatarStyle',
        'profile.avatarSeed',
      ])
      .where('familyMember.familyId', '=', familyId)
      .orderBy('familyMember.joinedAt')
      .orderBy('user.id')
      .execute();

    return rows.map(toPerson);
  }

  private async findFamilyOf(userId: string): Promise<string | undefined> {
    const row = await this.uow.db
      .selectFrom('familyMember')
      .select('familyId')
      .where('userId', '=', userId)
      .executeTakeFirst();

    return row?.familyId;
  }
}

function toPerson(row: PersonRow): PersonView {
  return {
    userId: row.id,
    name: row.name,
    avatar:
      row.avatarStyle && row.avatarSeed ? { style: row.avatarStyle, seed: row.avatarSeed } : null,
  };
}
