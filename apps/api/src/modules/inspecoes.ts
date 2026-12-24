import { Controller, Delete, Get, Post, Put, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class InspectionsController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Get('jobs/open') @HttpCode(200) jobsOpen(@Req() r: Request) { return this.core.call('jobs.open', bearer(r), inputOf(r)); }
  @Get('jobs') @HttpCode(200) jobsMine(@Req() r: Request) { return this.core.call('jobs.mine', bearer(r), inputOf(r)); }
  @Post('jobs/:orderId/accept') @HttpCode(200) jobsAccept(@Req() r: Request) { return this.core.call('jobs.accept', bearer(r), inputOf(r)); }
  @Post('jobs/:orderId/release') @HttpCode(200) jobsRelease(@Req() r: Request) { return this.core.call('jobs.release', bearer(r), inputOf(r)); }
  @Post('jobs/:orderId/no-access') @HttpCode(200) jobsNoAccess(@Req() r: Request) { return this.core.call('jobs.noAccess', bearer(r), inputOf(r)); }
  @Post('jobs/:orderId/start') @HttpCode(200) jobsStart(@Req() r: Request) { return this.core.call('jobs.start', bearer(r), inputOf(r)); }
  @Put('jobs/:orderId/items/:groupKey') @HttpCode(200) jobsSaveItem(@Req() r: Request) { return this.core.call('jobs.saveItem', bearer(r), inputOf(r)); }
  @Post('jobs/:orderId/report') @HttpCode(200) jobsSubmit(@Req() r: Request) { return this.core.call('jobs.submit', bearer(r), inputOf(r)); }
  @Put('files/:id') @HttpCode(200) filesUpload(@Req() r: Request) { return this.core.call('files.upload', bearer(r), inputOf(r)); }
  @Delete('jobs/:orderId/files/:fileId') @HttpCode(200) filesRemove(@Req() r: Request) { return this.core.call('files.remove', bearer(r), inputOf(r)); }
  @Get('files/:fileId') @HttpCode(200) filesGet(@Req() r: Request) { return this.core.call('files.get', bearer(r), inputOf(r)); }
}

@Module({ controllers: [InspectionsController] })
export class InspectionsModule {}
