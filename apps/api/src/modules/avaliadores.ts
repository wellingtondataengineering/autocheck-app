import { Controller, Get, Post, Put, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class AppraisersController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Post('appraiser') @HttpCode(200) appraiserRegister(@Req() r: Request) { return this.core.call('appraiser.register', bearer(r), inputOf(r)); }
  @Get('appraiser') @HttpCode(200) appraiserMe(@Req() r: Request) { return this.core.call('appraiser.me', bearer(r), inputOf(r)); }
  @Put('appraiser/pix') @HttpCode(200) appraiserSetPix(@Req() r: Request) { return this.core.call('appraiser.setPix', bearer(r), inputOf(r)); }
}

@Module({ controllers: [AppraisersController] })
export class AppraisersModule {}
