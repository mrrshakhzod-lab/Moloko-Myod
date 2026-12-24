import { initData } from './tg';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {};
  const auth = initData();
  if (auth) headers.authorization = `tma ${auth}`;
  const blob = body instanceof Blob;
  if (body !== undefined) headers['content-type'] = blob ? body.type : 'application/json';
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Internet aloqasi yoʻq. Tekshirib, qayta urinib koʻring', 0);
  }
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new ApiError(e.error ?? 'Serverda xatolik. Birozdan keyin qayta urinib koʻring', res.status, e.code);
  }
  return res;
}

const json = async <T>(r: Promise<Response>) => (await r).json() as Promise<T>;

export const api = {
  get: <T>(path: string) => json<T>(request('GET', path)),
  post: <T>(path: string, body?: unknown) => json<T>(request('POST', path, body)),
  put: <T>(path: string, body?: unknown) => json<T>(request('PUT', path, body)),
  patch: <T>(path: string, body?: unknown) => json<T>(request('PATCH', path, body)),
  del: <T>(path: string) => json<T>(request('DELETE', path)),
  blob: async (path: string) => (await request('GET', path)).blob(),
};

export const message = (e: unknown) => (e instanceof Error ? e.message : 'Xatolik yuz berdi');
