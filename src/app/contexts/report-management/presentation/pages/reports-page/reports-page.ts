import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import { downloadFile } from '../../../../../shared/utils/download-file';
import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { Space } from '../../../../space-management/domain/models/space';
import { SpaceApiService } from '../../../../space-management/infrastructure/services/space-api.service';
import { Report, ReportFormat, ReportType } from '../../../domain/models/report';
import { ReportApiService } from '../../../infrastructure/services/report-api.service';

@Component({
  selector: 'app-reports-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './reports-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class ReportsPage implements OnInit {
  private readonly api = inject(ReportApiService);
  private readonly spaceApi = inject(SpaceApiService);
  private readonly session = inject(AuthSessionService);
  private readonly fb = inject(FormBuilder);

  readonly types: ReportType[] = ['HOME_HISTORY', 'INSTALLATION', 'MAINTENANCE'];
  readonly formats: ReportFormat[] = ['PDF', 'CSV'];
  readonly spaces = signal<Space[]>([]);
  readonly spaceId = signal('');
  readonly reports = signal<Report[]>([]);
  readonly page = signal(1);
  readonly hasNextPage = signal(false);
  readonly loadingSpaces = signal(true);
  readonly loadingReports = signal(false);
  readonly working = signal(false);
  readonly spacesError = signal(false);
  readonly listError = signal(false);
  readonly message = signal('');

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<ReportType>('HOME_HISTORY'),
    format: this.fb.nonNullable.control<ReportFormat>('PDF'),
    periodStart: ['', Validators.required],
    periodEnd: ['', Validators.required]
  });

  ngOnInit(): void {
    void this.loadSpaces();
  }

  async loadSpaces(): Promise<void> {
    this.loadingSpaces.set(true);
    this.spacesError.set(false);
    try {
      const owner = this.session.currentUser();
      if (owner) {
        this.spaces.set(await firstValueFrom(this.spaceApi.listByOwner(String(owner.id))));
      }
    } catch {
      this.spacesError.set(true);
    } finally {
      this.loadingSpaces.set(false);
    }
  }

  selectSpace(id: string): void {
    this.spaceId.set(id);
    this.page.set(1);
    this.reports.set([]);
    this.hasNextPage.set(false);
    this.message.set('');
    if (id) void this.loadReports();
  }

  async loadReports(page = this.page()): Promise<void> {
    const id = this.spaceId();
    if (!id || this.loadingReports()) return;

    this.loadingReports.set(true);
    this.listError.set(false);
    try {
      const result = await firstValueFrom(this.api.list(id, page));
      const requester = this.session.currentUser()?.email;
      this.reports.set(result.items.filter(report => report.requesterId === requester));
      this.page.set(result.page);
      this.hasNextPage.set(result.page * result.limit < result.total);
    } catch {
      this.listError.set(true);
    } finally {
      this.loadingReports.set(false);
    }
  }

  async create(): Promise<void> {
    const spaceId = this.spaceId();
    const requesterId = this.session.currentUser()?.email;
    if (!spaceId || !requesterId || this.working() || this.loadingReports()) return;

    const fields = this.form.getRawValue();
    const start = new Date(fields.periodStart);
    const end = new Date(fields.periodEnd);
    if (this.form.invalid || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
      this.form.markAllAsTouched();
      this.message.set('reports.invalidPeriod');
      return;
    }

    this.working.set(true);
    this.message.set('');
    try {
      await firstValueFrom(this.api.create({
        type: fields.type,
        format: fields.format,
        spaceId,
        requesterId,
        periodStart: start.toISOString(),
        periodEnd: end.toISOString()
      }));
      this.message.set('reports.created');
      await this.loadReports(1);
    } catch {
      this.message.set('reports.createError');
      await this.loadReports(1);
    } finally {
      this.working.set(false);
    }
  }

  async generate(report: Report): Promise<void> {
    if (this.working() || report.status === 'READY') return;
    this.working.set(true);
    this.message.set('');
    try {
      const result = await firstValueFrom(this.api.generate(report.id));
      this.reports.update(items => items.map(item => item.id === result.id ? result : item));
      this.message.set('reports.generated');
    } catch {
      try {
        const updated = await firstValueFrom(this.api.getReport(report.id));
        if (updated.spaceId === this.spaceId() && updated.requesterId === this.session.currentUser()?.email) {
          this.reports.update(items => items.map(item => item.id === updated.id ? updated : item));
        }
        this.message.set(updated.status === 'READY' ? 'reports.generated' : 'reports.generateError');
      } catch {
        this.message.set('reports.generateError');
        await this.loadReports();
      }
    } finally {
      this.working.set(false);
    }
  }

  async download(report: Report): Promise<void> {
    if (this.working() || report.status !== 'READY') return;
    this.working.set(true);
    this.message.set('');
    try {
      const file = await firstValueFrom(this.api.download(report.id));
      downloadFile(file, `${report.type.toLowerCase()}-${report.id}.${report.format.toLowerCase()}`);
    } catch {
      this.message.set('reports.downloadError');
    } finally {
      this.working.set(false);
    }
  }
}
