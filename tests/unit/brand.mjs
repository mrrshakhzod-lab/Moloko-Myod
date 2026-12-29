// next.config.ts dagi `@brand/*` ulanishi Node sinovlarida ham ishlasin.
import { registerHooks } from 'node:module';

const root = new URL(`../../brands/${process.env.BRAND || 'moloko'}/`, import.meta.url);
registerHooks({
  resolve: (name, context, next) => next(name.startsWith('@brand/') ? new URL(`${name.slice(7)}.ts`, root).href : name, context),
});
