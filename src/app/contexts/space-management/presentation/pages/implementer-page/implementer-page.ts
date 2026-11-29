import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';

import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { ClientInstallations, InstallationDecision, InstallationRequest } from '../../../domain/models/installation';
import { SpaceApiService } from '../../../infrastructure/services/space-api.service';

@Component({
  selector: 'app-implementer-page',
  imports: [DatePipe, RouterLink, TranslatePipe],
  templateUrl: './implementer-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class ImplementerPage implements OnInit {
  private readonly api = inject(SpaceApiService);
  readonly user = inject(AuthSessionService).currentUser;
  readonly loading = signal(false);
  readonly requestsError = signal(false);
  readonly installationsError = signal(false);
  readonly message = signal('');
  readonly deciding = signal(false);
  readonly clients = signal<ClientInstallations[]>([]);
  readonly requests = signal<InstallationRequest[]>([]);
  readonly spaceNames = signal(new Map<string, string>());

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    try {
      const [requests, clients] = await Promise.allSettled([
        firstValueFrom(this.api.listImplementerRequests()),
        firstValueFrom(this.api.listInstallations())
      ]);
      this.requestsError.set(requests.status === 'rejected');
      this.installationsError.set(clients.status === 'rejected');
      this.requests.set(requests.status === 'fulfilled' ? requests.value : []);
      this.clients.set(clients.status === 'fulfilled' ? clients.value : []);

      const ids = new Set([
        ...this.requests().map(request => request.spaceId),
        ...this.clients().flatMap(client => client.installations.map(installation => installation.spaceId))
      ]);
      const lookups = [...ids].map(id => this.api.getSpace(id).pipe(catchError(() => of(null))));
      const spaces = lookups.length ? await firstValueFrom(forkJoin(lookups)) : [];
      this.spaceNames.set(new Map(spaces.flatMap(space => space ? [[space.id, space.name]] : [])));
    } finally {
      this.loading.set(false);
    }
  }

  async decide(request: InstallationRequest, decision: InstallationDecision): Promise<void> {
    if (request.status !== 'pending' || this.deciding() || this.loading()) return;
    this.deciding.set(true);
    this.message.set('');
    try {
      await firstValueFrom(this.api.decideInstallationRequest(request.id, decision));
      this.message.set(decision === 'accept' ? 'installationRequests.accepted' : 'installationRequests.rejected');
    } catch (error) {
      const conflict = error instanceof HttpErrorResponse && error.status === 409;
      this.message.set(conflict ? 'installationRequests.alreadyDecided' : 'installationRequests.decisionError');
    } finally {
      try {
        await this.load();
      } finally {
        this.deciding.set(false);
      }
    }
  }
}
