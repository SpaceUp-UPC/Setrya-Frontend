export type ReportType = 'INSTALLATION' | 'MAINTENANCE' | 'HOME_HISTORY';
export type ReportFormat = 'PDF' | 'CSV';
export type ReportStatus = 'PENDING' | 'READY' | 'FAILED';

export interface CreateReportRequest {
  type: ReportType;
  spaceId: string;
  periodStart: string;
  periodEnd: string;
  format: ReportFormat;
  requesterId: string;
}

export interface Report extends CreateReportRequest {
  id: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ReportPage {
  items: Report[];
  total: number;
  page: number;
  limit: number;
}
