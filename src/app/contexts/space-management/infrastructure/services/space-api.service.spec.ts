import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import { AuthSessionService } from '../../../identity-access/application/services/auth-session.service';
import { ImplementerDirectoryService } from '../../../identity-access/infrastructure/repositories/implementer-directory.service';
import { SpaceApiService } from './space-api.service';

describe('installation API integration', () => {
  const base = environment.spaceManagementApiUrl;
  let http: HttpTestingController;
  let spaceApi: SpaceApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSessionService, useValue: { accessToken: () => 'iam-test-token' } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    spaceApi = TestBed.inject(SpaceApiService);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  it('uses the bearer token for the owner projects and creates a request with the selected IAM user', async () => {
    const directory = firstValueFrom(TestBed.inject(ImplementerDirectoryService).list());
    const users = http.expectOne(environment.iamApiUrl + '/api/v1/users');
    expect(users.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
    users.flush([
      { id: 2, username: 'owner@example.test', roles: ['HOME_OWNER'] },
      { id: 3, username: 'implementer@example.test', roles: ['IMPLEMENTER'] }
    ]);
    expect(await directory).toEqual([{ id: 3, username: 'implementer@example.test' }]);

    const spaces = firstValueFrom(spaceApi.listByOwner('2'));
    const owner = http.expectOne(base + '/owners/2/spaces');
    expect(owner.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
    owner.flush([]);
    await spaces;

    const body = { spaceId: 'space-id', implementerId: 3, details: '' };
    const create = firstValueFrom(spaceApi.createInstallationRequest(body));
    const request = http.expectOne({ method: 'POST', url: base + '/installation-requests' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
    expect(request.request.body).toEqual(body);
    request.flush({ ...body, id: 'request-id', status: 'pending' });
    expect((await create).status).toBe('pending');
  });

  it('sends explicit decisions to the installation request', async () => {
    for (const [decision, status] of [['accept', 'accepted'], ['reject', 'rejected']] as const) {
      const response = firstValueFrom(spaceApi.decideInstallationRequest('request-id', decision));
      const request = http.expectOne({
        method: 'PATCH', url: base + '/installation-requests/request-id/decision'
      });
      expect(request.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
      expect(request.request.body).toEqual({ decision });
      request.flush({ id: 'request-id', status });
      expect((await response).status).toBe(status);
    }
  });

  it('fetches monitoring metadata only after verifying that the server assigned the space', async () => {
    const assignmentPath = base + '/implementers/me/installations';
    const missing = firstValueFrom(spaceApi.getAssignedSpace('another-space'));
    http.expectOne(assignmentPath).flush([]);
    await expect(missing).rejects.toThrow('SPACE_NOT_ASSIGNED');
    http.expectNone(base + '/spaces/another-space');

    const assigned = firstValueFrom(spaceApi.getAssignedSpace('space-id'));
    const installation = http.expectOne(assignmentPath);
    expect(installation.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
    installation.flush([{ clientId: 2, installations: [{ id: 'installation-id', spaceId: 'space-id' }] }]);
    http.expectOne(base + '/spaces/space-id').flush({ id: 'space-id', name: 'Demo' });
    expect((await assigned).name).toBe('Demo');
  });
  it('deactivates the link by IoT device ID and publishes availability explicitly', async () => {
    const link = firstValueFrom(spaceApi.deactivateLink('space-id', 'node 01'));
    const unlink = http.expectOne({
      method: 'PATCH',
      url: base + '/spaces/space-id/devices/node%2001/deactivate'
    });
    expect(unlink.request.headers.get('Authorization')).toBe('Bearer iam-test-token');
    unlink.flush(null, { status: 204, statusText: 'No Content' });
    await link;

    const publishing = firstValueFrom(spaceApi.publishSpace('space-id'));
    const publish = http.expectOne({ method: 'PATCH', url: base + '/spaces/space-id/availability' });
    expect(publish.request.body).toEqual({ active: true });
    publish.flush(null, { status: 204, statusText: 'No Content' });
    await publishing;
  });
});
