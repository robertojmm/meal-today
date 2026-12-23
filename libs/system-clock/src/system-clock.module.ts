import { Module } from '@nestjs/common';

import { Clock } from '@meal-today/domain-driven-design-application';

import { SystemClock } from './system-clock';

@Module({
  providers: [{ provide: Clock, useClass: SystemClock }],
  exports: [Clock],
})
export class SystemClockModule {}
