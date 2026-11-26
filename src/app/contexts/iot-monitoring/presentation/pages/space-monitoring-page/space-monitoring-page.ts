
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';

import { distinctUntilChanged, finalize, forkJoin, map, Subscription, switchMap } from 'rxjs';

import { AuthSessionService } from
  '../../../../identity-access/application/services/auth-session.service';

import { SpaceApiService } from
  '../../../../space-management/infrastructure/services/space-api.service';

import { Space } from
  '../../../../space-management/domain/models/space';
import { ImplementerAssignmentsService } from
  '../../../../space-management/infrastructure/services/implementer-assignments.service';

import { IotMonitoringApiService } from
  '../../../infrastructure/services/iot-monitoring-api.service';

import {
  IotAlert,
  IotDevice,
  IotMonitoringSummary,
  IotReading
} from '../../../domain/models/iot-api.models';

interface MonitoringOverviewData {
  space: Space;
  devices: IotDevice[];
  readings: IotReading[];
  alerts: IotAlert[];
  summary: IotMonitoringSummary;
}

@Component({
  selector: 'app-space-monitoring-page',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './space-monitoring-page.html',
  styleUrl: './space-monitoring-page.scss'
})
export class SpaceMonitoringPage implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly session = inject(AuthSessionService);
  private readonly spaceApi = inject(SpaceApiService);
  private readonly assignments = inject(ImplementerAssignmentsService);
  private readonly iotApi = inject(IotMonitoringApiService);
  private readonly formBuilder = inject(FormBuilder);
  private monitoringRequest?: Subscription;

  readonly overview = signal<MonitoringOverviewData | null>(null);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly isImplementer = this.route.snapshot.data['implementer'] === true;
  readonly savingDevice = signal(false);
  readonly deviceMessage = signal('');
  readonly deviceForm = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    id: ['']
  });
  readonly devicesWithAlerts = computed(() => new Set(
    this.overview()?.alerts.filter(alert => alert.status !== 'closed').map(alert => alert.deviceId)
  ));

  readonly latestTemperature = computed(() =>
    this.overview()?.readings.find(
      reading => reading.metricType === 'temperature'
    ) ?? null
  );

  readonly latestHumidity = computed(() =>
    this.overview()?.readings.find(
      reading => reading.metricType === 'humidity'
    ) ?? null
  );

  readonly activeDevices = computed(() =>
    this.overview()?.devices.filter(
      device => device.active
    ).length ?? 0
  );

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get('spaceId')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      this.deviceForm.reset();
      this.deviceMessage.set('');
      this.loadMonitoring();
    });
  }

  loadMonitoring(): void {
    this.monitoringRequest?.unsubscribe();
    const spaceId = this.route.snapshot.paramMap.get('spaceId');
    const user = this.session.currentUser();

    if (!spaceId || !user) {
      this.error.set(true);
      return;
    }

    this.loading.set(true);
    this.error.set(false);
    this.overview.set(null);

    const space$ = this.isImplementer
      ? this.assignments.get(user.id, spaceId)
      : this.spaceApi.listByOwner(String(user.id)).pipe(map(spaces => spaces.find(item => item.id === spaceId)));

    this.monitoringRequest = space$.pipe(
      switchMap(space => {
        if (!space) throw new Error('SPACE_NOT_FOUND');

        return forkJoin({
          devices: this.iotApi.getDevicesBySpace(spaceId),
          readings: this.iotApi.getReadingsBySpace(spaceId, 50),
          alerts: this.iotApi.getAlertsBySpace(spaceId),
          summary: this.iotApi.getMonitoringSummary(spaceId)
        }).pipe(
          map(result => ({
            space,
            devices: result.devices ?? [],
            readings: result.readings ?? [],
            alerts: result.alerts ?? [],
            summary: result.summary
          }))
        );

      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: result => {
        this.overview.set(result);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      }
    });
  }

  registerDevice(): void {
    const data = this.overview();
    const name = this.deviceForm.controls.name.value.trim();
    const id = this.deviceForm.controls.id.value.trim();
    if (!this.isImplementer || !data || this.savingDevice()) return;
    if (!name) {
      this.deviceMessage.set('implementer.deviceNameRequired');
      return;
    }

    this.savingDevice.set(true);
    this.deviceMessage.set('');
    this.iotApi.registerDevice({ spaceId: data.space.id, name, id: id || undefined }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.savingDevice.set(false))
    ).subscribe({
      next: () => {
        this.deviceForm.reset();
        this.deviceMessage.set('implementer.deviceRegistered');
        this.loadMonitoring();
      },
      error: (error: unknown) => {
        const duplicate = error instanceof HttpErrorResponse && error.status === 409;
        this.deviceMessage.set(duplicate ? 'implementer.deviceDuplicate' : 'implementer.deviceRegisterError');
        this.loadMonitoring();
      }
    });
  }

  changeDeviceStatus(device: IotDevice): void {
    const data = this.overview();
    if (!this.isImplementer || this.savingDevice() || data?.space.id !== device.spaceId) return;

    this.savingDevice.set(true);
    this.deviceMessage.set('');
    this.iotApi.setDeviceActive(device.id, !device.active).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.savingDevice.set(false))
    ).subscribe({
      next: () => this.loadMonitoring(),
      error: () => {
        this.deviceMessage.set('implementer.deviceStatusError');
        this.loadMonitoring();
      }
    });
  }
}
