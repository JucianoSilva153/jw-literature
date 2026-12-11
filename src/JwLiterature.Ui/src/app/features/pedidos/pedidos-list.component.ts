import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PedidoService, Pedido, EstadoPedido, TipoPedido } from '../../core/services/pedido.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { formatDateToPT } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-pedidos-list',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, LoadingSpinnerComponent],
  template: `
    <div class="max-w-6xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md mb-space-lg">
        <div>
          <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Pedidos</h1>
          <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Registo simples do que foi pedido, para previsão e acompanhamento.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-space-sm">
          <a routerLink="/pedidos/recorrentes"
             class="inline-flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-high text-on-surface font-body-sm font-medium hover:bg-surface-container-highest transition-colors">
            <span class="material-symbols-outlined text-[18px]">repeat</span>
            Recorrências
            @if (devidos() > 0) {
              <span class="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-error text-on-error text-[10px] font-bold">{{ devidos() }}</span>
            }
          </a>
          <a routerLink="/pedidos/novo"
             class="inline-flex items-center gap-space-xs h-10 px-space-lg rounded-lg bg-primary text-on-primary font-body-sm font-semibold hover:bg-primary-container transition-colors shadow-sm">
            <span class="material-symbols-outlined text-[18px]">add</span>
            Novo pedido
          </a>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-space-md mb-space-md">
        @for (kpi of kpis(); track kpi.estado) {
          <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
            <div class="font-caption text-caption text-on-surface-variant uppercase tracking-wider">{{ kpi.label }}</div>
            <div class="font-headline-lg text-headline-lg font-bold" [class]="kpi.class">{{ kpi.valor }}</div>
          </div>
        }
      </div>

      <div class="bg-surface-container-lowest rounded-xl p-space-md shadow-sm grid grid-cols-1 md:grid-cols-4 gap-space-sm mb-space-md">
        <div class="relative md:col-span-1">
          <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-lg pointer-events-none">search</span>
          <input [formControl]="textoControl" placeholder="Pesquisar item, solicitante..."
            class="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
        <select [formControl]="estadoControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Todos os estados</option>
          <option value="Registado">Registado</option>
          <option value="EnviadoJW">Enviado no JW Hub</option>
          <option value="RecebidoParcial">Recebido parcial</option>
          <option value="Recebido">Recebido</option>
          <option value="Cancelado">Cancelado</option>
        </select>
        <select [formControl]="idiomaControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Todos os idiomas</option>
          @for (i of idiomas(); track i.id) {
            <option [value]="i.id">{{ i.nome }}</option>
          }
        </select>
        <select [formControl]="tipoControl"
          class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
          <option value="">Todos os tipos</option>
          <option value="Unico">Único</option>
          <option value="Recorrente">Recorrente</option>
          <option value="Especial">Especial</option>
        </select>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm overflow-x-auto">
          <table class="w-full text-left min-w-[900px]">
            <thead>
              <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                <th class="py-space-sm px-space-md font-semibold">Data</th>
                <th class="py-space-sm px-space-md font-semibold">Item</th>
                <th class="py-space-sm px-space-md font-semibold">Idioma</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Qtd.</th>
                <th class="py-space-sm px-space-sm font-semibold text-right">Recebido</th>
                <th class="py-space-sm px-space-md font-semibold">Estado</th>
                <th class="py-space-sm px-space-md font-semibold">Solicitante</th>
                <th class="py-space-sm px-space-md"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container font-body-sm text-body-sm">
              @for (p of filtered(); track p.id) {
                <tr class="hover:bg-surface-container-low/60 transition-colors" [class.opacity-50]="p.cancelado">
                  <td class="py-space-sm px-space-md font-numeric-table text-numeric-table text-on-surface-variant">{{ formatDate(p.data) }}</td>
                  <td class="py-space-sm px-space-md">
                    <div class="flex flex-col">
                      <span class="font-medium text-on-surface">{{ p.publicacaoNome || p.descricaoLivre || '—' }}</span>
                      @if (p.publicacaoNome && p.descricaoLivre) {
                        <span class="font-caption text-caption text-on-surface-variant">{{ p.descricaoLivre }}</span>
                      }
                      @if (p.tipo !== 'Unico') {
                        <span class="font-caption text-caption text-on-surface-variant">{{ tipoLabel(p.tipo) }}</span>
                      }
                    </div>
                  </td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ p.idiomaNome || '—' }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ p.quantidade }}</td>
                  <td class="py-space-sm px-space-sm text-right font-numeric-table">{{ p.quantidadeRecebida }}</td>
                  <td class="py-space-sm px-space-md">
                    <span [class]="estadoClass(p.estado)">{{ estadoLabel(p.estado) }}</span>
                  </td>
                  <td class="py-space-sm px-space-md text-on-surface-variant">{{ p.solicitante || '—' }}</td>
                  <td class="py-space-sm px-space-md text-right">
                    <a [routerLink]="['/pedidos', p.id]"
                       class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-primary transition-colors">
                      <span class="material-symbols-outlined text-[18px]">chevron_right</span>
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="py-12 text-center font-body-md text-outline">Sem pedidos registados.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `
})
export class PedidosListComponent {
  private service = inject(PedidoService);
  private idiomaService = inject(IdiomaService);
  private notify = inject(NotificationService);

  pedidos = signal<Pedido[]>([]);
  idiomas = signal<Idioma[]>([]);
  devidos = signal(0);
  loading = signal(true);

  textoControl = new FormControl('');
  estadoControl = new FormControl('');
  idiomaControl = new FormControl('');
  tipoControl = new FormControl('');

  kpis = computed(() => {
    const all = this.pedidos().filter(p => !p.cancelado);
    return [
      { estado: 'Registado', label: 'Registados', valor: all.filter(p => p.estado === 'Registado').length, class: 'text-on-surface' },
      { estado: 'EnviadoJW', label: 'Enviados JW', valor: all.filter(p => p.estado === 'EnviadoJW').length, class: 'text-primary' },
      { estado: 'RecebidoParcial', label: 'Parciais', valor: all.filter(p => p.estado === 'RecebidoParcial').length, class: 'text-amber-700' },
      { estado: 'Recebido', label: 'Recebidos', valor: all.filter(p => p.estado === 'Recebido').length, class: 'text-secondary' },
    ];
  });

  constructor() {
    this.idiomaService.getAll().subscribe(i => this.idiomas.set(i));
    this.textoControl.valueChanges.subscribe(() => this.load());
    this.estadoControl.valueChanges.subscribe(() => this.load());
    this.idiomaControl.valueChanges.subscribe(() => this.load());
    this.tipoControl.valueChanges.subscribe(() => this.load());
    this.load();
    this.service.getRecorrentesDevidos().subscribe(d => this.devidos.set(d.length));
  }

  load() {
    this.loading.set(true);
    this.service.getAll({
      texto: this.textoControl.value || undefined,
      estado: this.estadoControl.value || undefined,
      idiomaId: this.idiomaControl.value || undefined,
      tipo: this.tipoControl.value || undefined,
      incluirCancelados: true
    }).subscribe({
      next: (data) => {
        this.pedidos.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.notify.error('Erro ao carregar os pedidos');
        this.loading.set(false);
      }
    });
  }

  filtered(): Pedido[] {
    const termo = (this.textoControl.value ?? '').toLowerCase().trim();
    return this.pedidos().filter(p => {
      if (this.estadoControl.value && p.estado !== this.estadoControl.value) return false;
      if (this.idiomaControl.value && p.idiomaId !== this.idiomaControl.value) return false;
      if (this.tipoControl.value && p.tipo !== this.tipoControl.value) return false;
      if (!termo) return true;
      const alvo = `${p.publicacaoNome ?? ''} ${p.descricaoLivre ?? ''} ${p.solicitante ?? ''}`.toLowerCase();
      return alvo.includes(termo);
    });
  }

  tipoLabel(tipo: TipoPedido): string {
    switch (tipo) {
      case 'Recorrente': return 'Recorrente';
      case 'Especial': return 'Pedido especial';
      default: return 'Único';
    }
  }

  estadoLabel(estado: EstadoPedido): string {
    switch (estado) {
      case 'Registado': return 'Registado';
      case 'EnviadoJW': return 'Enviado JW';
      case 'RecebidoParcial': return 'Parcial';
      case 'Recebido': return 'Recebido';
      case 'Cancelado': return 'Cancelado';
    }
  }

  estadoClass(estado: EstadoPedido): string {
    const base = 'inline-flex items-center px-space-sm py-0.5 rounded-full font-caption text-caption font-semibold ';
    switch (estado) {
      case 'EnviadoJW': return base + 'bg-primary-container/50 text-on-primary-container';
      case 'RecebidoParcial': return base + 'bg-amber-100 text-amber-800';
      case 'Recebido': return base + 'bg-secondary-container text-on-secondary-container';
      case 'Cancelado': return base + 'bg-surface-container-highest text-on-surface-variant';
      default: return base + 'bg-surface-container-high text-on-surface-variant';
    }
  }

  formatDate(iso: string): string {
    return formatDateToPT(iso);
  }
}
