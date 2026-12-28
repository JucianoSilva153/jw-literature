import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MovimentoService, TipoMovimento, OrigemMovimento } from '../../core/services/movimento.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { CongregacaoService } from '../../core/services/congregacao.service';
import { StockService, StockItem } from '../../core/services/stock.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { todayIso } from '../../shared/utils/date.utils';

type TipoKey = 'Entrada' | 'SaidaPublicador' | 'Transferencia' | 'Cedencia';

interface TipoOption {
  key: TipoKey;
  label: string;
  sub: string;
  icon: string;
}

const TIPOS: TipoOption[] = [
  { key: 'Entrada', label: 'Entrada', sub: 'Remessa ou devolução', icon: 'input' },
  { key: 'SaidaPublicador', label: 'Saída a Publicador', sub: 'Entrega individual direta', icon: 'person_check' },
  { key: 'Transferencia', label: 'Transferir para balcão', sub: 'Depósito → balcão; total não muda', icon: 'swap_horiz' },
  { key: 'Cedencia', label: 'Cedência', sub: 'Outra congregação', icon: 'share_location' },
];

@Component({
  selector: 'app-novo-movimento',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/movimentos" class="hover:text-link transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">swap_vert</span>
          Movimentos
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">Novo Movimento</span>
      </nav>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Novo Movimento</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">Registar uma entrada ou saída de stock.</p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-space-lg">
          <!-- 1. Publicação -->
          <div class="flex flex-col gap-space-xs">
            <div class="flex items-center gap-space-xs">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-caption text-caption font-semibold">
                <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                Stock em armazém: {{ currentStock() }} unid.
              </span>
            </div>
            <label class="block font-headline-sm text-headline-sm text-on-surface">
              Publicação <span class="text-error">*</span>
            </label>
            <div class="relative">
              <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                <span class="material-symbols-outlined text-[20px]">menu_book</span>
              </span>
              <select
                formControlName="publicacaoId"
                class="w-full bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg pl-10 pr-10 py-2.5 outline-none focus:bg-surface-container-lowest transition-colors appearance-none cursor-pointer"
                (change)="onPublicacaoChange()">
                <option value="" disabled>Selecione uma publicação...</option>
                @for (p of publicacoes(); track p.id) {
                  <option [value]="p.id">{{ optionLabel(p) }}</option>
                }
              </select>
              <span class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-outline">
                <span class="material-symbols-outlined text-[20px]">expand_more</span>
              </span>
            </div>
            @if (form.controls.publicacaoId.invalid && form.controls.publicacaoId.touched) {
              <span class="font-caption text-caption text-error">Selecione uma publicação.</span>
            }
          </div>

          <!-- 2. Tipo de Movimento -->
          <div class="space-y-space-xs">
            <label class="block font-headline-sm text-headline-sm text-on-surface">
              Tipo de Movimento <span class="text-error">*</span>
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-space-sm">
              @for (t of tipos; track t.key) {
                <button
                  type="button"
                  (click)="selectTipo(t.key)"
                  class="text-left p-space-md rounded-xl transition-all flex flex-col gap-2 relative"
                  [class.bg-info-container]="form.controls.tipo.value === t.key"
                  [class.bg-surface-container-low]="form.controls.tipo.value !== t.key"
                  [class.hover:bg-surface-container]="form.controls.tipo.value !== t.key">
                  @if (form.controls.tipo.value === t.key) {
                    <div class="absolute top-2.5 right-2.5 text-link">
                      <span class="material-symbols-outlined text-[20px]" style="font-variation-settings:'FILL' 1;">check_circle</span>
                    </div>
                  }
                  <div
                    class="w-8 h-8 rounded-lg flex items-center justify-center"
                    [class.bg-primary]="form.controls.tipo.value === t.key"
                    [class.text-on-primary]="form.controls.tipo.value === t.key"
                    [class.bg-surface-container-highest]="form.controls.tipo.value !== t.key"
                    [class.text-on-surface]="form.controls.tipo.value !== t.key">
                    <span class="material-symbols-outlined text-[20px]">{{ t.icon }}</span>
                  </div>
                  <div>
                    <div class="font-headline-sm text-headline-sm text-on-surface leading-snug">{{ t.label }}</div>
                    <div class="font-caption text-caption text-on-surface-variant">{{ t.sub }}</div>
                  </div>
                </button>
              }
            </div>
            @if (form.controls.tipo.invalid && form.controls.tipo.touched) {
              <span class="font-caption text-caption text-error">Selecione o tipo de movimento.</span>
            }
          </div>

          <!-- 3 & 4. Data & Quantidade -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-space-lg pt-1">
            <div class="space-y-1.5">
              <label class="block font-headline-sm text-headline-sm text-on-surface" for="movement-date">
                Data do Movimento <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                  <span class="material-symbols-outlined text-[18px]">calendar_today</span>
                </span>
                <input
                  id="movement-date"
                  formControlName="data"
                  type="date"
                  class="w-full bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg pl-10 pr-3 py-2 outline-none focus:bg-surface-container-lowest transition-colors" />
              </div>
              <span class="font-caption text-caption text-on-surface-variant">Data em que o exemplar foi entregue fisicamente</span>
            </div>
            <div class="space-y-1.5">
              <label class="block font-headline-sm text-headline-sm text-on-surface">
                Quantidade (Unidades) <span class="text-error">*</span>
              </label>
              <div class="flex items-center gap-space-xs">
                <button
                  aria-label="Diminuir quantidade"
                  class="w-10 h-10 rounded-lg bg-surface-container-high hover:bg-surface-container-highest active:bg-secondary-container text-on-surface flex items-center justify-center transition-colors select-none"
                  type="button"
                  (click)="stepQty(-1)">
                  <span class="material-symbols-outlined text-[20px]">remove</span>
                </button>
                <div class="relative flex-1">
                  <input
                    formControlName="quantidade"
                    id="movement-quantity"
                    class="w-full text-center bg-surface-container-low text-on-surface font-numeric-table text-numeric-table font-semibold rounded-lg py-2 outline-none focus:bg-surface-container-lowest transition-colors"
                    type="number" />
                </div>
                <button
                  aria-label="Aumentar quantidade"
                  class="w-10 h-10 rounded-lg bg-surface-container-high hover:bg-surface-container-highest active:bg-secondary-container text-on-surface flex items-center justify-center transition-colors select-none"
                  type="button"
                  (click)="stepQty(1)">
                  <span class="material-symbols-outlined text-[20px]">add</span>
                </button>
              </div>
              <div class="flex items-center justify-between text-on-surface-variant font-caption text-caption">
                <span>
                  @if (isTransferencia()) {
                    Máximo no depósito:
                    <strong class="text-on-surface font-numeric-badge text-numeric-badge">{{ currentDeposito() }} unid.</strong>
                  } @else if (isSaida()) {
                    Máximo disponível:
                    <strong class="text-on-surface font-numeric-badge text-numeric-badge">{{ maxQuantidade() }} unid.</strong>
                  } @else {
                    Sem limite de entrada
                  }
                </span>
                <span class="font-medium" [class.text-link]="projection().ok" [class.text-error]="!projection().ok">
                  {{ projection().text }}
                </span>
              </div>
            </div>
          </div>

          <!-- 5. Congregação (obrigatória pela API) -->
          <div class="p-space-md rounded-xl bg-surface-container-low space-y-space-md">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-space-xs text-link font-headline-sm text-headline-sm">
                <span class="material-symbols-outlined text-[20px]">apartment</span>
                <span>Congregação</span>
              </div>
              <span class="text-on-surface-variant font-caption text-caption bg-surface-container px-2 py-0.5 rounded">Obrigatória</span>
            </div>
            <div class="space-y-1.5">
              <label class="block font-headline-sm text-headline-sm text-on-surface" for="congregacao">
                Congregação associada <span class="text-error">*</span>
              </label>
              <div class="relative">
                <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                  <span class="material-symbols-outlined text-[18px]">account_balance</span>
                </span>
                <select
                  id="congregacao"
                  formControlName="congregacaoId"
                  class="w-full bg-surface-container-lowest text-on-surface font-body-md text-body-md rounded-lg pl-10 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none cursor-pointer">
                  <option value="" disabled>Selecione uma congregação...</option>
                  @for (c of congregacoes(); track c.id) {
                    <option [value]="c.id">{{ c.nome }}</option>
                  }
                </select>
                <span class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-outline">
                  <span class="material-symbols-outlined text-[20px]">expand_more</span>
                </span>
              </div>
              @if (form.controls.congregacaoId.invalid && form.controls.congregacaoId.touched) {
                <span class="font-caption text-caption text-error">Selecione uma congregação.</span>
              }
            </div>
          </div>

          <!-- 6. Condicional: transferência ou origem da saída -->
          @if (form.controls.tipo.value === 'Transferencia') {
            <div class="p-space-md rounded-xl bg-secondary-container/30 border border-outline-variant/40">
              <div class="flex items-center gap-space-xs text-link font-headline-sm text-headline-sm">
                <span class="material-symbols-outlined text-[20px]">swap_horiz</span>
                <span>Transferência depósito → balcão</span>
              </div>
              <p class="font-caption text-caption text-on-surface-variant mt-1">
                O total mantém-se. Máximo disponível no depósito: <strong>{{ currentDeposito() }} unid.</strong>
              </p>
            </div>
          }

          @if (form.controls.tipo.value === 'SaidaPublicador' || form.controls.tipo.value === 'Cedencia') {
            <div class="p-space-md rounded-xl bg-surface-container-low space-y-space-md transition-all">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-space-xs text-link font-headline-sm text-headline-sm">
                  <span class="material-symbols-outlined text-[20px]">{{ form.controls.tipo.value === 'Cedencia' ? 'share_location' : 'badge' }}</span>
                  <span>{{ form.controls.tipo.value === 'Cedencia' ? 'Dados da Cedência' : 'Dados do Recetor' }}</span>
                </div>
                <span class="text-on-surface-variant font-caption text-caption bg-surface-container px-2 py-0.5 rounded">Obrigatório</span>
              </div>
              @if (form.controls.tipo.value === 'SaidaPublicador') {
              <div class="space-y-1.5">
                <label class="block font-headline-sm text-headline-sm text-on-surface" for="input-publicador">
                  Publicador <span class="text-error">*</span>
                </label>
                <div class="relative">
                  <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                    <span class="material-symbols-outlined text-[18px]">person</span>
                  </span>
                  <input
                    id="input-publicador"
                    formControlName="publicador"
                    class="w-full bg-surface-container-lowest text-on-surface font-body-md text-body-md rounded-lg pl-10 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                    placeholder="Nome do publicador ou servo que recebe a publicação"
                    type="text" />
                </div>
                @if (form.controls.publicador.invalid && form.controls.publicador.touched) {
                  <span class="font-caption text-caption text-error">O nome do publicador é obrigatório para este tipo de saída.</span>
                }
                <p class="font-caption text-caption text-on-surface-variant">Nome do publicador ou servo que recebe a publicação</p>
              </div>
              }
              <div class="space-y-1.5">
                <label class="block font-headline-sm text-headline-sm text-on-surface" for="input-origem">
                  Origem da Saída <span class="text-error">*</span>
                </label>
                <div class="relative">
                  <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-on-surface-variant">
                    <span class="material-symbols-outlined text-[18px]">warehouse</span>
                  </span>
                  <select
                    id="input-origem"
                    formControlName="origem"
                    class="w-full bg-surface-container-lowest text-on-surface font-body-md text-body-md rounded-lg pl-10 pr-10 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all appearance-none cursor-pointer">
                    <option value="" disabled>De onde sai o stock...</option>
                    <option value="Deposito">Depósito</option>
                    <option value="Balcao">Balcão</option>
                  </select>
                  <span class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-outline">
                    <span class="material-symbols-outlined text-[20px]">expand_more</span>
                  </span>
                </div>
                @if (form.controls.origem.invalid && form.controls.origem.touched) {
                  <span class="font-caption text-caption text-error">Indique a origem (Depósito ou Balcão).</span>
                }
              </div>
            </div>
          }

          <!-- 7. Observações -->
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="block font-headline-sm text-headline-sm text-on-surface" for="movement-notes">
                Observações <span class="text-outline font-caption text-caption font-normal">(Opcional)</span>
              </label>
              <span class="font-caption text-caption text-outline">{{ (form.controls.observacoes.value?.length ?? 0) }} / 250</span>
            </div>
            <textarea
              id="movement-notes"
              formControlName="observacoes"
              maxlength="250"
              rows="3"
              class="w-full bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg p-3 outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all resize-none"
              placeholder="Detalhes adicionais, número de guia ou motivo específico..."></textarea>
          </div>

          <!-- 8. Actions -->
          <div class="pt-space-sm space-y-space-md">
            <div class="flex items-center gap-space-sm px-space-md py-space-sm rounded-lg bg-surface-container text-on-surface-variant font-caption text-caption">
              <span class="material-symbols-outlined text-link text-[18px]">sync_alt</span>
              <span>O stock será atualizado imediatamente após guardar este registo.</span>
            </div>
            <div class="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-space-sm">
              <a
                routerLink="/movimentos"
                class="inline-flex items-center justify-center px-space-lg py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-body-md text-body-md font-medium transition-colors text-center">
                Cancelar
              </a>
              <button
                type="submit"
                [disabled]="saving()"
                class="inline-flex items-center justify-center gap-space-xs px-space-xl py-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary font-body-md text-body-md font-semibold transition-all shadow-sm active:scale-[0.99] disabled:opacity-50">
                @if (saving()) {
                  <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                } @else {
                  <span class="material-symbols-outlined text-[18px]">check</span>
                }
                <span>{{ saving() ? 'A guardar...' : 'Guardar Movimento' }}</span>
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `
})
export class NovoMovimentoComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private service = inject(MovimentoService);
  private pubService = inject(PublicacaoService);
  private congService = inject(CongregacaoService);
  private stockService = inject(StockService);
  private notify = inject(NotificationService);

  tipos = TIPOS;

  publicacoes = signal<Publicacao[]>([]);
  congregacoes = signal<{ id: string; nome: string }[]>([]);
  stockMap = signal<Map<string, StockItem>>(new Map());
  loading = signal(true);
  saving = signal(false);

  form = this.fb.group({
    publicacaoId: ['', Validators.required],
    tipo: ['Entrada' as TipoMovimento, Validators.required],
    data: [todayIso(), Validators.required],
    quantidade: [1, [Validators.required, Validators.min(1)]],
    congregacaoId: ['', Validators.required],
    publicador: [''],
    origem: [''],
    observacoes: [''],
  });

  constructor() {
    this.pubService.getAll().subscribe(pubs => {
      this.publicacoes.set(pubs);
      this.stockService.getAll().subscribe(stock => {
        this.stockMap.set(new Map(stock.map(s => [s.publicacaoId, s])));
        this.loading.set(false);
      });
    });
    this.congService.getAll().subscribe(congs => this.congregacoes.set(congs));
    this.form.controls.origem.valueChanges.subscribe(() => this.validateQty());

    // Permite abrir já no tipo certo, p. ex. a partir do stock: ?tipo=Transferencia
    const tipo = this.tipos.find(t => t.key === this.route.snapshot.queryParamMap.get('tipo'));
    if (tipo) this.selectTipo(tipo.key);
  }

  optionLabel(p: Publicacao): string {
    const stock = this.stockMap().get(p.id)?.stockAtual;
    const stockText = stock === undefined ? '' : ` [Stock atual: ${stock} unid.]`;
    const codigo = p.codigo ? `${p.codigo} — ` : '';
    return `${codigo}${p.nome}${stockText}`;
  }

  currentStock(): number {
    const pid = this.form.value.publicacaoId;
    if (!pid) return 0;
    return this.stockMap().get(pid)?.stockAtual ?? 0;
  }

  currentBalcao(): number {
    const pid = this.form.value.publicacaoId;
    if (!pid) return 0;
    return this.stockMap().get(pid)?.saldoBalcao ?? 0;
  }

  currentDeposito(): number {
    const pid = this.form.value.publicacaoId;
    if (!pid) return 0;
    return this.stockMap().get(pid)?.saldoDeposito ?? 0;
  }

  isSaida(): boolean {
    return this.form.value.tipo === 'SaidaPublicador' || this.form.value.tipo === 'Cedencia';
  }

  isTransferencia(): boolean {
    return this.form.value.tipo === 'Transferencia';
  }

  maxQuantidade(): number {
    if (this.isTransferencia())
      return this.currentDeposito();

    if (this.isSaida())
      return this.form.controls.origem.value === 'Balcao'
        ? this.currentBalcao()
        : this.currentDeposito();

    return Infinity;
  }

  selectTipo(t: TipoKey) {
    this.form.controls.tipo.setValue(t);

    if (t === 'SaidaPublicador') {
      this.form.controls.publicador.setValidators([Validators.required]);
      this.form.controls.origem.setValidators([Validators.required]);
    } else if (t === 'Cedencia') {
      this.form.controls.publicador.clearValidators();
      this.form.controls.publicador.setValue('');
      this.form.controls.origem.setValidators([Validators.required]);
    } else if (t === 'Transferencia') {
      this.form.controls.publicador.clearValidators();
      this.form.controls.publicador.setValue('');
      this.form.controls.origem.clearValidators();
      this.form.controls.origem.setValue('Deposito');
    } else {
      this.form.controls.publicador.clearValidators();
      this.form.controls.publicador.setValue('');
      this.form.controls.origem.clearValidators();
      this.form.controls.origem.setValue('');
    }

    this.form.controls.publicador.updateValueAndValidity();
    this.form.controls.origem.updateValueAndValidity();
    this.validateQty();
  }

  stepQty(delta: number) {
    const q = this.form.controls.quantidade;
    const next = (q.value ?? 1) + delta;
    if (next < 1) return;
    const max = this.maxQuantidade();
    if (next > max) return;
    q.setValue(next);
  }

  validateQty() {
    const q = this.form.controls.quantidade;
    const max = this.maxQuantidade();
    q.setValidators([Validators.required, Validators.min(1), Validators.max(max)]);
    if (q.value !== null && q.value > max) q.setValue(max);
    q.updateValueAndValidity();
  }

  onPublicacaoChange() {
    this.validateQty();
  }

  projection(): { text: string; ok: boolean } {
    const q = this.form.value.quantidade ?? 0;
    const stock = this.currentStock();

    if (this.isTransferencia()) {
      const deposito = this.currentDeposito();
      const balcao = this.currentBalcao();
      const left = deposito - q;
      if (left >= 0)
        return { text: `Total: ${stock} unid. · Balcão: ${balcao + q} · Depósito: ${left}`, ok: true };
      return { text: `Aviso: ultrapassa o depósito (${left})`, ok: false };
    }

    if (this.isSaida()) {
      const origem = this.form.controls.origem.value;
      const base = origem === 'Balcao' ? this.currentBalcao() : this.currentDeposito();
      const left = base - q;
      if (left >= 0)
        return {
          text: `Saldo ${origem === 'Balcao' ? 'no balcão' : 'no depósito'}: ${left} unid. · Total: ${stock - q}`,
          ok: true
        };
      return { text: `Aviso: ultrapassa o saldo disponível (${left})`, ok: false };
    }

    return { text: `Saldo resultante: ${stock + q} unid.`, ok: true };
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.value;
    const tipo = v.tipo as TipoMovimento;

    this.service.create({
      data: v.data!,
      tipo,
      publicacaoId: v.publicacaoId!,
      congregacaoId: v.congregacaoId!,
      publicador: tipo === 'SaidaPublicador' ? (v.publicador?.trim() || undefined) : undefined,
      quantidade: v.quantidade!,
      origem: tipo === 'Transferencia'
        ? 'Deposito'
        : ((v.origem as OrigemMovimento) || undefined),
      observacoes: v.observacoes?.trim() || undefined,
    }).subscribe({
      next: () => {
        this.notify.success('Movimento registado com sucesso');
        this.router.navigate(['/movimentos']);
      },
      error: (err) => {
        this.saving.set(false);
        const msg = err?.error?.error;
        this.notify.error(msg ? `Erro: ${msg}` : 'Erro ao guardar o movimento');
      }
    });
  }
}