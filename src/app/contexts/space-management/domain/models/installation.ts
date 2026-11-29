export type InstallationRequestStatus = 'pending' | 'accepted' | 'rejected';
export type InstallationDecision = 'accept' | 'reject';

export interface CreateInstallationRequest {
  spaceId: string;
  implementerId: number;
  details: string;
}

export interface InstallationRequest extends CreateInstallationRequest {
  id: string;
  clientId: number;
  status: InstallationRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Installation {
  id: string;
  requestId: string;
  spaceId: string;
  details: string;
  installedAt: string;
}

export interface ClientInstallations {
  clientId: number;
  clientUsername?: string;
  installations: Installation[];
}
