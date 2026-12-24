import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Foydalanuvchiga ko'rsatiladigan xato. */
export class UserError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code?: string;
  constructor(message: string, status: ContentfulStatusCode = 400, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
