import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

import { defer, map, Observable, switchMap, throwError } from 'rxjs';

import { environment } from
  '../../../../../environments/environment';
import { AuthSessionService } from '../../../identity-access/application/services/auth-session.service';
import {
  ClientInstallations,
  CreateInstallationRequest,
  InstallationDecision,
  InstallationRequest
} from '../../domain/models/installation';

import {
  Space,
  CreateSpaceRequest,
  LinkedDevice,
  SpaceFields,
  SpaceReview
} from '../../domain/models/space';

@Injectable({
  providedIn: 'root'
})
export class SpaceApiService {

  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);

  private readonly baseUrl =
    environment.spaceManagementApiUrl.replace(/\/+$/, '');

  listByOwner(ownerId: string): Observable<Space[]> {

    if (!this.baseUrl) {
      return throwError(
        () => new Error('SPACE_API_NOT_CONFIGURED')
      );
    }

    return this.http
      .get<Space[] | null>(
        `${this.baseUrl}/owners/${encodeURIComponent(ownerId)}/spaces`,
        { headers: this.headers() }
      )
      .pipe(
        map(spaces => spaces ?? [])
      );
  }

  createSpace(
    request: CreateSpaceRequest
  ): Observable<Space> {

    if (!this.baseUrl) {
      return throwError(
        () => new Error('SPACE_API_NOT_CONFIGURED')
      );
    }

    return this.http.post<Space>(
      `${this.baseUrl}/spaces`,
      request,
      { headers: this.headers() }
    );
  }

  getSpace(id: string): Observable<Space> {
    if (!this.baseUrl) {
      return throwError(() => new Error('SPACE_API_NOT_CONFIGURED'));
    }

    return this.http.get<Space>(`${this.baseUrl}/spaces/${encodeURIComponent(id)}`, {
      headers: this.headers()
    });
  }

  getAssignedSpace(id: string): Observable<Space> {
    return this.listInstallations().pipe(switchMap(clients => {
      const assigned = clients.some(client => client.installations.some(item => item.spaceId === id));
      if (!assigned) return throwError(() => new Error('SPACE_NOT_ASSIGNED'));
      return this.getSpace(id);
    }));
  }

  updateSpace(id: string, fields: SpaceFields): Observable<Space> {
    return defer(() => this.http.put<Space>(this.url(this.spacePath(id)), fields, {
      headers: this.headers()
    }));
  }

  pauseSpace(id: string): Observable<void> {
    return defer(() => this.http.patch<void>(this.url(this.spacePath(id) + '/pause'), null, {
      headers: this.headers()
    }));
  }

  publishSpace(id: string): Observable<void> {
    return defer(() => this.http.patch<void>(this.url(this.spacePath(id) + '/availability'), { active: true }, {
      headers: this.headers()
    }));
  }

  deactivateSpace(id: string): Observable<void> {
    return defer(() => this.http.delete<void>(this.url(this.spacePath(id)), { headers: this.headers() }));
  }

  listLinkedDevices(id: string): Observable<LinkedDevice[]> {
    return this.list<LinkedDevice>(this.spacePath(id) + '/devices');
  }

  linkDevice(id: string, deviceId: string, deviceType: string): Observable<LinkedDevice> {
    return defer(() => this.http.post<LinkedDevice>(
      this.url(this.spacePath(id) + '/devices'), { deviceId, deviceType }, { headers: this.headers() }
    ));
  }

  deactivateLink(id: string, deviceId: string): Observable<void> {
    return defer(() => this.http.patch<void>(
      this.url(this.spacePath(id) + `/devices/${encodeURIComponent(deviceId)}/deactivate`),
      null,
      { headers: this.headers() }
    ));
  }

  listReviews(id: string): Observable<SpaceReview[]> {
    return this.list<SpaceReview>(this.spacePath(id) + '/reviews');
  }

  addReview(id: string, rating: number, comment: string): Observable<SpaceReview> {
    return defer(() => this.http.post<SpaceReview>(
      this.url(this.spacePath(id) + '/reviews'), { rating, comment }, { headers: this.headers() }
    ));
  }

  listInstallations(): Observable<ClientInstallations[]> {
    return this.list<ClientInstallations>('/implementers/me/installations');
  }

  listOwnerRequests(): Observable<InstallationRequest[]> {
    return this.list<InstallationRequest>('/owners/me/installation-requests');
  }

  listImplementerRequests(): Observable<InstallationRequest[]> {
    return this.list<InstallationRequest>('/implementers/me/installation-requests');
  }

  createInstallationRequest(request: CreateInstallationRequest): Observable<InstallationRequest> {
    return defer(() => this.http.post<InstallationRequest>(this.url('/installation-requests'), request, {
      headers: this.headers()
    }));
  }

  decideInstallationRequest(id: string, decision: InstallationDecision): Observable<InstallationRequest> {
    return defer(() => this.http.patch<InstallationRequest>(
      this.url(`/installation-requests/${encodeURIComponent(id)}/decision`),
      { decision },
      { headers: this.headers() }
    ));
  }

  private list<T>(path: string): Observable<T[]> {
    return defer(() => this.http.get<T[] | null>(this.url(path), {
      headers: this.headers()
    })).pipe(map(items => items ?? []));
  }

  private url(path: string): string {
    if (!this.baseUrl) throw new Error('SPACE_API_NOT_CONFIGURED');
    return this.baseUrl + path;
  }

  private spacePath(id: string): string {
    return `/spaces/${encodeURIComponent(id)}`;
  }

  private headers(): HttpHeaders {
    const token = this.session.accessToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
