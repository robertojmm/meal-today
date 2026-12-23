import { Clock } from '@meal-today/domain-driven-design-application';

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
