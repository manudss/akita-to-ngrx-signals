import { sharedSingleton } from './globalState';

export interface AkitaConfig {
  /**
   * Whether to allowed the reset() stores functionality
   */
  resettable?: boolean;
  ttl?: number;
  producerFn?: (state: any, fn: any) => any;
}

// Shared by every copy of the package (see globalState.ts)
const holder: { config: AkitaConfig } = sharedSingleton('config', () => ({
  config: {
    resettable: false,
    ttl: null,
    producerFn: undefined,
  },
}));

export function akitaConfig(config: AkitaConfig) {
  holder.config = { ...holder.config, ...config };
}

// @internal
export function getAkitaConfig() {
  return holder.config;
}

export function getGlobalProducerFn() {
  return holder.config.producerFn;
}
