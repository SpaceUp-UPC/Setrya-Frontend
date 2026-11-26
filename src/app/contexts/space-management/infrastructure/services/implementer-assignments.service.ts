import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, throwError } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { Space } from '../../domain/models/space';
import { SpaceApiService } from './space-api.service';

@Injectable({ providedIn: 'root' })
export class ImplementerAssignmentsService {
  private readonly spaces = inject(SpaceApiService);

  isConfigured(implementerId: number): boolean {
    return !environment.production && Object.hasOwn(environment.implementerDemoAssignments, String(implementerId));
  }

  list(implementerId: number): Observable<(Space | null)[]> {
    const ids = [...new Set(this.assignedIds(implementerId))];
    if (ids.length === 0) return of([]);

    return forkJoin(ids.map(id => this.get(implementerId, id).pipe(catchError(() => of(null)))));
  }

  get(implementerId: number, spaceId: string): Observable<Space> {
    if (!this.assignedIds(implementerId).includes(spaceId)) {
      return throwError(() => new Error('SPACE_NOT_ASSIGNED'));
    }

    return this.spaces.getSpace(spaceId).pipe(map(space => {
      if (space.id !== spaceId) throw new Error('SPACE_ID_MISMATCH');
      return space;
    }));
  }

  private assignedIds(implementerId: number): readonly string[] {
    if (!this.isConfigured(implementerId)) return [];
    return environment.implementerDemoAssignments[String(implementerId)] ?? [];
  }
}
