import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import { downloadFile } from '../../../../../shared/utils/download-file';
import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { Space } from '../../../../space-management/domain/models/space';
import { SpaceApiService } from '../../../../space-management/infrastructure/services/space-api.service';
import { Invoice, Payment } from '../../../domain/models/payment';
import { PaymentApiService } from '../../../infrastructure/services/payment-api.service';

@Component({
  selector: 'app-payments-page',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './payments-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class PaymentsPage implements OnInit {
  private readonly api = inject(PaymentApiService);
  private readonly spaceApi = inject(SpaceApiService);
  private readonly session = inject(AuthSessionService);
  private invoiceRequest = 0;

  readonly spaces = signal<Space[]>([]);
  readonly projectId = signal('');
  readonly payments = signal<Payment[]>([]);
  readonly invoices = signal<Invoice[]>([]);
  readonly invoicedPaymentIds = computed(() => new Set(this.invoices().map(invoice => invoice.paymentId)));
  readonly amount = new FormControl<number | null>(null, [
    Validators.required,
    Validators.min(0),
    Validators.max(Number.MAX_SAFE_INTEGER / 100),
    Validators.pattern(/^\d+(\.\d{1,2})?$/)
  ]);

  readonly spacesLoading = signal(true);
  readonly historyLoading = signal(false);
  readonly invoicesLoading = signal(true);
  readonly saving = signal(false);
  readonly downloading = signal(false);
  readonly spacesError = signal(false);
  readonly historyError = signal(false);
  readonly invoicesError = signal(false);
  readonly paymentMessage = signal('');
  readonly invoiceMessage = signal('');

  ngOnInit(): void {
    void this.loadSpaces();
    void this.loadInvoices();
  }

  async loadSpaces(): Promise<void> {
    this.spacesLoading.set(true);
    this.spacesError.set(false);
    try {
      const owner = this.session.currentUser();
      if (owner) {
        this.spaces.set(await firstValueFrom(this.spaceApi.listByOwner(String(owner.id))));
      }
    } catch {
      this.spacesError.set(true);
    } finally {
      this.spacesLoading.set(false);
    }
  }

  selectProject(id: string): void {
    this.projectId.set(id);
    this.payments.set([]);
    this.amount.reset();
    this.paymentMessage.set('');
    void this.loadPayments();
  }

  async loadPayments(): Promise<void> {
    const id = this.projectId();
    this.historyError.set(false);
    if (!id) return;

    this.historyLoading.set(true);
    try {
      const payments = await firstValueFrom(this.api.listByProject(id));
      const email = this.session.currentUser()?.email;
      this.payments.set((payments ?? []).filter(payment => payment.payerUsername === email));
    } catch {
      this.historyError.set(true);
    } finally {
      this.historyLoading.set(false);
    }
  }

  async create(): Promise<void> {
    const projectId = this.projectId();
    const amount = this.amount.value;
    if (!projectId || this.saving() || this.historyLoading() || this.historyError()) return;
    if (this.amount.invalid || amount === null) {
      this.amount.markAsTouched();
      return;
    }

    this.saving.set(true);
    this.paymentMessage.set('');
    try {
      const payment = await firstValueFrom(this.api.create({ projectId, amount, currency: 'PEN' }));
      this.payments.update(items => [payment, ...items]);
      this.amount.reset();
      this.paymentMessage.set('payments.created');
    } catch {
      this.paymentMessage.set('payments.createError');
      await this.loadPayments();
    } finally {
      this.saving.set(false);
    }
  }

  async confirm(payment: Payment): Promise<void> {
    if (this.saving() || payment.status !== 'PENDING' || payment.projectId !== this.projectId()) return;
    this.saving.set(true);
    this.paymentMessage.set('');
    try {
      const result = await firstValueFrom(this.api.confirm(payment.id));
      this.payments.update(items => items.map(item => item.id === result.id ? result : item));
      this.paymentMessage.set(result.status === 'COMPLETED' ? 'payments.confirmed' : 'payments.rejected');
      if (result.status === 'COMPLETED') await this.loadInvoices();
    } catch {
      this.paymentMessage.set('payments.confirmError');
      await Promise.all([this.refreshPayment(payment), this.loadInvoices()]);
    } finally {
      this.saving.set(false);
    }
  }

  private async refreshPayment(payment: Payment): Promise<void> {
    try {
      const updated = await firstValueFrom(this.api.getPayment(payment.id));
      if (updated.projectId === this.projectId() && updated.payerUsername === this.session.currentUser()?.email) {
        this.payments.update(items => items.map(item => item.id === updated.id ? updated : item));
      }
    } catch {
      await this.loadPayments();
    }
  }

  async recoverInvoice(payment: Payment): Promise<void> {
    if (this.saving() || this.invoicesLoading() || this.invoicesError() || payment.status !== 'COMPLETED' ||
        payment.projectId !== this.projectId() || payment.payerUsername !== this.session.currentUser()?.email ||
        this.invoicedPaymentIds().has(payment.id)) return;

    this.saving.set(true);
    this.paymentMessage.set('');
    try {
      await firstValueFrom(this.api.issueInvoice(payment.id));
      await this.loadInvoices();
      this.paymentMessage.set(this.invoicesError() ? 'payments.invoicesError' : 'payments.invoiceRecovered');
    } catch {
      this.paymentMessage.set('payments.invoiceRecoveryError');
      await this.loadInvoices();
    } finally {
      this.saving.set(false);
    }
  }

  async loadInvoices(): Promise<void> {
    const request = ++this.invoiceRequest;
    this.invoicesLoading.set(true);
    this.invoicesError.set(false);
    try {
      const invoices = await firstValueFrom(this.api.listInvoices());
      if (request === this.invoiceRequest) this.invoices.set(invoices ?? []);
    } catch {
      if (request === this.invoiceRequest) this.invoicesError.set(true);
    } finally {
      if (request === this.invoiceRequest) this.invoicesLoading.set(false);
    }
  }

  async download(invoice: Invoice): Promise<void> {
    if (this.downloading()) return;
    this.downloading.set(true);
    this.invoiceMessage.set('');
    try {
      const file = await firstValueFrom(this.api.downloadInvoice(invoice.id));
      downloadFile(file, `${invoice.invoiceNumber}.pdf`);
    } catch {
      this.invoiceMessage.set('payments.downloadError');
    } finally {
      this.downloading.set(false);
    }
  }
}
