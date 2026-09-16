import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface BackupItem {
  id: string;
  createdAt: string;
  kind: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  hasPhysicalSnapshot: boolean;
}

export interface RestorePreview {
  schemaVersion: string;
  createdAt: string;
  backupCounts: Record<string, number>;
  currentCounts: Record<string, number>;
}

export interface RestoreResult {
  restoredCounts: Record<string, number>;
  reSeededAdmin: boolean;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class BackupService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<BackupItem[]> {
    return this.http.get<BackupItem[]>('/api/Backup');
  }

  create(kind = 'manual'): Observable<BackupItem> {
    return this.http.post<BackupItem>('/api/Backup', {});
  }

  download(id: string, physical = false): Observable<Blob> {
    return this.http.get(`/api/Backup/${id}/download`, { params: { physical: String(physical) }, responseType: 'blob' });
  }

  export(): Observable<Blob> {
    return this.http.get('/api/Backup/export', { responseType: 'blob' });
  }

  preview(data: string): Observable<RestorePreview> {
    return this.http.post<RestorePreview>('/api/Backup/restore/preview', { data });
  }

  restore(data: string): Observable<RestoreResult> {
    return this.http.post<RestoreResult>('/api/Backup/restore', { data });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/Backup/${id}`);
  }
}
