import { Module } from '@nestjs/common';

import { DomainEventPublisher } from '@meal-today/domain-driven-design-application';

import { InProcessDomainEventPublisher } from './in-process-domain-event-publisher';

@Module({
  providers: [
    InProcessDomainEventPublisher,
    { provide: DomainEventPublisher, useExisting: InProcessDomainEventPublisher },
  ],
  exports: [InProcessDomainEventPublisher, DomainEventPublisher],
})
export class InProcessDomainEventPublisherModule {}
