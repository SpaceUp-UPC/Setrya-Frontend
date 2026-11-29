import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import {
  map,
  Observable,
  throwError
} from 'rxjs';

import { environment } from '../../../../../environments/environment';

import { AuthRepository } from '../../domain/repositories/auth.repository';
import { LoginCredentials } from '../../domain/models/login-credentials';
import { AuthenticatedSession } from '../../domain/models/authenticated-session';
import { UserRole } from '../../domain/enums/user-role';
import { Registration } from '../../domain/models/registration';

interface IamSignInResponse {
  id: number;
  name: string;
  email: string;
  role: string;
  token: string;
}

@Injectable()
export class HttpAuthRepository extends AuthRepository {

  private readonly http = inject(HttpClient);

  private readonly iamApiUrl =
    environment.iamApiUrl.replace(/\/+$/, '');

  register(registration: Registration): Observable<void> {
    if (!this.iamApiUrl) {
      return throwError(() => new Error('IAM_NOT_CONFIGURED'));
    }

    return this.http.post<void>(`${this.iamApiUrl}/api/v1/authentication/sign-up`, {
      email: registration.email.trim(),
      username: registration.name.trim(),
      password: registration.password,
      roles: [registration.role]
    }).pipe(map(() => undefined));
  }

  login(
    credentials: LoginCredentials
  ): Observable<AuthenticatedSession> {

    if (!this.iamApiUrl) {
      return throwError(
        () => new Error('IAM_NOT_CONFIGURED')
      );
    }

    const body = {
      username: credentials.email.trim(),
      password: credentials.password
    };

    return this.http
      .post<IamSignInResponse>(
        `${this.iamApiUrl}/api/v1/authentication/sign-in`,
        body
      )
      .pipe(
        map(response => {

          if (
            !Number.isInteger(response?.id) ||
            typeof response.name !== 'string' ||
            typeof response.email !== 'string' ||
            typeof response.token !== 'string' ||
            !response.token
          ) {
            throw new Error('INVALID_IAM_RESPONSE');
          }

          if (
            response.role !== UserRole.HOME_OWNER &&
            response.role !== UserRole.IMPLEMENTER
          ) {
            throw new Error('UNSUPPORTED_ROLE');
          }

          return {
            user: {
              id: response.id,
              name: response.name,
              email: response.email,
              role: response.role
            },
            token: response.token
          };

        })
      );

  }

}
