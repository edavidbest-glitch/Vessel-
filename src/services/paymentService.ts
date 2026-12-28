import type { CurrencyCode, PaymentStatus } from '../types/marketplace';

/**
 * Payment Architecture — Prepared for Nigerian Payment Gateways (Paystack / Flutterwave)
 *
 * Security Invariants:
 * 1. Secret API keys (PAYSTACK_SECRET_KEY / FLUTTERWAVE_SECRET_KEY) MUST live exclusively
 *    on the backend server (Express `/api/payments/*` or Cloud Functions).
 * 2. Never trust client-side payment success callbacks. All order/booking settlements
 *    must be confirmed via HMAC-SHA512 / verif-hash signed provider webhooks on the server.
 * 3. Until backend credentials and webhook verification are provisioned, payments remain
 *    explicitly marked `unconfigured_demo` and NO real or simulated charges are processed.
 */

export type PaymentProvider = 'paystack' | 'flutterwave';

export interface PaymentIntentRequest {
  provider: PaymentProvider;
  referenceType: 'order' | 'rental_booking';
  referenceId: string;
  amount: number;
  currency: CurrencyCode;
  customerEmail: string;
}

export interface PaymentIntentResult {
  configured: boolean;
  status: PaymentStatus;
  provider: PaymentProvider;
  message: string;
}

export function getPaymentAvailability(): {
  configured: boolean;
  providers: { id: PaymentProvider; label: string; status: 'not_configured' }[];
  notice: string;
} {
  return {
    configured: false,
    providers: [
      { id: 'paystack', label: 'Paystack', status: 'not_configured' },
      { id: 'flutterwave', label: 'Flutterwave', status: 'not_configured' },
    ],
    notice:
      'Online payments are currently unavailable in this preview. Paystack and Flutterwave require server-side secret keys and webhook verification before live charges can be enabled.',
  };
}

export async function initializePaymentIntent(
  req: PaymentIntentRequest
): Promise<PaymentIntentResult> {
  return {
    configured: false,
    status: 'unconfigured_demo',
    provider: req.provider,
    message: `${req.provider === 'paystack' ? 'Paystack' : 'Flutterwave'} checkout is not configured yet. Your request has been recorded without charging you.`,
  };
}
