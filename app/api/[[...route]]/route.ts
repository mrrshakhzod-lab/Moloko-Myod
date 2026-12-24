import { api } from '@/lib/server/api';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const handler = (req: Request) => api.fetch(req);

export { handler as DELETE, handler as GET, handler as PATCH, handler as POST, handler as PUT };
