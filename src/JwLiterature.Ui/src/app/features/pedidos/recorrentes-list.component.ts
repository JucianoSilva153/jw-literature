import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  PedidoService,
  PedidoRecorrente,
  PedidoRecorrenteRequest,
  Periodicidade
} from '../../core/services/pedido.service';
import { PublicacaoService, Publicacao, Formato } from '../../core/services/publicacao.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { formatDateToPT, todayIso } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-recorrentes-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, LoadingSpinnerComponent, ModalComponent, ConfirmDialogComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/pedidos" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">shopping_cart</span>
          Pedidos
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">Recorrências</span>
      </nav>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Pedidos recorrentes</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Sentinela (estudo), Apostila, revistas e outros itens pedidos com periodicidade.
          </p>
        </div>
        <button (click)="abrirCriacao()"
          class="inline-flex items-center gap-space-xs h-10 px-space-lg rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors shadow-sm">
          <span class="material-symbols-outlined text-[18px]">add</span>
          Nova recorrência
        </button>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="flex items-center gap-space-sm mb-space-md">
          <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-caption text-caption">
            {{ ativos() }} ativas
          </span>
          @if (devidos() > 0) {
            <span class="inline-flex items-center gap-1.5 px-space-sm py-0.5 rounded-full bg-error-container text-on-error-container font-caption text-caption font-semibold">
              {{ devidos() }} a gerar
            </span>
          }
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[980px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                <th class="py-space-sm px-space-md font-semibold">Idioma / Formato</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Qtd.</th>
                <th class="py-space-sm px-space-md font-semibold">Periodicidade</th>
                <th class="py-space-sm px-space-md font-semibold">Próximo</th>
                <th class="py-space-sm px-space-md font-semibold text-center">Estado</th>
                <th class="py-space-sm px-space-md"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (r of recorrentes(); track r.id) {
                <tr class="hover:bg-surface-container-low/60 transition-colors" [class.opacity-60]="!r.ativo">
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ r.publicacaoNome }}</span>
                      @if (r.codigo) {
                        <span class="font-caption text-caption text-on-surface-variant">{{ r.codigo }}</span>
                      }
                    </div>
                  </td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">
                    {{ r.idiomaNome }} · {{ formatoLabel(r.formato) }}{{ r.edicao ? ' · ' + r.edicao : '' }}
                  </td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ r.quantidade }}</td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ periodicidadeLabel(r.periodicidade) }}</td>
                  <td class="py-space-sm px-space-md font-numeric-table"
                      [class.text-error]="r.devido">{{ formatDate(r.proximoPedido) }}</td>
                  <td class="py-space-sm px-space-md text-center">
                    @if (r.devido) {
                      <span class="inline-flex items-center px-space-sm py-0.5 rounded-full bg-error-container text-on-error-container font-caption text-caption font-semibold">A gerar</span>
                    } @else if (r.ativo) {
                      <span class="inline-flex items-center px-space-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption">Ativa</span>
                    } @else {
                      <span class="inline-flex items-center px-space-sm py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-caption text-caption">Inativa</span>
                    }
                  </td>
                  <td class="py-space-sm px-space-md">
                    <div class="flex items-center justify-end gap-1">
                      <button (click)="gerar(r)" [disabled]="busy() || !r.ativo"
                        class="inline-flex items-center gap-1 px-space-sm py-1 rounded bg-surface-container hover:bg-primary hover:text-on-primary text-on-surface font-body-sm font-medium transition-colors disabled:opacity-40">
                        <span class="material-symbols-outlined text-[16px]">add_shopping_cart</span>
                        Gerar
                      </button>
                      <button (click)="abrirEdicao(r)"
                        class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors">
                        <span class="material-symbols-outlined text-[18px]">edit</span>
                      </button>
                      <button (click)="alternarAtivo(r)" [disabled]="busy()"
                        class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors"
                        [title]="r.ativo ? 'Desativar' : 'Ativar'">
                        <span class="material-symbols-outlined text-[18px]">{{ r.ativo ? 'toggle_on' : 'toggle_off' }}</span>
                      </button>
                      <button (click)="deleteCandidate.set(r)"
                        class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error transition-colors">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="py-12 text-center font-body-md text-outline">Sem recorrências registadas.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    @if (modalOpen()) {
      <app-modal (closeEvent)="fecharModal()">
        <div class="flex items-center justify-between">
          <h2 class="font-headline-lg text-headline-lg text-on-surface">{{ editingId() ? 'Editar recorrência' : 'Nova recorrência' }}</h2>
          <button (click)="fecharModal()" class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form [formGroup]="form" (ngSubmit)="guardar()" class="flex flex-col gap-space-md">
          <div class="flex flex-col gap-1.5">
            <label class="font-body-sm text-body-sm text-on-surface" for="rec-publicacao">Publicação</label>
            <select id="rec-publicacao" formControlName="publicacaoId"
              class="h-11 px-space-md rounded-lg bg-surface-container-low font-body-md outline-none focus:ring-2 focus:ring-primary/20">
              <option value="">Selecione...</option>
              @for (p of publicacoes(); track p.id) {
                <option [value]="p.id">{{ p.nome }}</option>
              }
            </select>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-idioma">Idioma</label>
              <select id="rec-idioma" formControlName="idiomaId"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-body-md outline-none focus:ring-2 focus:ring-primary/20">
                @for (i of idiomas(); track i.id) {
                  <option [value]="i.id">{{ i.nome }}</option>
                }
              </select>
            </div>
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-formato">Formato</label>
              <select id="rec-formato" formControlName="formato"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-body-md outline-none focus:ring-2 focus:ring-primary/20">
                @for (f of formatos; track f.valor) {
                  <option [value]="f.valor">{{ f.label }}</option>
                }
              </select>
            </div>
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-qtd">Quantidade</label>
              <input id="rec-qtd" type="number" min="1" formControlName="quantidade"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-periodicidade">Periodicidade</label>
              <select id="rec-periodicidade" formControlName="periodicidade"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-body-md outline-none focus:ring-2 focus:ring-primary/20">
                <option value="Mensal">Mensal</option>
                <option value="Bimestral">Bimestral</option>
                <option value="Trimestral">Trimestral</option>
                <option value="Anual">Anual</option>
              </select>
            </div>
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-edicao">Edição</label>
              <input id="rec-edicao" type="text" formControlName="edicao"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-body-md outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label class="font-body-sm text-body-sm text-on-surface" for="rec-proximo">Próximo pedido</label>
              <input id="rec-proximo" type="date" formControlName="proximoPedido"
                class="h-11 px-space-md rounded-lg bg-surface-container-low font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
            </div>
          </div>
          <label class="flex items-center gap-space-sm font-body-sm text-body-sm text-on-surface">
            <input type="checkbox" formControlName="ativo" class="w-4 h-4 accent-[var(--color-primary)]" />
            Ativa
          </label>
          <div class="flex items-center justify-end gap-space-md pt-1">
            <button type="button" (click)="fecharModal()"
              class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-colors">
              Cancelar
            </button>
            <button type="submit" [disabled]="saving()"
              class="h-10 px-space-lg rounded-lg bg-primary text-on-primary font-headline-sm hover:bg-primary-container transition-colors disabled:opacity-50">
              Guardar
            </button>
          </div>
        </form>
      </app-modal>
    }

    @if (deleteCandidate(); as r) {
      <app-confirm-dialog
        titulo="Eliminar recorrência"
        mensagem="Tem a certeza que pretende eliminar esta recorrência? Se já gerou pedidos, apenas pode desativá-la."
        confirmText="Eliminar"
        (confirm)="eliminar(r)"
        (cancel)="deleteCandidate.set(null)" />
    }
  `
})
export class RecorrentesListComponent {
  private service = inject(PedidoService);
  private pubService = inject(PublicacaoService);
  private idiomaService = inject(IdiomaService);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  recorrentes = signal<PedidoRecorrente[]>([]);
  publicacoes = signal<Publicacao[]>([]);
  idiomas = signal<Idioma[]>([]);
  loading = signal(true);
  saving = signal(false);
  busy = signal(false);
  modalOpen = signal(false);
  editingId = signal<string | null>(null);
  deleteCandidate = signal<PedidoRecorrente | null>(null);

  readonly formatos: { valor: Formato; label: string }[] = [
    { valor: 'Regular', label: 'Regular' },
    { valor: 'LetrasGrandes', label: 'Letras grandes' },
    { valor: 'Braille', label: 'Braille' },
    { valor: 'LinguaSinais', label: 'Língua de sinais' },
    { valor: 'Audio', label: 'Áudio' },
    { valor: 'Digital', label: 'Digital' },
  ];

  form = this.fb.group({
    publicacaoId: ['', Validators.required],
    idiomaId: ['', Validators.required],
    formato: ['Regular' as Formato],
    edicao: [''],
    quantidade: [1, [Validators.required, Validators.min(1)]],
    periodicidade: ['Mensal' as Periodicidade],
    proximoPedido: [todayIso()],
    ativo: [true],
  });

  constructor() {
    this.pubService.getAll().subscribe(p => this.publicacoes.set(p));
    this.idiomaService.getAll().subscribe(i => this.idiomas.set(i));
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service.getRecorrentes(true).subscribe({
      next: (data) => {
        this.recorrentes.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as recorrências');
        this.loading.set(false);
      }
    });
  }

  ativos(): number {
    return this.recorrentes().filter(r => r.ativo).length;
  }

  devidos(): number {
    return this.recorrentes().filter(r => r.devido).length;
  }

  abrirCriacao() {
    this.editingId.set(null);
    this.form.reset({
      publicacaoId: '',
      idiomaId: this.idiomas()[0]?.id ?? '',
      formato: 'Regular',
      edicao: '',
      quantidade: 1,
      periodicidade: 'Mensal',
      proximoPedido: todayIso(),
      ativo: true,
    });
    this.modalOpen.set(true);
  }

  abrirEdicao(r: PedidoRecorrente) {
    this.editingId.set(r.id);
    this.form.reset({
      publicacaoId: r.publicacaoId,
      idiomaId: r.idiomaId,
      formato: r.formato,
      edicao: r.edicao ?? '',
      quantidade: r.quantidade,
      periodicidade: r.periodicidade,
      proximoPedido: r.proximoPedido ? r.proximoPedido.substring(0, 10) : '',
      ativo: r.ativo,
    });
    this.modalOpen.set(true);
  }

  fecharModal() {
    if (this.saving()) return;
    this.modalOpen.set(false);
  }

  guardar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.value;
    const payload: PedidoRecorrenteRequest = {
      publicacaoId: v.publicacaoId!,
      idiomaId: v.idiomaId!,
      formato: v.formato as Formato,
      edicao: v.edicao?.trim() || null,
      quantidade: v.quantidade ?? 1,
      periodicidade: v.periodicidade as Periodicidade,
      ativo: v.ativo ?? true,
      proximoPedido: v.proximoPedido || null,
    };

    this.saving.set(true);
    const request = this.editingId()
      ? this.service.updateRecorrente(this.editingId()!, payload)
      : this.service.createRecorrente(payload);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.notify.success(this.editingId() ? 'Recorrência atualizada' : 'Recorrência criada');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar a recorrência');
      }
    });
  }

  gerar(r: PedidoRecorrente) {
    this.busy.set(true);
    this.service.gerarRecorrente(r.id).subscribe({
      next: (pedido) => {
        this.busy.set(false);
        this.notify.success('Pedido gerado');
        this.router.navigate(['/pedidos', pedido.id]);
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao gerar o pedido');
      }
    });
  }

  alternarAtivo(r: PedidoRecorrente) {
    const payload: PedidoRecorrenteRequest = {
      publicacaoId: r.publicacaoId,
      idiomaId: r.idiomaId,
      formato: r.formato,
      edicao: r.edicao,
      quantidade: r.quantidade,
      periodicidade: r.periodicidade,
      ativo: !r.ativo,
      proximoPedido: r.proximoPedido,
      observacoes: r.observacoes,
    };

    this.busy.set(true);
    this.service.updateRecorrente(r.id, payload).subscribe({
      next: () => {
        this.busy.set(false);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao alterar o estado');
      }
    });
  }

  eliminar(r: PedidoRecorrente) {
    this.service.deleteRecorrente(r.id).subscribe({
      next: () => {
        this.notify.success('Recorrência eliminada');
        this.deleteCandidate.set(null);
        this.load();
      },
      error: (err) => {
        this.notify.error(err?.error?.error ?? 'Erro ao eliminar a recorrência');
        this.deleteCandidate.set(null);
      }
    });
  }

  formatoLabel(formato: Formato): string {
    return this.formatos.find(f => f.valor === formato)?.label ?? formato;
  }

  periodicidadeLabel(p: Periodicidade): string {
    return p;
  }

  formatDate(iso: string | null): string {
    return iso ? formatDateToPT(iso) : '—';
  }
}
