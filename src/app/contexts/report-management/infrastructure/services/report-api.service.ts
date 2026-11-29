import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { defer, Observable } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthSessionService } from '../../../identity-access/application/services/auth-session.service';
import { CreateReportRequest, Report, ReportPage } from '../../domain/models/report';

@Injectable({ providedIn: 'root' })
export class ReportApiService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);

  list(spaceId: string, page: number): Observable<ReportPage> {
    return defer(() => this.http.get<ReportPage>(this.url('/reports'), {
      headers: this.headers(),
      params: { spaceId, page }
    }));
  }

  create(request: CreateReportRequest): Observable<Report> {
    return defer(() => this.http.post<Report>(this.url('/reports'), request, {
      headers: this.headers()
    }));
  }

  getReport(id: string): Observable<Report> {
    return defer(() => this.http.get<Report>(this.url(`/reports/${encodeURIComponent(id)}`), {
      headers: this.headers()
    }));
  }

  generate(id: string): Observable<Report> {
    return defer(() => this.http.post<Report>(
      this.url(`/reports/${encodeURIComponent(id)}/generate`),
      {},
      { headers: this.headers() }
    ));
  }

  download(id: string): Observable<Blob> {
    return defer(() => this.http.get(
      this.url(`/reports/${encodeURIComponent(id)}/download`),
      { headers: this.headers(), responseType: 'blob' }
    ));
  }

  private url(path: string): string {
    if (!environment.reportApiUrl) {
      throw new Error('REPORT_API_NOT_CONFIGURED');
    }
    return `${environment.reportApiUrl}${path}`;
  }

  private headers(): HttpHeaders {
    const token = this.session.accessToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
