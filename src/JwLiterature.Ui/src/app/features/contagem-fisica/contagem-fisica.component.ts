import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContagemService, ContagemFisica } from '../../core/services/contagem.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { CongregacaoService, Congregacao } from '../../core/services/congregacao.service';
import { StockService, StockItem } from '../../core/services/stock.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT, todayIso } from '../../shared/utils/date.utils';

const POR_PAGINA = 5;

@Component({
  selector: 'app-contagem-fisica',
  standalone: true,
  imports: [ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col gap-space-xs mb-space-lg">
        <div class="flex items-center gap-space-xs">
          <span class="font-numeric-badge text-numeric-badge text-primary bg-primary-fixed/40 px-space-sm py-space-xs rounded-full uppercase tracking-wider">Auditoria Periódica</span>
          <span class="font-caption text-caption text-outline">Registo M-104</span>
        </div>
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-space-sm">
          <div>
            <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Contagem Física</h1>
            <p class="font-body-md text-body-md text-on-surface-variant">
              Registo de reconciliação de inventário físico periódico e cálculo imediato de discrepâncias de armazém.
            </p>
          </div>
          <div class="flex items-center gap-space-sm">
            <button
              class="h-9 px-space-md bg-surface-container-lowest text-on-surface shadow-sm rounded-lg font-body-sm text-body-sm font-medium hover:bg-surface-container-high transition-colors flex items-center gap-space-xs disabled:opacity-50 disabled:cursor-not-allowed"
              type="button"
              disabled
              title="Exportação de folha de contagem em branco">
              <span class="material-symbols-outlined text-[18px] text-outline">file_download</span>
              Exportar Folha Vazia
            </button>
          </div>
        </div>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg mb-space-xl">
          <div class="flex flex-col lg:flex-row gap-space-lg items-stretch">
            <div class="flex-1 flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between pb-space-sm mb-space-md">
                  <div class="flex items-center gap-space-xs">
                    <span class="material-symbols-outlined text-primary text-[20px]">fact_check</span>
                    <span class="font-headline-sm text-headline-sm text-on-surface font-semibold">Nova Aferição em Tempo Real</span>
                  </div>
                  <span class="font-caption text-caption text-on-surface-variant bg-surface-container px-space-sm py-space-xs rounded-md">Modo de Verificação Rápida</span>
                </div>
                <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-space-md">
                  <div>
                    <label class="block font-caption text-caption uppercase text-on-surface-variant mb-space-xs font-semibold" for="select-pub">
                      Publicação <span class="text-error">*</span>
                    </label>
                    <div class="relative">
                      <select
                        formControlName="publicacaoId"
                        id="select-pub"
                        class="w-full h-10 px-space-md pr-10 bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg appearance-none outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer font-medium">
                        <option value="" disabled>Selecione a publicação a conferir...</option>
                        @for (p of publicacoes(); track p.id) {
                          <option [value]="p.id">{{ nomeComStock(p) }}</option>
                        }
                      </select>
                      <span class="material-symbols-outlined absolute right-space-md top-2.5 pointer-events-none text-outline text-[20px]">expand_more</span>
                    </div>
                    @if (form.controls.publicacaoId.touched && form.controls.publicacaoId.invalid) {
                      <span class="font-caption text-caption text-error">Selecione a publicação.</span>
                    }
                  </div>
                  <div>
                    <label class="block font-caption text-caption uppercase text-on-surface-variant mb-space-xs font-semibold" for="select-cong">
                      Congregação <span class="text-error">*</span>
                    </label>
                    <div class="relative">
                      <select
                        formControlName="congregacaoId"
                        id="select-cong"
                        class="w-full h-10 px-space-md pr-10 bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg appearance-none outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer font-medium">
                        <option value="" disabled>Selecione a congregação...</option>
                        @for (c of congregacoes(); track c.id) {
                          <option [value]="c.id">{{ c.nome }}</option>
                        }
                      </select>
                      <span class="material-symbols-outlined absolute right-space-md top-2.5 pointer-events-none text-outline text-[20px]">expand_more</span>
                    </div>
                    @if (form.controls.congregacaoId.touched && form.controls.congregacaoId.invalid) {
                      <span class="font-caption text-caption text-error">Selecione a congregação.</span>
                    }
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                    <div>
                      <label class="block font-caption text-caption uppercase text-on-surface-variant mb-space-xs font-semibold" for="qtd-balcao">
                        Quantidade no Balcão <span class="text-error">*</span>
                      </label>
                      <div class="flex items-center h-10 bg-surface-container-low rounded-lg p-space-xs">
                        <button
                          class="w-8 h-8 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface transition-all select-none"
                          type="button"
                          (click)="stepQty('balcao', -1)">
                          <span class="material-symbols-outlined text-[18px]">remove</span>
                        </button>
                        <input
                          formControlName="quantidadeBalcao"
                          id="qtd-balcao"
                          type="number"
                          min="0"
                          class="w-full bg-transparent text-center font-numeric-table text-numeric-table font-semibold text-on-surface outline-none" />
                        <button
                          class="w-8 h-8 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface transition-all select-none"
                          type="button"
                          (click)="stepQty('balcao', 1)">
                          <span class="material-symbols-outlined text-[18px]">add</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label class="block font-caption text-caption uppercase text-on-surface-variant mb-space-xs font-semibold" for="qtd-deposito">
                        Quantidade no Depósito <span class="text-error">*</span>
                      </label>
                      <div class="flex items-center h-10 bg-surface-container-low rounded-lg p-space-xs">
                        <button
                          class="w-8 h-8 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface transition-all select-none"
                          type="button"
                          (click)="stepQty('deposito', -1)">
                          <span class="material-symbols-outlined text-[18px]">remove</span>
                        </button>
                        <input
                          formControlName="quantidadeDeposito"
                          id="qtd-deposito"
                          type="number"
                          min="0"
                          class="w-full bg-transparent text-center font-numeric-table text-numeric-table font-semibold text-on-surface outline-none" />
                        <button
                          class="w-8 h-8 flex items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface transition-all select-none"
                          type="button"
                          (click)="stepQty('deposito', 1)">
                          <span class="material-symbols-outlined text-[18px]">add</span>
                        </button>
                      </div>
                    </div>
                    <div class="sm:col-span-2 flex items-center justify-between font-caption text-caption text-on-surface-variant">
                      <span>Total contado: <strong class="text-on-surface">{{ quantidadeContada() }} unid.</strong></span>
                      <span>Calculado: <strong class="text-on-surface">{{ stockCalculado() }} unid.</strong></span>
                    </div>
                    <div class="sm:col-span-2">
                      <label class="block font-caption text-caption uppercase text-on-surface-variant mb-space-xs font-semibold" for="data-contagem">
                        Data da Contagem
                      </label>
                      <div class="flex items-center h-10 px-space-md bg-surface-container-low rounded-lg gap-space-sm">
                        <span class="material-symbols-outlined text-[18px] text-outline">calendar_today</span>
                        <input
                          formControlName="data"
                          id="data-contagem"
                          type="date"
                          class="w-full bg-transparent text-on-surface font-numeric-table text-numeric-table outline-none" />
                      </div>
                    </div>
                  </div>
                  @if (selecionada()) {
                    <div class="pt-space-xs flex flex-wrap gap-space-sm">
                      <span class="inline-flex items-center gap-1 font-caption text-caption text-on-surface-variant bg-surface-container px-space-sm py-space-xs rounded-md">
                        <span class="material-symbols-outlined text-[14px] text-primary">timeline</span>
                        Última contagem: {{ ultimaContagemTexto() }}
                      </span>
                    </div>
                  }
                  <div class="pt-space-xs">
                    <button
                      class="w-full sm:w-auto h-10 px-space-xl bg-primary text-on-primary font-body-md text-body-md font-semibold rounded-lg hover:bg-on-secondary-container active:scale-[0.99] transition-all flex items-center justify-center gap-space-xs shadow-sm disabled:opacity-50"
                      type="submit"
                      [disabled]="saving()">
                      @if (saving()) {
                        <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                      } @else {
                        <span class="material-symbols-outlined text-[18px]">check_circle</span>
                      }
                      <span>{{ saving() ? 'A confirmar...' : 'Confirmar Contagem e Ajustar' }}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div class="lg:w-80 flex flex-col gap-space-md bg-surface-container-low p-space-md rounded-xl justify-center">
              <div class="bg-surface-container-lowest p-space-md rounded-lg shadow-sm">
                <div class="flex items-center justify-between mb-space-xs">
                  <span class="font-caption text-caption uppercase text-outline font-semibold tracking-wide">Stock Calculado</span>
                  <span class="material-symbols-outlined text-outline text-[18px]">calculate</span>
                </div>
                <div class="flex items-baseline gap-1">
                  <span class="font-headline-xl text-headline-xl font-bold font-numeric-table text-on-surface">{{ stockCalculado() }}</span>
                  <span class="font-caption text-caption text-on-surface-variant font-medium">unidades</span>
                </div>
                <p class="font-caption text-caption text-on-surface-variant mt-space-xs">
                  Calculado pelo histórico de remessas e saídas ativas.
                </p>
                <div class="mt-2 grid grid-cols-2 gap-2 font-caption text-caption text-on-surface-variant">
                  <div>Balcão: <strong class="text-on-surface">{{ balcaoCalculado() }}</strong></div>
                  <div>Depósito: <strong class="text-on-surface">{{ depositoCalculado() }}</strong></div>
                </div>
              </div>
              <div [class]="diffCardClass()">
                <div class="flex items-center justify-between mb-space-xs">
                  <span class="font-caption text-caption uppercase font-semibold tracking-wide" [class.text-on-error-container]="diferenca() < 0" [class.text-primary]="diferenca() >= 0">Diferença Apurada</span>
                  <span [class]="diffBadgeClass()">
                    @if (diferenca() !== 0) {
                      <span class="material-symbols-outlined text-[14px]">{{ diferenca() < 0 ? 'arrow_downward' : 'arrow_upward' }}</span>
                    }
                    {{ diffBadgeTexto() }}
                  </span>
                </div>
                <div class="flex items-baseline gap-1">
                  <span [class]="'font-headline-xl text-headline-xl font-bold font-numeric-table ' + diffValorClass()">{{ diffValorTexto() }}</span>
                  <span [class]="'font-caption text-caption font-medium ' + diffValorClass()">{{ diffUnidadeTexto() }}</span>
                </div>
                <p class="font-caption text-caption text-on-surface-variant mt-space-xs">{{ diffHint() }}</p>
                <div class="mt-2 grid grid-cols-2 gap-2 font-caption text-caption">
                  <div>
                    Balcão: <strong>{{ quantidadeBalcao() }} / {{ balcaoCalculado() }}</strong>
                    <span [class.text-error]="diferencaBalcao() !== 0">({{ diferencaBalcao() > 0 ? '+' : '' }}{{ diferencaBalcao() }})</span>
                  </div>
                  <div>
                    Depósito: <strong>{{ quantidadeDeposito() }} / {{ depositoCalculado() }}</strong>
                    <span [class.text-error]="diferencaDeposito() !== 0">({{ diferencaDeposito() > 0 ? '+' : '' }}{{ diferencaDeposito() }})</span>
                  </div>
                </div>
              </div>
              <div class="p-space-xs bg-surface-container-lowest/80 rounded-lg flex items-center justify-between text-caption font-caption text-on-surface-variant">
                <span class="flex items-center gap-1">
                  <span class="inline-block w-2 h-2 rounded-full bg-primary"></span>
                  Regra: Diferença ≥ 0 fica conforme
                </span>
                <span class="font-numeric-badge text-numeric-badge text-primary bg-primary-fixed/40 px-1 rounded">+0 OK</span>
              </div>
            </div>
          </div>
        </div>

        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div class="p-space-md bg-surface-container-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
            <div class="flex items-center gap-space-sm">
              <div class="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center">
                <span class="material-symbols-outlined text-primary text-[18px]">history</span>
              </div>
              <div>
                <h2 class="font-headline-sm text-headline-sm text-on-surface font-semibold">Histórico de Reconciliações e Ajustes</h2>
                <span class="font-caption text-caption text-on-surface-variant">Últimas {{ contagens().length }} contagens realizadas no depósito central</span>
              </div>
            </div>
            <div class="flex items-center gap-space-xs">
              <span class="font-numeric-badge text-numeric-badge px-space-sm py-space-xs bg-surface-container text-on-surface-variant rounded-md">
                Total reconciliado este mês: {{ totalReconciliado() }} unid.
              </span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase">
                  <th class="py-space-sm px-space-md w-32 font-semibold">Data</th>
                  <th class="py-space-sm px-space-md font-semibold">Publicação</th>
                  <th class="py-space-sm px-space-md text-right font-semibold">Contado B/D</th>
                  <th class="py-space-sm px-space-md text-right font-semibold">Calculado B/D</th>
                  <th class="py-space-sm px-space-md text-right font-semibold">Dif. Balcão</th>
                  <th class="py-space-sm px-space-md text-right font-semibold">Dif. Depósito</th>
                  <th class="py-space-sm px-space-md text-right font-semibold w-32">Dif. Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">
                @for (c of paginaCorrente(); track c.id) {
                  <tr class="hover:bg-surface-container-low/60 transition-colors h-11">
                    <td class="py-space-xs px-space-md font-numeric-table text-numeric-table text-on-surface-variant">{{ formatDateToPT(c.data) }}</td>
                    <td class="py-space-xs px-space-md">
                      <div class="flex items-center gap-space-xs">
                        <span class="font-caption text-caption text-primary bg-primary-fixed/40 px-1 rounded font-semibold">{{ codigo(c.publicacaoId) }}</span>
                        <span class="font-body-sm text-body-sm font-medium text-on-surface">{{ c.publicacaoNome }}</span>
                      </div>
                    </td>
                    <td class="py-space-xs px-space-md text-right font-numeric-table text-numeric-table text-on-surface">
                      {{ c.quantidadeBalcao }} / {{ c.quantidadeDeposito }}
                    </td>
                    <td class="py-space-xs px-space-md text-right font-numeric-table text-numeric-table text-on-surface-variant">
                      {{ c.saldoBalcaoCalculado }} / {{ c.saldoDepositoCalculado }}
                    </td>
                    <td class="py-space-xs px-space-md text-right">
                      <span [class]="diferencaBadgeClass(c.diferencaBalcao)">
                        {{ formatDiff(c.diferencaBalcao) }}
                      </span>
                    </td>
                    <td class="py-space-xs px-space-md text-right">
                      <span [class]="diferencaBadgeClass(c.diferencaDeposito)">
                        {{ formatDiff(c.diferencaDeposito) }}
                      </span>
                    </td>
                    <td class="py-space-xs px-space-md text-right">
                      <span [class]="diferencaBadgeClass(c.diferenca)">
                        {{ formatDiff(c.diferenca) }} unid.
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="px-4 py-12 text-center">
                      <div class="flex flex-col items-center gap-1 text-on-surface-variant">
                        <span class="material-symbols-outlined text-[32px] text-outline">fact_check</span>
                        <span class="font-body-md text-body-md">Sem contagens registadas.</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (totalPaginas() > 1) {
            <div class="p-space-md bg-surface-container-lowest flex flex-col sm:flex-row items-center justify-end gap-space-xs border-t border-surface-container">
              <span class="font-caption text-caption text-on-surface-variant mr-space-xs">
                A mostrar {{ inicioCorrente() }}–{{ fimCorrente() }} de {{ contagens().length }} registos
              </span>
              <button
                class="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-high hover:text-on-surface disabled:opacity-40 transition-colors"
                (click)="pagina() > 1 && pagina.set(pagina() - 1)"
                [disabled]="pagina() <= 1">
                <span class="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              @for (p of paginas(); track p) {
                <button
                  class="w-8 h-8 rounded-lg font-numeric-badge text-numeric-badge flex items-center justify-center transition-colors"
                  [class.bg-primary]="p === pagina()"
                  [class.text-on-primary]="p === pagina()"
                  [class.hover:bg-surface-container-high]="p !== pagina()"
                  [class.text-on-surface-variant]="p !== pagina()"
                  (click)="pagina.set(p)">
                  {{ p }}
                </button>
              }
              <button
                class="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-high hover:text-on-surface disabled:opacity-40 transition-colors"
                (click)="pagina() < totalPaginas() && pagina.set(pagina() + 1)"
                [disabled]="pagina() >= totalPaginas()">
                <span class="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </div>
          }
          <div class="p-space-md bg-surface-container-lowest border-t border-surface-container flex items-center gap-space-xs">
            <span class="material-symbols-outlined text-outline text-[16px]">verified_user</span>
            <span class="font-caption text-caption text-on-surface-variant">Ajustes reconciliados alimentam diretamente o fecho do Relatório Mensal.</span>
          </div>
        </div>
      }
    </div>
  `
})
export class ContagemFisicaComponent {
  private fb = inject(FormBuilder);
  private service = inject(ContagemService);
  private pubService = inject(PublicacaoService);
  private congService = inject(CongregacaoService);
  private stockService = inject(StockService);
  private notify = inject(NotificationService);

  contagens = signal<ContagemFisica[]>([]);
  publicacoes = signal<Publicacao[]>([]);
  congregacoes = signal<Congregacao[]>([]);
  stocks = signal<Map<string, StockItem>>(new Map());
  loading = signal(true);
  saving = signal(false);
  pagina = signal(1);

  form = this.fb.group({
    publicacaoId: ['', Validators.required],
    congregacaoId: ['', Validators.required],
    quantidadeBalcao: [0, [Validators.required, Validators.min(0)]],
    quantidadeDeposito: [0, [Validators.required, Validators.min(0)]],
    data: [todayIso(), Validators.required],
  });

  selecionada = computed(() => this.form.value.publicacaoId);

  formatDateToPT = formatDateToPT;

  stockCalculado = computed(() => {
    const id = this.form.value.publicacaoId;
    if (!id) return 0;
    return this.stocks().get(id)?.stockAtual ?? 0;
  });

  balcaoCalculado = computed(() => {
    const id = this.form.value.publicacaoId;
    if (!id) return 0;
    return this.stocks().get(id)?.saldoBalcao ?? 0;
  });

  depositoCalculado = computed(() => {
    const id = this.form.value.publicacaoId;
    if (!id) return 0;
    return this.stocks().get(id)?.saldoDeposito ?? 0;
  });

  quantidadeBalcao = computed(() => Number(this.form.value.quantidadeBalcao) || 0);
  quantidadeDeposito = computed(() => Number(this.form.value.quantidadeDeposito) || 0);
  quantidadeContada = computed(() => this.quantidadeBalcao() + this.quantidadeDeposito());

  diferenca = computed(() => {
    if (!this.selecionada()) return 0;
    return this.quantidadeContada() - this.stockCalculado();
  });

  diferencaBalcao = computed(() => {
    if (!this.selecionada()) return 0;
    return this.quantidadeBalcao() - this.balcaoCalculado();
  });

  diferencaDeposito = computed(() => {
    if (!this.selecionada()) return 0;
    return this.quantidadeDeposito() - this.depositoCalculado();
  });

  diffCardClass = computed(() =>
    this.diferenca() < 0
      ? 'bg-error-container/40 p-space-md rounded-lg transition-all'
      : 'bg-secondary-container/30 p-space-md rounded-lg transition-all'
  );

  diffBadgeClass = computed(() =>
    this.diferenca() < 0
      ? 'font-numeric-badge text-numeric-badge px-space-xs py-[2px] rounded-md bg-error-container text-on-error-container font-bold flex items-center gap-0.5'
      : 'font-numeric-badge text-numeric-badge px-space-xs py-[2px] rounded-md bg-secondary-container text-on-secondary-container font-bold flex items-center gap-0.5'
  );

  diffBadgeTexto = computed(() =>
    this.diferenca() < 0 ? 'Discrepância' : 'Conforme'
  );

  diffValorClass = computed(() =>
    this.diferenca() < 0 ? 'text-error' : 'text-primary'
  );

  diffValorTexto = computed(() => {
    const d = this.diferenca();
    return d > 0 ? '+' + d : String(d);
  });

  diffUnidadeTexto = computed(() => {
    const d = this.diferenca();
    if (!this.selecionada()) return '—';
    return Math.abs(d) === 1 ? 'unidade' : 'unidades';
  });

  diffHint = computed(() => {
    const d = this.diferenca();
    if (!this.selecionada()) return 'Selecione uma publicação para calcular a discrepância.';
    if (d < 0) return 'Falta física relativamente ao livro-razão. Ajuste automático será gerado.';
    if (d === 0) return 'Total físico coincide exatamente com o registado em sistema.';
    return 'Excedente físico identificado no lote. Ajuste positivo será contabilizado.';
  });

  totalPaginas = computed(() => Math.max(1, Math.ceil(this.contagens().length / POR_PAGINA)));

  paginas = computed(() => {
    const total = this.totalPaginas();
    const atual = this.pagina();
    const inicio = Math.max(1, Math.min(atual - 1, total - 2));
    const fim = Math.min(total, inicio + 2);
    const out: number[] = [];
    for (let i = inicio; i <= fim; i++) out.push(i);
    return out;
  });

  paginaCorrente = computed(() => {
    const inicio = (this.pagina() - 1) * POR_PAGINA;
    return this.contagens().slice(inicio, inicio + POR_PAGINA);
  });

  inicioCorrente = computed(() => this.contagens().length === 0 ? 0 : (this.pagina() - 1) * POR_PAGINA + 1);
  fimCorrente = computed(() => Math.min(this.pagina() * POR_PAGINA, this.contagens().length));

  totalReconciliado = computed(() => {
    const agora = new Date();
    const mes = agora.getMonth();
    const ano = agora.getFullYear();
    return this.contagens()
      .filter(c => {
        const d = new Date(c.data);
        return d.getUTCMonth() === mes && d.getUTCFullYear() === ano;
      })
      .reduce((acc, c) => acc + c.quantidadeContada, 0);
  });

  ultimaContagemTexto = computed(() => {
    const id = this.form.value.publicacaoId;
    if (!id) return '—';
    const achada = this.contagens().find(c => c.publicacaoId === id);
    return achada ? formatDateToPT(achada.data) : 'primeira vez neste período';
  });

  constructor() {
    this.load();
    this.stockService.getAll().subscribe({
      next: (items) => {
        this.stocks.set(new Map(items.map(i => [i.publicacaoId, i])));
      }
    });
    this.pubService.getAll().subscribe(pubs => {
      this.publicacoes.set(pubs);
    });
    this.congService.getAll().subscribe(congs => {
      this.congregacoes.set(congs);
      if (congs.length && !this.form.controls.congregacaoId.value) {
        this.form.controls.congregacaoId.setValue(congs[0].id);
      }
    });
    this.form.controls.publicacaoId.valueChanges.subscribe(id => {
      if (id) {
        const stock = this.stocks().get(id);
        this.form.controls.quantidadeBalcao.setValue(stock?.saldoBalcao ?? 0);
        this.form.controls.quantidadeDeposito.setValue(stock?.saldoDeposito ?? 0);
        this.pagina.set(1);
      }
    });
  }

  load() {
    this.service.getAll().subscribe({
      next: (data) => {
        this.contagens.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar as contagens');
        this.loading.set(false);
      }
    });
  }

  nomeComStock(p: Publicacao): string {
    const stock = this.stocks().get(p.id);
    if (!stock) return p.nome;
    return `${p.nome}  [Total: ${stock.stockAtual} | Balcão: ${stock.saldoBalcao} | Depósito: ${stock.saldoDeposito}]`;
  }

  codigo(publicacaoId: string): string {
    const p = this.publicacoes().find(x => x.id === publicacaoId);
    return p?.codigo ?? '—';
  }

  stepQty(campo: 'balcao' | 'deposito', delta: number) {
    const control = campo === 'balcao'
      ? this.form.controls.quantidadeBalcao
      : this.form.controls.quantidadeDeposito;

    const next = (control.value ?? 0) + delta;
    if (next < 0) return;
    control.setValue(next);
  }

  formatDiff(n: number): string {
    return n > 0 ? `+${n}` : String(n);
  }

  diferencaBadgeClass(d: number): string {
    return d < 0
      ? 'inline-flex items-center gap-1 font-numeric-badge text-numeric-badge bg-error-container text-on-error-container px-space-sm py-space-xs rounded-md'
      : 'inline-flex items-center gap-1 font-numeric-badge text-numeric-badge bg-secondary-container/40 text-on-secondary-container px-space-sm py-space-xs rounded-md';
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.value;
    this.saving.set(true);
    const balcao = v.quantidadeBalcao ?? 0;
    const deposito = v.quantidadeDeposito ?? 0;

    this.service.create({
      data: v.data!,
      publicacaoId: v.publicacaoId!,
      congregacaoId: v.congregacaoId!,
      quantidadeContada: balcao + deposito,
      quantidadeBalcao: balcao,
      quantidadeDeposito: deposito,
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success('Ajuste de inventário gravado no diário operacional com sucesso');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao registar a contagem');
      }
    });
  }
}