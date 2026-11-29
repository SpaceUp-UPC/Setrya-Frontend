import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import {
  ImplementerAccount,
  ImplementerDirectoryService
} from '../../../../identity-access/infrastructure/repositories/implementer-directory.service';
import { InstallationRequest } from '../../../domain/models/installation';
import { Space } from '../../../domain/models/space';
import { SpaceApiService } from '../../../infrastructure/services/space-api.service';

@Component({
  selector: 'app-owner-requests-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './owner-requests-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class OwnerRequestsPage implements OnInit {
  private readonly api = inject(SpaceApiService);
  private readonly directory = inject(ImplementerDirectoryService);
  private readonly session = inject(AuthSessionService);
  private readonly forms = inject(FormBuilder);

  readonly spaces = signal<Space[]>([]);
  readonly accounts = signal<ImplementerAccount[]>([]);
  readonly requests = signal<InstallationRequest[]>([]);
  readonly activeSpaces = computed(() => this.spaces().filter(space => space.status === 'active'));
  readonly spaceNames = computed(() => new Map(this.spaces().map(space => [space.id, space.name])));
  readonly implementerNames = computed(() => new Map(this.accounts().map(user => [user.id, user.username])));
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly formDataError = signal(false);
  readonly requestsError = signal(false);
  readonly message = signal('');

  readonly form = this.forms.group({
    spaceId: this.forms.nonNullable.control('', Validators.required),
    implementerId: this.forms.control<number | null>(null, Validators.required),
    details: this.forms.nonNullable.control('')
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    const user = this.session.currentUser();
    if (!user || this.loading()) return;
    this.loading.set(true);
    try {
      const [spaces, accounts] = await Promise.allSettled([
        firstValueFrom(this.api.listByOwner(String(user.id))),
        firstValueFrom(this.directory.list()),
        this.loadRequests()
      ]);
      this.spaces.set(spaces.status === 'fulfilled' ? spaces.value : []);
      this.accounts.set(accounts.status === 'fulfilled' ? accounts.value : []);
      this.formDataError.set(spaces.status === 'rejected' || accounts.status === 'rejected');
    } finally {
      this.loading.set(false);
    }
  }

  async create(): Promise<void> {
    if (this.saving() || this.loading()) return;
    const { spaceId, implementerId, details } = this.form.getRawValue();
    if (this.form.invalid || implementerId === null || !this.activeSpaces().some(space => space.id === spaceId) ||
        !this.implementerNames().has(implementerId)) {
      this.form.markAllAsTouched();
      this.message.set('installationRequests.invalid');
      return;
    }

    this.saving.set(true);
    this.message.set('');
    try {
      const request = await firstValueFrom(this.api.createInstallationRequest({ spaceId, implementerId, details: details.trim() }));
      this.requests.update(items => [request, ...items]);
      this.form.reset();
      this.message.set('installationRequests.created');
    } catch (error) {
      const conflict = error instanceof HttpErrorResponse && error.status === 409;
      this.message.set(conflict ? 'installationRequests.spaceUnavailable' : 'installationRequests.createError');
      await this.loadRequests();
    } finally {
      this.saving.set(false);
    }
  }

  private async loadRequests(): Promise<void> {
    this.requestsError.set(false);
    try {
      this.requests.set(await firstValueFrom(this.api.listOwnerRequests()));
    } catch {
      this.requestsError.set(true);
    }
  }
}
