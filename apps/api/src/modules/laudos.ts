import { Controller, Get, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class ReportsController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Get('reports/verify/:code') @HttpCode(200) reportVerify(@Req() r: Request) { return this.core.call('report.verify', bearer(r), inputOf(r)); }
}

@Module({ controllers: [ReportsController] })
export class ReportsModule {}
