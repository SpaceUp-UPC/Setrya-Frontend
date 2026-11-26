import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { Space } from '../../../domain/models/space';
import { ImplementerAssignmentsService } from '../../../infrastructure/services/implementer-assignments.service';

@Component({
  selector: 'app-implementer-page',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './implementer-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class ImplementerPage implements OnInit {
  private readonly assignments = inject(ImplementerAssignmentsService);
  private readonly session = inject(AuthSessionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly user = this.session.currentUser;
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly configured = computed(() => {
    const user = this.user();
    return !!user && this.assignments.isConfigured(user.id);
  });
  readonly clients = signal<{ ownerId: string; spaces: Space[] }[]>([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const user = this.user();
    if (!user || !this.configured() || this.loading()) return;
    this.loading.set(true);
    this.loadError.set(false);

    this.assignments.list(user.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(spaces => {
      const loaded = spaces.filter((space): space is Space => space !== null);
      const groups = new Map<string, Space[]>();
      for (const space of loaded) {
        const group = groups.get(space.ownerId) ?? [];
        group.push(space);
        groups.set(space.ownerId, group);
      }
      this.clients.set(Array.from(groups, ([ownerId, spaces]) => ({ ownerId, spaces })));
      this.loadError.set(loaded.length !== spaces.length);
      this.loading.set(false);
    });
  }
}
