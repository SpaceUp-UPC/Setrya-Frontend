import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';

import { environment } from '../../../../../../environments/environment';
import { routes } from '../../../../../app.routes';
import { UserRole } from '../../../domain/enums/user-role';
import { AuthRepository } from '../../../domain/repositories/auth.repository';
import { HttpAuthRepository } from '../../../infrastructure/repositories/http-auth.repository';
import { LoginPage } from './login-page';

describe('first-time registration', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: AuthRepository, useClass: HttpAuthRepository }
      ]
    });
  });

  it('offers registration from login and submits one IAM role before returning to sign-in', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/login', LoginPage);
    expect(harness.routeNativeElement?.querySelector('a[href="/register"]')).not.toBeNull();

    const page = await harness.navigateByUrl('/register', LoginPage);
    expect(harness.routeNativeElement?.querySelector('input[autocomplete="new-password"]')).not.toBeNull();
    expect(page.roles).toEqual([UserRole.HOME_OWNER, UserRole.IMPLEMENTER]);

    const router = TestBed.inject(Router);
    const navigating = new Promise<void>(resolve => {
      const subscription = router.events.subscribe(() => {
        if (router.url === '/login?registered=1') {
          subscription.unsubscribe();
          resolve();
        }
      });
    });
    const http = TestBed.inject(HttpTestingController);
    page.registrationForm.setValue({
      name: '  Demo User  ',
      email: 'demo@example.test',
      password: 'demo-password',
      role: UserRole.IMPLEMENTER
    });
    page.register();
    page.register();
    const request = http.expectOne({
      method: 'POST',
      url: environment.iamApiUrl + '/api/v1/authentication/sign-up'
    });
    expect(request.request.body).toEqual({
      username: 'Demo User',
      email: 'demo@example.test',
      password: 'demo-password',
      roles: [UserRole.IMPLEMENTER]
    });
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ id: 23, username: 'demo@example.test', roles: ['IMPLEMENTER'] }, {
      status: 201,
      statusText: 'Created'
    });
    await navigating;
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('[role="status"]')?.textContent).toContain('register.created');
    expect(page.registrationForm.controls.password.value).toBe('');
    http.verify();
  });
});
