import { NotFoundException } from '@meal-today/domain-driven-design-application';

/** No family has this link: it never existed, was replaced by a new one, or expired. */
export class FamilyLinkNotFoundException extends NotFoundException {
  constructor() {
    super('Family link', 'unknown or expired');
  }
}
