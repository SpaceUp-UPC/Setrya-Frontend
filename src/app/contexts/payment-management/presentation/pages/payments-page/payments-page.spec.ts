import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';

import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { SpaceApiService } from '../../../../space-management/infrastructure/services/space-api.service';
import { Payment } from '../../../domain/models/payment';
import { PaymentApiService } from '../../../infrastructure/services/payment-api.service';
import { PaymentsPage } from './payments-page';

describe('payment confirmation recovery', () => {
  it('recovers an invoice for a completed payment without confirming the payment twice', async () => {
    const payment: Payment = {
      id: 'payment-1', projectId: 'space-1', payerUsername: 'owner@example.test', amount: 10,
      currency: 'PEN', status: 'PENDING', failureReason: null, createdAt: '2026-11-29T06:00:00Z'
    };
    const invoice = { id: 'invoice-1', paymentId: payment.id, invoiceNumber: 'F001-1', issuedAt: payment.createdAt };
    const api = {
      confirm: vi.fn(() => throwError(() => new Error('confirmation timed out'))),
      getPayment: vi.fn(() => of({ ...payment, status: 'COMPLETED' })),
      listInvoices: vi.fn().mockReturnValueOnce(of([])).mockReturnValueOnce(of([invoice])),
      issueInvoice: vi.fn(() => of(invoice))
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: PaymentApiService, useValue: api },
        { provide: SpaceApiService, useValue: {} },
        { provide: AuthSessionService, useValue: { currentUser: () => ({ email: payment.payerUsername }) } }
      ]
    });
    const page = TestBed.createComponent(PaymentsPage).componentInstance;
    page.projectId.set(payment.projectId);
    page.payments.set([payment]);

    await page.confirm(payment);
    expect(page.payments()[0].status).toBe('COMPLETED');
    await page.recoverInvoice(page.payments()[0]);
    await page.recoverInvoice(page.payments()[0]);

    expect(api.confirm).toHaveBeenCalledTimes(1);
    expect(api.issueInvoice).toHaveBeenCalledExactlyOnceWith(payment.id);
    expect(page.invoices()).toEqual([invoice]);
  });
});
