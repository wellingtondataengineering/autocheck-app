import type { OpName } from './app';
/** Endereço REST de cada operação. O app usa para chamar; um teste garante que o servidor atende todas. */
export const ROUTES: Record<OpName, `${'GET' | 'POST' | 'PUT' | 'DELETE'} ${string}`> = {
  'auth.requestCode': 'POST /v1/auth/code', 'auth.verifyCode': 'POST /v1/auth/verify', 'auth.refresh': 'POST /v1/auth/refresh',
  'auth.setLock': 'PUT /v1/auth/lock', 'auth.logout': 'POST /v1/auth/logout',
  'me.get': 'GET /v1/me', 'me.rename': 'PUT /v1/me', 'me.delete': 'DELETE /v1/me',
  'me.setPhoto': 'PUT /v1/me/photo', 'notifications.list': 'GET /v1/me/notifications', 'notifications.read': 'POST /v1/me/notifications/read', 'app.info': 'GET /v1/info', 'waitlist.join': 'POST /v1/waitlist',
  'orders.create': 'POST /v1/orders', 'orders.list': 'GET /v1/orders', 'orders.get': 'GET /v1/orders/:orderId', 'orders.change': 'PUT /v1/orders/:orderId',
  'orders.cancel': 'POST /v1/orders/:orderId/cancel', 'orders.pay': 'POST /v1/orders/:orderId/payment', 'orders.simulatePayment': 'POST /v1/orders/:orderId/payment/simulate',
  'orders.acceptReport': 'POST /v1/orders/:orderId/accept-report', 'orders.dispute': 'POST /v1/orders/:orderId/dispute', 'orders.feedback': 'POST /v1/orders/:orderId/feedback',
  'seller.view': 'GET /v1/invites/:token', 'seller.respond': 'POST /v1/invites/:token',
  'appraiser.register': 'POST /v1/appraiser', 'appraiser.me': 'GET /v1/appraiser', 'appraiser.setPix': 'PUT /v1/appraiser/pix',
  'jobs.open': 'GET /v1/jobs/open', 'jobs.mine': 'GET /v1/jobs', 'jobs.accept': 'POST /v1/jobs/:orderId/accept', 'jobs.release': 'POST /v1/jobs/:orderId/release',
  'jobs.noAccess': 'POST /v1/jobs/:orderId/no-access', 'jobs.start': 'POST /v1/jobs/:orderId/start', 'jobs.saveItem': 'PUT /v1/jobs/:orderId/items/:groupKey',
  'jobs.submit': 'POST /v1/jobs/:orderId/report', 'files.upload': 'PUT /v1/files/:id', 'files.remove': 'DELETE /v1/jobs/:orderId/files/:fileId', 'files.get': 'GET /v1/files/:fileId',
  'report.verify': 'GET /v1/reports/verify/:code',
  'coord.summary': 'GET /v1/coordination', 'coord.case': 'GET /v1/coordination/orders/:orderId', 'coord.decideAppraiser': 'POST /v1/coordination/appraisers/:userId',
  'coord.review': 'POST /v1/coordination/orders/:orderId/review', 'coord.resolve': 'POST /v1/coordination/orders/:orderId/dispute', 'coord.refund': 'POST /v1/coordination/orders/:orderId/refund',
};
export function buildRequest(name: OpName, input: Record<string, unknown> = {}) {
  const [method, path] = ROUTES[name].split(' ') as [string, string], body = { ...input };
  const url = path.replace(/:(\w+)/g, (_, k: string) => { const v = encodeURIComponent(String(body[k])); delete body[k]; return v; });
  return { method, url, body: method === 'GET' ? undefined : body };
}
