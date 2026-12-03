import { env, isProduction } from '../../../config/env.js';
import type { PaymentProvider } from './provider.js';
import { testProvider } from './test.provider.js';
import { wipayProvider } from './wipay.provider.js';

const providers: Record<string, PaymentProvider> = { test: testProvider, wipay: wipayProvider };

export function activeProvider(): PaymentProvider | null {
  const provider = env.PAYMENT_PROVIDER ? providers[env.PAYMENT_PROVIDER] : undefined;
  if (!provider) return null;
  if (provider.isTestMode && isProduction) return null;
  return provider;
}

export function providerByName(name: string): PaymentProvider | null {
  const provider = activeProvider();
  return provider && provider.name === name ? provider : null;
}
