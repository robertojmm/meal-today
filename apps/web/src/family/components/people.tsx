import { useTranslation } from 'react-i18next';

import { Avatar as AvatarFace, type AvatarPrimitives } from '@meal-today/account-domain';
import type { PersonView } from '@meal-today/meals-application';

import { Avatar } from '../../profile/components/avatar';

/** The face a person chose, or the one they have by default. */
export function faceOf(person: PersonView): AvatarPrimitives {
  return (
    (person.avatar as AvatarPrimitives | null) ?? AvatarFace.byDefault(person.userId).toPrimitives()
  );
}

/** The people of a family, each with their face and name. */
export function People({ people, me }: { people: PersonView[]; me?: string }) {
  const { t } = useTranslation();

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-3">
      {people.map(person => (
        <li key={person.userId} className="flex items-center gap-2">
          <Avatar avatar={faceOf(person)} name={person.name} className="size-10 text-base" />
          <span className="font-semibold">
            {person.name}
            {person.userId === me && (
              <span className="ml-1.5 font-normal text-faint text-sm">({t('family.you')})</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** «Ana», «Ana y Luis», «Ana, Luis y Eva», as the language says it. */
export function namesOf(people: PersonView[], language: string): string {
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(
    people.map(({ name }) => name),
  );
}
