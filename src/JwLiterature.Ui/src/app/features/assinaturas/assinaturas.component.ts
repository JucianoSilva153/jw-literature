import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { AssinaturaService, Assinatura } from '../../core/services/assinatura.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-assinaturas',
  standalone: true,
  imports: [ReactiveFormsModule, LoadingSpinnerComponent, ModalComponent, ConfirmDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-space-md mb-space-lg">
        <div class="flex flex-col">
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Assinaturas</h1>
          <p class="font-body-md text-body-md text-on-surface-variant">
            Gestão de subscrições recorrentes de periódicos e remessas programadas
          </p>
        </div>
        <button
          class="inline-flex items-center gap-space-xs px-space-md py-space-sm rounded-lg bg-primary-container text-on-primary-container font-body-sm text-body-sm font-semibold shadow-sm hover:bg-primary hover:text-on-primary transition-all self-start md:self-auto"
          (click)="abrirNova()">
          <span class="material-symbols-outlined text-[18px]">add</span>
          <span>+ Nova Assinatura</span>
        </button>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <!-- KPIs -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-lg">
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-on-surface-variant uppercase font-medium">Total Ativo</span>
              <span class="font-headline-lg text-headline-lg text-on-surface mt-space-xs">{{ totalAtivo() }}</span>
              <span class="font-numeric-badge text-numeric-badge text-primary mt-space-xs">{{ assinaturas().length }} subscrições</span>
            </div>
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[22px]">auto_stories</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-on-surface-variant uppercase font-medium">Exemplares / Remessa</span>
              <span class="font-headline-lg text-headline-lg text-on-surface mt-space-xs">{{ totalExemplares() }}</span>
              <span class="font-numeric-badge text-numeric-badge text-on-surface-variant mt-space-xs">quantidade mensal</span>
            </div>
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
              <span class="material-symbols-outlined text-[22px]">import_contacts</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-on-surface-variant uppercase font-medium">Periódicos Assinados</span>
              <span class="font-headline-lg text-headline-lg text-on-surface mt-space-xs">{{ periodicosAssinados() }}</span>
              <span class="font-numeric-badge text-numeric-badge text-on-surface-variant mt-space-xs">títulos distintos</span>
            </div>
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-tertiary">
              <span class="material-symbols-outlined text-[22px]">article</span>
            </div>
          </div>
          <div class="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex items-center justify-between">
            <div class="flex flex-col">
              <span class="font-caption text-caption text-on-surface-variant uppercase font-medium">Média por Periódico</span>
              <span class="font-headline-lg text-headline-lg text-on-surface mt-space-xs">{{ mediaPorPeriodico() }}</span>
              <span class="font-numeric-badge text-numeric-badge text-on-surface-variant mt-space-xs">exemplares/mês</span>
            </div>
            <div class="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[22px]">donut_small</span>
            </div>
          </div>
        </div>

        <!-- Filters -->
        <div class="bg-surface-container-lowest rounded-xl shadow-sm mb-space-md p-space-sm flex flex-col md:flex-row items-center justify-between gap-space-sm">
          <div class="flex items-center gap-space-sm w-full md:w-auto">
            <div class="flex items-center gap-space-xs bg-surface-container-low px-space-md py-space-xs rounded-lg w-full md:w-80">
              <span class="material-symbols-outlined text-outline text-[18px]">search</span>
              <input
                [formControl]="searchControl"
                class="bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none w-full"
                placeholder="Filtrar por nome do periódico..."
                type="text" />
            </div>
            <div class="flex items-center gap-space-xs bg-surface-container-low px-space-md py-space-xs rounded-lg">
              <span class="material-symbols-outlined text-outline text-[18px]">filter_list</span>
              <select [formControl]="periodicoControl" class="bg-transparent font-body-sm text-body-sm text-on-surface outline-none cursor-pointer">
                <option value="">Todos os Periódicos</option>
                @for (nome of nomesPeriodicos(); track nome) {
                  <option [value]="nome">{{ nome }}</option>
                }
              </select>
            </div>
          </div>
          <div class="flex items-center gap-space-xs text-on-surface-variant font-caption text-caption">
            <span>A mostrar <strong class="text-on-surface font-semibold">{{ filtered().length }}</strong> de {{ assinaturas().length }} registos</span>
          </div>
        </div>

        <!-- Table -->
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden mb-space-xl">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-surface-container-low">
                  <th class="py-space-sm px-space-md font-table-header text-table-header text-on-surface-variant uppercase tracking-wider">Publicação</th>
                  <th class="py-space-sm px-space-md font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-right">Quantidade</th>
                  <th class="py-space-sm px-space-md font-table-header text-table-header text-on-surface-variant uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container-low font-body-sm text-body-sm">
                @for (a of filtered(); track a.id) {
                  <tr class="hover:bg-surface-container transition-colors">
                    <td class="py-space-sm px-space-md text-on-surface font-medium">
                      <div class="flex items-center gap-space-sm">
                        <span class="w-2 h-2 rounded-full bg-primary"></span>
                        <span>{{ a.publicacaoNome }}</span>
                      </div>
                    </td>
                    <td class="py-space-sm px-space-md font-numeric-table text-numeric-table text-on-surface text-right">
                      {{ a.quantidade }} <span class="text-on-surface-variant text-[12px] font-normal">exemplar{{ a.quantidade === 1 ? '' : 'es' }}/remessa</span>
                    </td>
                    <td class="py-space-sm px-space-md text-right">
                      <div class="inline-flex items-center justify-end gap-space-xs">
                        <button
                          class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
                          title="Editar"
                          (click)="abrirEdicao(a)">
                          <span class="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-error-container hover:text-error transition-colors"
                          title="Apagar"
                          (click)="pedirEliminacao(a)">
                          <span class="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="px-4 py-12 text-center">
                      <div class="flex flex-col items-center gap-1 text-on-surface-variant">
                        <span class="material-symbols-outlined text-[32px] text-outline">auto_stories</span>
                        <span class="font-body-md text-body-md">Sem assinaturas registadas.</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Modal Nova/Editar Assinatura -->
      @if (modalAberto()) {
        <app-modal (closeEvent)="fecharModal()">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-space-xs">
              <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span class="material-symbols-outlined text-[18px]">auto_stories</span>
              </div>
              <h2 class="font-headline-md text-headline-md text-on-surface">
                {{ editandoId() ? 'Editar Assinatura' : 'Nova Assinatura' }}
              </h2>
            </div>
            <button class="text-on-surface-variant hover:text-on-surface p-1 rounded-lg" (click)="fecharModal()">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="guardar()" class="flex flex-col gap-space-md">
            <div class="flex flex-col gap-1">
              <label class="font-caption text-caption font-semibold text-on-surface uppercase" for="select-publicacao">Periódico</label>
              <select
                formControlName="publicacaoId"
                id="select-publicacao"
                class="px-space-md py-2 bg-surface-container-low rounded-lg font-body-sm text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer">
                <option value="" disabled>Selecione um periódico...</option>
                @for (p of periodicos(); track p.id) {
                  <option [value]="p.id">{{ p.nome }}</option>
                }
              </select>
              @if (form.controls.publicacaoId.touched && form.controls.publicacaoId.invalid) {
                <span class="font-caption text-caption text-error">Selecione o periódico.</span>
              }
            </div>
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between">
                <label class="font-caption text-caption font-semibold text-on-surface uppercase" for="input-quantidade">Quantidade</label>
                <span class="font-caption text-caption text-on-surface-variant">Exemplares por remessa</span>
              </div>
              <div class="flex items-center gap-space-xs">
                <button type="button" class="w-9 h-9 rounded-lg bg-surface-container-high hover:bg-surface-container-highest flex items-center justify-center select-none" (click)="stepQty(-1)">
                  <span class="material-symbols-outlined text-[18px]">remove</span>
                </button>
                <input
                  formControlName="quantidade"
                  id="input-quantidade"
                  type="number"
                  class="flex-1 text-center bg-surface-container-low rounded-lg py-2 px-space-md font-numeric-table text-numeric-table text-on-surface outline-none focus:ring-2 focus:ring-primary/20" />
                <button type="button" class="w-9 h-9 rounded-lg bg-surface-container-high hover:bg-surface-container-highest flex items-center justify-center select-none" (click)="stepQty(1)">
                  <span class="material-symbols-outlined text-[18px]">add</span>
                </button>
              </div>
              @if (form.controls.quantidade.touched && form.controls.quantidade.invalid) {
                <span class="font-caption text-caption text-error">A quantidade mínima é 1.</span>
              }
            </div>
            <div class="flex items-center justify-end gap-space-sm pt-space-xs mt-space-sm">
              <button
                class="px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container font-body-md text-body-md font-medium"
                type="button"
                (click)="fecharModal()">
                Cancelar
              </button>
              <button
                class="px-space-lg py-space-sm rounded-lg bg-primary text-on-primary hover:bg-primary-container font-body-md text-body-md font-semibold shadow-sm disabled:opacity-50"
                type="submit"
                [disabled]="saving()">
                {{ saving() ? 'A guardar...' : 'Guardar' }}
              </button>
            </div>
          </form>
        </app-modal>
      }

      @if (confirmId() !== null) {
        <app-confirm-dialog
          titulo="Eliminar assinatura"
          mensagem="Tem a certeza que pretende eliminar esta assinatura? As remessas futuras deixarão de ser contabilizadas."
          confirmText="Eliminar"
          (confirmClicked)="confirmarEliminacao()"
          (cancelClicked)="cancelEliminacao()" />
      }
    </div>
  `
})
export class AssinaturasComponent {
  private fb = inject(FormBuilder);
  private service = inject(AssinaturaService);
  private pubService = inject(PublicacaoService);
  private notify = inject(NotificationService);

  assinaturas = signal<Assinatura[]>([]);
  periodicos = signal<Publicacao[]>([]);
  loading = signal(true);
  saving = signal(false);
  modalAberto = signal(false);
  editandoId = signal<string | null>(null);

  searchControl = new FormControl('');
  periodicoControl = new FormControl('');

  confirmId = signal<string | null>(null);
  deleteTarget = signal<Assinatura | null>(null);

  form = this.fb.group({
    publicacaoId: ['', Validators.required],
    quantidade: [1, [Validators.required, Validators.min(1)]],
  });

  constructor() {
    this.load();
    this.pubService.getAll().subscribe(pubs => {
      this.periodicos.set(pubs.filter(p => p.ehPeriodico));
    });
  }

  load() {
    this.service.getAll().subscribe({
      next: (data) => {
        this.assinaturas.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as assinaturas');
        this.loading.set(false);
      }
    });
  }

  nomesPeriodicos(): string[] {
    return [...new Set(this.assinaturas().map(a => a.publicacaoNome))].sort();
  }

  totalAtivo(): number {
    return this.assinaturas().reduce((acc, a) => acc + a.quantidade, 0);
  }

  totalExemplares(): number {
    return this.totalAtivo();
  }

  periodicosAssinados(): number {
    return new Set(this.assinaturas().map(a => a.publicacaoId)).size;
  }

  mediaPorPeriodico(): string {
    const count = this.periodicosAssinados();
    if (count === 0) return '0';
    return (this.totalAtivo() / count).toFixed(1).replace('.', ',');
  }

  filtered(): Assinatura[] {
    const termo = (this.searchControl.value ?? '').toLowerCase().trim();
    const nome = this.periodicoControl.value;
    return this.assinaturas().filter(a => {
      if (nome && a.publicacaoNome !== nome) return false;
      if (termo && !a.publicacaoNome.toLowerCase().includes(termo)) return false;
      return true;
    });
  }

  stepQty(delta: number) {
    const q = this.form.controls.quantidade;
    const next = (q.value ?? 1) + delta;
    if (next < 1) return;
    q.setValue(next);
  }

  abrirNova() {
    this.editandoId.set(null);
    this.form.reset({ publicacaoId: '', quantidade: 1 });
    this.modalAberto.set(true);
  }

  abrirEdicao(a: Assinatura) {
    this.editandoId.set(a.id);
    this.form.reset({ publicacaoId: a.publicacaoId, quantidade: a.quantidade });
    this.modalAberto.set(true);
  }

  fecharModal() {
    this.modalAberto.set(false);
    this.editandoId.set(null);
  }

  guardar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.value;
    const payload = { publicacaoId: v.publicacaoId!, quantidade: v.quantidade! };
    this.saving.set(true);
    const op = this.editandoId()
      ? this.service.update(this.editandoId()!, payload)
      : this.service.create(payload);
    op.subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success(this.editandoId() ? 'Assinatura atualizada' : 'Assinatura criada');
        this.fecharModal();
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar a assinatura');
      }
    });
  }

  pedirEliminacao(a: Assinatura) {
    this.deleteTarget.set(a);
    this.confirmId.set(a.id);
  }

  confirmarEliminacao() {
    const alvo = this.deleteTarget();
    if (!alvo) return;
    this.service.delete(alvo.id).subscribe({
      next: () => {
        this.notify.success('Assinatura eliminada');
        this.confirmId.set(null);
        this.deleteTarget.set(null);
        this.load();
      },
      error: () => {
        this.notify.error('Erro ao eliminar a assinatura');
        this.confirmId.set(null);
        this.deleteTarget.set(null);
      }
    });
  }

  cancelEliminacao() {
    this.confirmId.set(null);
    this.deleteTarget.set(null);
  }
}