import type { DomainEvent } from '@meal-today/domain-driven-design-domain';

export abstract class DomainEventPublisher {
  abstract publish(events: readonly DomainEvent[]): Promise<void>;
}
