import type { GroupKey, ItemStatus, OrderStatus, Period, Verdict } from './rules';

export type Role = 'comprador' | 'avaliador' | 'coordenacao';
export interface User { id: string; phone: string; name: string | null; photoFileId?: string | null; roles: Role[]; termsAt: string | null; termsVersion: string | null; createdAt: string; deletedAt: string | null }
export interface Otp { id: string; codeHash: string; expiresAt: string; attempts: number; lastSentAt: string; sentCount: number; firstSentAt: string }
export interface Session {
  id: string; userId: string; device: string; accessHash: string; accessExpiresAt: string; refreshHash: string;
  prevRefreshHash: string | null; rotationSeen: boolean; refreshExpiresAt: string; lockHash: string | null; revokedAt: string | null; createdAt: string;
}
export interface Appraiser {
  id: string; status: 'pendente' | 'aprovado' | 'recusado'; name: string; experience: string; specialty: string; area: string;
  reach: string; availability: string[]; equipment: string[]; pixKey: string; pixChangedAt: string | null; docFileIds: string[];
  reviewNote: string | null; createdAt: string; decidedAt: string | null;
}
export interface Order {
  id: string; code: string; buyerId: string; appraiserId: string | null; status: OrderStatus;
  model: string; year: number; km: number; askingCents: number | null; plate: string | null; adUrl: string | null;
  district: string; visitDate: string; period: Period; history: boolean; priceCents: number; payoutCents: number;
  sellerToken: string; sellerName: string | null; sellerPhone: string | null; sellerEmail?: string | null; address: string | null;
  createdAt: string; authorizedAt: string | null; paidAt: string | null; acceptedAt: string | null; startedAt: string | null;
  submittedAt: string | null; deliveredAt: string | null; releaseAt: string | null; closedAt: string | null; closeReason: string | null;
}
export interface Payment {
  id: string; orderId: string; method: 'pix' | 'cartao'; amountCents: number; status: 'pendente' | 'confirmado' | 'recusado' | 'estornado';
  providerRef: string; pixCode: string | null; checkoutUrl: string | null; createdAt: string; confirmedAt: string | null;
}
export type Account = 'provedor' | 'garantia' | 'repasse_avaliador' | 'receita_autocheck' | 'estorno_comprador';
export interface LedgerEntry { id: string; orderId: string; txnId: string; account: Account; amountCents: number; description: string; createdAt: string }
export interface Item { id: string; orderId: string; groupKey: GroupKey; status: ItemStatus; note: string; updatedAt: string }
export interface FileRow {
  id: string; ownerId: string; orderId: string | null; kind: 'inspecao' | 'documento' | 'perfil'; groupKey: GroupKey | null; sha256: string; mime: string;
  size: number; takenAt: string; lat: number | null; lng: number | null; createdAt: string;
}
export interface ReportItem { groupKey: GroupKey; status: ItemStatus; note: string; fileIds: string[] }
export interface Report {
  id: string; orderId: string; version: number; status: 'enviado' | 'devolvido' | 'validado'; verdict: Verdict; summary: string;
  repairMinCents: number; repairMaxCents: number; nextSteps: string; items: ReportItem[]; contentHash: string; verifyCode: string;
  historyText: string | null; reviewNote: string | null; reviewedBy: string | null; submittedAt: string; reviewedAt: string | null;
}
export interface Dispute { id: string; orderId: string; reason: string; status: 'aberta' | 'laudo_mantido' | 'valor_devolvido'; resolution: string | null; createdAt: string; resolvedAt: string | null }
export interface Feedback { id: string; understood: string; decision: string; again: string; price: string; createdAt: string }
export interface Notification { id: string; userId: string; title: string; body: string; orderId: string | null; readAt: string | null; createdAt: string }
export interface OutboxRow { id: string; topic: 'mensagem' | 'estorno' | 'repasse'; payload: Record<string, unknown>; createdAt: string; processedAt: string | null; attempts: number; lastError: string | null }
export interface AuditRow { id: string; actorId: string | null; action: string; entityId: string; data: Record<string, unknown>; createdAt: string }
export interface WaitRow { id: string; phone: string; city: string; createdAt: string }

export interface Tables {
  users: User; otps: Otp; sessions: Session; appraisers: Appraiser; orders: Order; payments: Payment; ledger: LedgerEntry;
  items: Item; files: FileRow; reports: Report; disputes: Dispute; feedbacks: Feedback; notifications: Notification;
  outbox: OutboxRow; audit: AuditRow; waitlist: WaitRow;
}
export type TableName = keyof Tables;
