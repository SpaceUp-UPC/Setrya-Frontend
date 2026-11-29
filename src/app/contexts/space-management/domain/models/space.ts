export type SpaceStatus =
  | 'active'
  | 'paused'
  | 'unavailable';

export interface SpaceLocation {
  address: string;
  district: string;
  city: string;
}

export interface SpaceDimensions {
  width: number;
  length: number;
}

export interface Space {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  location: SpaceLocation;
  dimensions: SpaceDimensions;
  status: SpaceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SpaceFields {
  name: string;
  description: string;
  location: SpaceLocation;
  dimensions: SpaceDimensions;
}

export interface CreateSpaceRequest extends SpaceFields {
  ownerId: string;
}

export interface LinkedDevice {
  id: string;
  deviceId: string;
  deviceType: string;
  status: 'active' | 'inactive';
}

export interface SpaceReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
}
