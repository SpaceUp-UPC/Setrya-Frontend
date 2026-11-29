import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom, Observable } from 'rxjs';

import { AuthSessionService } from '../../../../identity-access/application/services/auth-session.service';
import { IotDevice } from '../../../../iot-monitoring/domain/models/iot-api.models';
import { IotMonitoringApiService } from '../../../../iot-monitoring/infrastructure/services/iot-monitoring-api.service';
import { LinkedDevice, Space, SpaceReview } from '../../../domain/models/space';
import { SpaceApiService } from '../../../infrastructure/services/space-api.service';

@Component({
  selector: 'app-space-details-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './space-details-page.html',
  styleUrl: '../../../../../shared/styles/service-page.scss'
})
export class SpaceDetailsPage implements OnInit {
  private readonly api = inject(SpaceApiService);
  private readonly iot = inject(IotMonitoringApiService);
  private readonly session = inject(AuthSessionService);
  private readonly forms = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  readonly space = signal<Space | null>(null);
  readonly devices = signal<IotDevice[]>([]);
  readonly links = signal<LinkedDevice[]>([]);
  readonly reviews = signal<SpaceReview[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly loadError = signal(false);
  readonly sectionErrors = signal({ devices: false, links: false, reviews: false });
  readonly message = signal('');
  readonly linkForm = this.forms.nonNullable.group({
    device: ['', Validators.required],
    type: ['', Validators.required]
  });
  readonly reviewForm = this.forms.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['']
  });
  readonly availableDevices = computed(() => {
    const linked = new Set(this.links().map(link => link.deviceId));
    return this.devices().filter(device => !linked.has(device.id));
  });
  readonly deviceNames = computed(() => new Map(this.devices().map(device => [device.id, device.name])));

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.loadError.set(false);
    const user = this.session.currentUser();
    const id = this.route.snapshot.paramMap.get('spaceId');
    try {
      if (!user || !id) throw new Error('SPACE_NOT_FOUND');
      const spaces = await firstValueFrom(this.api.listByOwner(String(user.id)));
      const space = spaces.find(space => space.id === id);
      if (!space) throw new Error('SPACE_NOT_FOUND');
      this.space.set(space);

      const [devices, links, reviews] = await Promise.allSettled([
        firstValueFrom(this.iot.getDevicesBySpace(id)),
        firstValueFrom(this.api.listLinkedDevices(id)),
        firstValueFrom(this.api.listReviews(id))
      ]);
      this.devices.set(devices.status === 'fulfilled' ? devices.value ?? [] : []);
      this.links.set(links.status === 'fulfilled' ? links.value : []);
      this.reviews.set(reviews.status === 'fulfilled' ? reviews.value : []);
      this.sectionErrors.set({
        devices: devices.status === 'rejected',
        links: links.status === 'rejected',
        reviews: reviews.status === 'rejected'
      });
    } catch {
      this.space.set(null);
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  async linkDevice(): Promise<void> {
    const space = this.space();
    const { device, type } = this.linkForm.getRawValue();
    if (!space || this.sectionErrors().links || !this.availableDevices().some(item => item.id === device) ||
        !type.trim()) return;
    await this.save(this.api.linkDevice(space.id, device, type.trim()), 'spaceManagement.linked', () => this.linkForm.reset());
  }

  async deactivateLink(link: LinkedDevice): Promise<void> {
    const space = this.space();
    if (!space || link.status !== 'active') return;
    await this.save(this.api.deactivateLink(space.id, link.deviceId), 'spaceManagement.linkDeactivated');
  }

  async addReview(): Promise<void> {
    const space = this.space();
    const { rating, comment } = this.reviewForm.getRawValue();
    if (space?.status !== 'active' || this.reviewForm.invalid || !Number.isInteger(rating)) return;
    await this.save(this.api.addReview(space.id, rating, comment.trim()), 'spaceManagement.reviewSaved', () => this.reviewForm.reset());
  }

  private async save(operation: Observable<unknown>, success: string, reset?: () => void): Promise<void> {
    if (this.saving() || this.loading()) return;
    this.saving.set(true);
    this.message.set('');
    try {
      await firstValueFrom(operation);
      reset?.();
      this.message.set(success);
      await this.load();
    } catch {
      this.message.set('spaceManagement.updateError');
    } finally {
      this.saving.set(false);
    }
  }
}
