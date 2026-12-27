import { randomUUID } from 'crypto';
import { pushNotification, type RealtimeNotification } from './realtime';

export function appNotify(params: {
  tenantId: string;
  companyId?: string;
  type: RealtimeNotification['type'];
  title: string;
  message: string;
  href?: string;
}): void {
  pushNotification({
    tenantId: params.tenantId,
    companyId: params.companyId,
    notification: {
      id: randomUUID(),
      type: params.type,
      title: params.title,
      message: params.message,
      href: params.href,
      createdAt: new Date().toISOString(),
    },
  });
}
