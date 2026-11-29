import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthSessionService } from '../../application/services/auth-session.service';
import { UserRole } from '../../domain/enums/user-role';

export interface ImplementerAccount {
  id: number;
  username: string;
}

interface IamUserResource extends ImplementerAccount {
  roles: string[];
}

@Injectable({ providedIn: 'root' })
export class ImplementerDirectoryService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);

  list(): Observable<ImplementerAccount[]> {
    return this.http.get<IamUserResource[]>(`${environment.iamApiUrl}/api/v1/users`, {
      headers: { Authorization: `Bearer ${this.session.accessToken() ?? ''}` }
    }).pipe(map(users => (users ?? [])
      .filter(user => user.roles.some(role => role.toUpperCase() === UserRole.IMPLEMENTER))
      .map(({ id, username }) => ({ id, username }))
      .sort((a, b) => a.username.localeCompare(b.username))));
  }
}
