import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { defer, Observable } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthSessionService } from '../../../identity-access/application/services/auth-session.service';
import { CreatePaymentRequest, Invoice, Payment } from '../../domain/models/payment';

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);

  listByProject(projectId: string): Observable<Payment[]> {
    return defer(() => this.http.get<Payment[]>(
      this.url(`/projects/${encodeURIComponent(projectId)}/payments`),
      { headers: this.headers() }
    ));
  }

  create(request: CreatePaymentRequest): Observable<Payment> {
    return defer(() => this.http.post<Payment>(this.url('/payments'), request, {
      headers: this.headers()
    }));
  }

  getPayment(id: string): Observable<Payment> {
    return defer(() => this.http.get<Payment>(this.url(`/payments/${encodeURIComponent(id)}`), {
      headers: this.headers()
    }));
  }

  issueInvoice(paymentId: string): Observable<Invoice> {
    return defer(() => this.http.post<Invoice>(this.url('/invoices'), { paymentId }, {
      headers: this.headers()
    }));
  }

  confirm(paymentId: string): Observable<Payment> {
    return defer(() => this.http.post<Payment>(
      this.url(`/payments/${encodeURIComponent(paymentId)}/confirm`),
      {},
      { headers: this.headers() }
    ));
  }

  listInvoices(): Observable<Invoice[]> {
    return defer(() => this.http.get<Invoice[]>(this.url('/users/me/invoices'), {
      headers: this.headers()
    }));
  }

  downloadInvoice(invoiceId: string): Observable<Blob> {
    return defer(() => this.http.get(
      this.url(`/invoices/${encodeURIComponent(invoiceId)}`),
      { headers: this.headers().set('Accept', 'application/pdf'), responseType: 'blob' }
    ));
  }

  private url(path: string): string {
    if (!environment.paymentApiUrl) {
      throw new Error('PAYMENT_API_NOT_CONFIGURED');
    }
    return `${environment.paymentApiUrl}${path}`;
  }

  private headers(): HttpHeaders {
    const token = this.session.accessToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
