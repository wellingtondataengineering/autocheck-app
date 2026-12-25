import { Controller, Delete, Get, Post, Put, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class IdentityController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Post('auth/code') @HttpCode(200) authRequestCode(@Req() r: Request) { return this.core.call('auth.requestCode', bearer(r), inputOf(r)); }
  @Post('auth/verify') @HttpCode(200) authVerifyCode(@Req() r: Request) { return this.core.call('auth.verifyCode', bearer(r), inputOf(r)); }
  @Post('auth/refresh') @HttpCode(200) authRefresh(@Req() r: Request) { return this.core.call('auth.refresh', bearer(r), inputOf(r)); }
  @Put('auth/lock') @HttpCode(200) authSetLock(@Req() r: Request) { return this.core.call('auth.setLock', bearer(r), inputOf(r)); }
  @Post('auth/logout') @HttpCode(200) authLogout(@Req() r: Request) { return this.core.call('auth.logout', bearer(r), inputOf(r)); }
  @Get('me') @HttpCode(200) meGet(@Req() r: Request) { return this.core.call('me.get', bearer(r), inputOf(r)); }
  @Put('me') @HttpCode(200) meRename(@Req() r: Request) { return this.core.call('me.rename', bearer(r), inputOf(r)); }
  @Put('me/photo') @HttpCode(200) meSetPhoto(@Req() r: Request) { return this.core.call('me.setPhoto', bearer(r), inputOf(r)); }
  @Delete('me') @HttpCode(200) meDelete(@Req() r: Request) { return this.core.call('me.delete', bearer(r), inputOf(r)); }
  @Get('me/notifications') @HttpCode(200) notificationsList(@Req() r: Request) { return this.core.call('notifications.list', bearer(r), inputOf(r)); }
  @Post('me/notifications/read') @HttpCode(200) notificationsRead(@Req() r: Request) { return this.core.call('notifications.read', bearer(r), inputOf(r)); }
  @Post('waitlist') @HttpCode(200) waitlistJoin(@Req() r: Request) { return this.core.call('waitlist.join', bearer(r), inputOf(r)); }
  @Get('info') appInfo(@Req() r: Request) { return this.core.call('app.info', bearer(r), inputOf(r)); }
}

@Module({ controllers: [IdentityController] })
export class IdentityModule {}
