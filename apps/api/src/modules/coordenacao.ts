import { Controller, Get, Post, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class CoordinationController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Get('coordination') @HttpCode(200) coordSummary(@Req() r: Request) { return this.core.call('coord.summary', bearer(r), inputOf(r)); }
  @Get('coordination/orders/:orderId') @HttpCode(200) coordCase(@Req() r: Request) { return this.core.call('coord.case', bearer(r), inputOf(r)); }
  @Post('coordination/appraisers/:userId') @HttpCode(200) coordDecideAppraiser(@Req() r: Request) { return this.core.call('coord.decideAppraiser', bearer(r), inputOf(r)); }
  @Post('coordination/orders/:orderId/review') @HttpCode(200) coordReview(@Req() r: Request) { return this.core.call('coord.review', bearer(r), inputOf(r)); }
  @Post('coordination/orders/:orderId/dispute') @HttpCode(200) coordResolve(@Req() r: Request) { return this.core.call('coord.resolve', bearer(r), inputOf(r)); }
  @Post('coordination/orders/:orderId/refund') @HttpCode(200) coordRefund(@Req() r: Request) { return this.core.call('coord.refund', bearer(r), inputOf(r)); }
}

@Module({ controllers: [CoordinationController] })
export class CoordinationModule {}
