import { Component, inject, signal } from '@angular/core';
import { BackupService, BackupItem, RestorePreview, RestoreResult } from '../../core/services/backup.service';
import { NotificationService } from '../../core/services/notification.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-backup',
  standalone: true,
  imports: [ModalComponent, ConfirmDialogComponent, LoadingSpinnerComponent],
  template: `
    <div class="max-w-5xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
        <div class="flex flex-col">
          <div class="flex items-center gap-space-md">
            <span class="inline-flex items-center px-space-md py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption uppercase tracking-wide">
              {{ backups().length }} Backups
            </span>
          </div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface mt-space-xs">Backups</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Cópias de segurança do banco de dados e restauro</p>
        </div>
        <div class="flex flex-col sm:flex-row gap-space-md self-start sm:self-auto">
          <button
            class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-lg bg-secondary-container text-on-secondary-container hover:bg-secondary-container font-headline-sm text-headline-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            type="button"
            (click)="exportar()">
            <span class="material-symbols-outlined text-[19px]">download</span>
            <span>Exportar JSON</span>
          </button>
          <button
            class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
            type="button"
            [disabled]="creating()"
            (click)="criar()">
            @if (creating()) {
              <span class="material-symbols-outlined text-[19px] animate-spin">progress_activity</span>
            } @else {
              <span class="material-symbols-outlined text-[19px]">add</span>
            }
            <span>Criar Backup</span>
          </button>
        </div>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="mt-space-lg flex flex-col gap-space-sm">
          @for (b of backups(); track b.id) {
            <div class="group bg-surface-container-lowest rounded-xl p-space-md shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
              <div class="flex items-center gap-space-md min-w-0">
                <div class="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                  <span class="material-symbols-outlined text-[22px]">database</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="font-headline-sm text-headline-sm text-on-surface truncate">{{ b.fileName }}</span>
                  <span class="font-caption text-caption text-on-surface-variant mt-0.5 flex items-center gap-1">
                    <span>{{ b.kind === 'manual' ? 'Manual' : 'Automático' }}</span>
                    <span class="w-1 h-1 rounded-full bg-outline"></span>
                    <span>{{ formatBytes(b.sizeBytes) }}</span>
                    <span class="w-1 h-1 rounded-full bg-outline"></span>
                    <span>{{ b.createdAt }}</span>
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-space-xs shrink-0 self-end sm:self-auto">
                <button
                  aria-label="Descarregar JSON"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors cursor-pointer"
                  type="button"
                  (click)="descarregar(b, false)"
                  [title]="'Descarregar ' + b.fileName">
                  <span class="material-symbols-outlined text-[19px]">code</span>
                </button>
                <button
                  aria-label="Descarregar snapshot físico"
                  [disabled]="!b.hasPhysicalSnapshot"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  type="button"
                  (click)="descarregar(b, true)"
                  [title]="b.hasPhysicalSnapshot ? 'Descarregar ficheiro .db' : 'Sem snapshot físico'">
                  <span class="material-symbols-outlined text-[19px]">database</span>
                </button>
                <button
                  aria-label="Restaurar"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors cursor-pointer"
                  type="button"
                  (click)="restaurarCandidate.set(b)">
                  <span class="material-symbols-outlined text-[19px]">settings_backup_restore</span>
                </button>
                <button
                  aria-label="Eliminar backup"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container transition-colors cursor-pointer"
                  type="button"
                  (click)="deleteCandidate.set(b)">
                  <span class="material-symbols-outlined text-[19px]">delete</span>
                </button>
              </div>
            </div>
          } @empty {
            <div class="py-12 text-center font-body-md text-body-md text-outline bg-surface-container-lowest rounded-xl shadow-sm">
              Ainda não existem backups.
            </div>
          }
        </div>
      }

      <!-- Restore -->
      @if (restaurarCandidate(); as b) {
        <app-modal (close)="closeRestore(b)">
          <div class="flex flex-col gap-space-md">
            <div class="flex gap-space-md">
              <div class="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container shrink-0">
                <span class="material-symbols-outlined text-[21px]">settings_backup_restore</span>
              </div>
              <div class="flex flex-col gap-space-xs">
                <h2 class="font-headline-sm text-headline-sm text-on-surface">Restaurar backup</h2>
                <p class="font-body-sm text-body-sm text-on-surface-variant">Restauro lógico a partir do ficheiro JSON do backup <strong>{{ b.fileName }}</strong>.</p>
              </div>
            </div>

            <div class="mt-space-sm flex items-center justify-center gap-space-sm">
              <input
                #fileInput
                (change)="onFileSelected($event, b)"
                accept="application/json,.json"
                class="hidden"
                id="backup-file-input"
                type="file" />
              <label
                class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2.5 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container font-headline-sm text-headline-sm shadow-sm transition-all cursor-pointer"
                for="backup-file-input">
                <span class="material-symbols-outlined text-[19px]">upload_file</span>
                <span>Selecionar ficheiro JSON</span>
              </label>
            </div>
          </div>
        </app-modal>
      }

      @if (preview(); as p) {
        <app-modal (close)="preview.set(null)">
          <div class="flex flex-col gap-space-md">
            <div class="flex gap-space-md">
              <div class="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container shrink-0">
                <span class="material-symbols-outlined text-[21px]">fact_check</span>
              </div>
              <div class="flex flex-col gap-space-xs">
                <h2 class="font-headline-sm text-headline-sm text-on-surface">Pré-visualização do restauro</h2>
                <p class="font-body-sm text-body-sm text-on-surface-variant">
                  Backup criado em {{ p.createdAt }} (schema v{{ p.schemaVersion }}). Serão restaurados:
                </p>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
              @for (entry of previewEntries(p); track entry.key) {
                <div class="flex items-center justify-between bg-surface-container-lowest p-space-sm rounded-lg">
                  <span class="font-body-sm text-body-sm text-on-surface">{{ entry.label }}</span>
                  <span class="font-numeric-badge text-numeric-badge text-on-surface-variant">{{ entry.count }}</span>
                </div>
              }
            </div>
            <div class="mt-space-xs flex items-center justify-end gap-space-sm">
              <button
                class="px-space-lg py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container font-headline-sm text-headline-sm shadow-sm transition-colors cursor-pointer"
                type="button"
                (click)="preview.set(null)">
                Cancelar
              </button>
              <button
                class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-md transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
                type="button"
                [disabled]="restoring()"
                (click)="confirmarRestauro()">
                @if (restoring()) {
                  <span class="material-symbols-outlined text-[19px] animate-spin">progress_activity</span>
                } @else {
                  <span class="material-symbols-outlined text-[19px]">restore</span>
                }
                <span>Confirmar Restauro</span>
              </button>
            </div>
          </div>
        </app-modal>
      }

      @if (restoreResult(); as r) {
        <app-modal (close)="restoreResult.set(null)">
          <div class="flex flex-col gap-space-md items-center text-center">
            <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center">
              <span class="material-symbols-outlined text-[24px] text-on-secondary-container">check</span>
            </div>
            <h2 class="font-headline-sm text-headline-sm text-on-surface">Restauro concluído</h2>
            <p class="font-body-md text-body-md text-on-surface-variant">{{ r.message }}</p>
            @if (r.reSeededAdmin) {
              <p class="font-caption text-caption text-on-surface-variant">Foi re-semeada uma conta de administrador.</p>
            }
            <button
              class="inline-flex items-center justify-center gap-space-xs px-space-lg py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container font-headline-sm text-headline-sm shadow-md transition-all cursor-pointer"
              type="button"
              (click)="restoreResult.set(null); load()">
              <span class="material-symbols-outlined text-[19px]">check</span>
              <span>Concluir</span>
            </button>
          </div>
        </app-modal>
      }

      @if (deleteCandidate(); as c) {
        <app-confirm-dialog
          titulo="Eliminar backup"
          mensagem="Tem a certeza que pretende eliminar o backup &quot;{{ c.fileName }}&quot;? Esta ação não pode ser desfeita."
          confirmText="Eliminar"
          (confirm)="confirmDelete(c)"
          (cancel)="deleteCandidate.set(null)" />
      }
    </div>
  `
})
export class BackupComponent {
  private service = inject(BackupService);
  private notify = inject(NotificationService);

  backups = signal<BackupItem[]>([]);
  loading = signal(true);
  creating = signal(false);
  restoring = signal(false);
  deleteCandidate = signal<BackupItem | null>(null);
  restaurarCandidate = signal<BackupItem | null>(null);
  preview = signal<RestorePreview | null>(null);
  restoreResult = signal<RestoreResult | null>(null);
  private pendingRestoreData: string | null = null;

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getAll().subscribe({
      next: (data) => {
        this.backups.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar os backups');
        this.loading.set(false);
      }
    });
  }

  criar() {
    this.creating.set(true);
    this.service.create().subscribe({
      next: (b) => {
        this.creating.set(false);
        this.notify.success(`Backup criado: ${b.fileName}`);
        this.load();
      },
      error: () => {
        this.creating.set(false);
        this.notify.error('Erro ao criar o backup');
      }
    });
  }

  descarregar(b: BackupItem, physical: boolean) {
    this.service.download(b.id, physical).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = b.fileName.replace(/\.json$/, '') + (physical ? '.db' : '.json');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      error: () => this.notify.error('Erro ao descarregar o backup')
    });
  }

  exportar() {
    this.service.export().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      error: () => this.notify.error('Erro ao exportar os dados')
    });
  }

  onFileSelected(event: Event, b: BackupItem) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result).split(',')[1] ?? '';
      this.service.preview(base64).subscribe({
        next: (p) => {
          this.pendingRestoreData = base64;
          this.preview.set(p);
        },
        error: () => this.notify.error('Backup inválido ou erro ao analisar o ficheiro')
      });
    };
    reader.readAsDataURL(file);
  }

  previewEntries(p: RestorePreview): { key: string; label: string; count: number }[] {
    const labels: Record<string, string> = {
      Categorias: 'Categorias',
      Publicacoes: 'Publicações',
      Congregacoes: 'Congregações',
      Assinaturas: 'Assinaturas',
      Movimentos: 'Movimentos',
      PedidosEspeciais: 'Pedidos Especiais',
      ContagensFisicas: 'Contagens Físicas',
      Users: 'Utilizadores',
    };
    return Object.entries(p.backupCounts).map(([key, count]) => ({
      key,
      label: labels[key] ?? key,
      count,
    }));
  }

  closeRestore(b: BackupItem) {
    if (this.restoring()) return;
    this.restaurarCandidate.set(null);
  }

  confirmarRestauro() {
    if (!this.pendingRestoreData) return;
    this.restoring.set(true);
    this.service.restore(this.pendingRestoreData).subscribe({
      next: (r) => {
        this.restoring.set(false);
        this.preview.set(null);
        this.restaurarCandidate.set(null);
        this.pendingRestoreData = null;
        this.restoreResult.set(r);
      },
      error: () => {
        this.restoring.set(false);
        this.notify.error('Erro ao restaurar o backup');
      }
    });
  }

  confirmDelete(b: BackupItem) {
    this.service.delete(b.id).subscribe({
      next: () => {
        this.deleteCandidate.set(null);
        this.notify.success('Backup eliminado');
        this.load();
      },
      error: () => {
        this.deleteCandidate.set(null);
        this.notify.error('Erro ao eliminar o backup');
      }
    });
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB'];
    let v = bytes / 1024;
    for (const u of units) {
      if (v < 1024) return `${v.toFixed(1)} ${u}`;
      v /= 1024;
    }
    return `${v.toFixed(1)} TB`;
  }
}
