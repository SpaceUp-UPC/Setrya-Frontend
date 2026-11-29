import { UserRole } from '../enums/user-role';
import { LoginCredentials } from './login-credentials';

export interface Registration extends LoginCredentials {
  name: string;
  role: UserRole;
}
