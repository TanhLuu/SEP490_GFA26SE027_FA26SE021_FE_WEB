export interface PayOsDetails {
  paymentLinkId?: string | null;
  description?: string | null;
  createdAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  amountRemaining?: number | null;
  transactions?: { reference: string; amount: number; occurredAt?: string | null }[];
}
export interface PayOsIntentFacts {
  providerReference?: string | null;
  providerStatus?: string | null;
  providerAmountPaid?: number | null;
  expiresAt?: string | null;
  providerSyncedAt?: string | null;
  providerDetails?: PayOsDetails | null;
}
export interface PayOsInvoiceFacts {
  invoiceNumber?: string | null;
  issuedAt?: string | null;
  dueAt?: string | null;
}
