import { ValueObject } from '@meal-today/domain-driven-design-domain';

import { InvalidMealDayException } from '../exceptions/invalid-meal-day.exception';

const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;

export class MealDay extends ValueObject<{ value: string }> {
  static fromString(value: string): MealDay {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const date = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));

    if (!date || date.toISOString().slice(0, 10) !== value) {
      throw new InvalidMealDayException(value);
    }

    return new MealDay({ value });
  }

  /** The calendar day of that moment where the user is: it changes at midnight. */
  static of(moment: Date, timeZone: string): MealDay {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(moment);
    const part = (type: string) => parts.find(each => each.type === type)?.value ?? '';

    return MealDay.fromString(`${part('year')}-${part('month')}-${part('day')}`);
  }

  isEqualTo(other: MealDay): boolean {
    return this.props.value === other.props.value;
  }

  isBefore(other: MealDay): boolean {
    return this.props.value < other.props.value;
  }

  daysUntil(later: MealDay): number {
    return Math.round((later.toUtc() - this.toUtc()) / ONE_DAY_IN_MS);
  }

  plusDays(days: number): MealDay {
    return MealDay.fromString(
      new Date(this.toUtc() + days * ONE_DAY_IN_MS).toISOString().slice(0, 10),
    );
  }

  toPrimitives(): string {
    return this.props.value;
  }

  private toUtc(): number {
    return Date.parse(`${this.props.value}T00:00:00Z`);
  }
}
