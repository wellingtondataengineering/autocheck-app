import { Controller, Get, Post, Put, HttpCode, Inject, Module, Req } from '@nestjs/common';
import type { Core } from '@autocheck/core';
import type { Request } from 'express';
import { CORE, bearer, inputOf } from '../http';

@Controller('v1')
export class OrdersController {
  constructor(@Inject(CORE) private readonly core: Core) {}
  @Post('orders') @HttpCode(200) ordersCreate(@Req() r: Request) { return this.core.call('orders.create', bearer(r), inputOf(r)); }
  @Get('orders') @HttpCode(200) ordersList(@Req() r: Request) { return this.core.call('orders.list', bearer(r), inputOf(r)); }
  @Get('orders/:orderId') @HttpCode(200) ordersGet(@Req() r: Request) { return this.core.call('orders.get', bearer(r), inputOf(r)); }
  @Put('orders/:orderId') @HttpCode(200) ordersChange(@Req() r: Request) { return this.core.call('orders.change', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/cancel') @HttpCode(200) ordersCancel(@Req() r: Request) { return this.core.call('orders.cancel', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/payment') @HttpCode(200) ordersPay(@Req() r: Request) { return this.core.call('orders.pay', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/payment/simulate') @HttpCode(200) ordersSimulatePayment(@Req() r: Request) { return this.core.call('orders.simulatePayment', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/accept-report') @HttpCode(200) ordersAcceptReport(@Req() r: Request) { return this.core.call('orders.acceptReport', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/dispute') @HttpCode(200) ordersDispute(@Req() r: Request) { return this.core.call('orders.dispute', bearer(r), inputOf(r)); }
  @Post('orders/:orderId/feedback') @HttpCode(200) ordersFeedback(@Req() r: Request) { return this.core.call('orders.feedback', bearer(r), inputOf(r)); }
  @Get('invites/:token') @HttpCode(200) sellerView(@Req() r: Request) { return this.core.call('seller.view', bearer(r), inputOf(r)); }
  @Post('invites/:token') @HttpCode(200) sellerRespond(@Req() r: Request) { return this.core.call('seller.respond', bearer(r), inputOf(r)); }
}

@Module({ controllers: [OrdersController] })
export class OrdersModule {}
