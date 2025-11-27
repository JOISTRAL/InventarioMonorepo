import { AsyncLocalStorage } from 'node:async_hooks';

type Ctx = {
  userId?: string | null;
  ip?: string | null;
  device?: string | null;
  method?: string | null;
};

export class RequestContext {
  private static als = new AsyncLocalStorage<Ctx>();

  static run<T>(fn: () => T) {
    // crea un contexto por request
    return this.als.run({}, fn);
  }

  static set(partial: Ctx) {
    const store = this.als.getStore();
    if (!store) return;
    Object.assign(store, partial);
  }

  static get(): Ctx | undefined {
    return this.als.getStore();
  }
}
