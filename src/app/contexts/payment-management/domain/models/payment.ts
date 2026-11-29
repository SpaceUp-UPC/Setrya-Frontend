export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface Payment {
  id: string;
  projectId: string;
  payerUsername: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failureReason: string | null;
  createdAt: string;
}

export interface CreatePaymentRequest {
  projectId: string;
  amount: number;
  currency: string;
}

export interface Invoice {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  issuedAt: string;
}
