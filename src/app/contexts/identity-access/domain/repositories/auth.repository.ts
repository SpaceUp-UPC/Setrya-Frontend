import { Observable } from 'rxjs';

import { LoginCredentials } from '../models/login-credentials';
import { AuthenticatedSession } from '../models/authenticated-session';
import { Registration } from '../models/registration';

export abstract class AuthRepository {

  abstract login(
    credentials: LoginCredentials
  ): Observable<AuthenticatedSession>;

  abstract register(registration: Registration): Observable<void>;

}
