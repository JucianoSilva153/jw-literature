import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PedidoEspecialService } from '../../core/services/pedido-especial.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { todayIso } from '../../shared/utils/date.utils';

const VALOR_AVULSO = '__avulso__';

@Component({
  selector: 'app-novo-pedido-especial',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-4xl mx-auto w-full pb-space-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm mb-space-md">
        <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant">
          <a routerLink="/pedidos-especiais" class="hover:text-primary transition-colors flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">inventory_2</span>
            Pedidos Especiais
          </a>
          <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
          <span class="text-on-surface font-semibold">Novo Pedido</span>
        </nav>
        <div class="inline-flex items-center gap-1.5 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface text-caption font-caption self-start sm:self-auto">
          <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
          <span class="text-on-surface-variant">Depósito Central</span>
          <span class="text-outline">/</span>
          <span class="font-semibold text-primary">Registo Operacional</span>
        </div>
      </div>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">Novo Pedido Especial</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
          Registar solicitação individual para publicação específica ou encomenda extraordinária.
        </p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg sm:p-space-xl flex flex-col gap-space-lg">
          <div class="flex items-start gap-space-md p-space-md rounded-lg bg-surface-container-low text-on-surface-variant">
            <span class="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">info</span>
            <div class="flex flex-col text-body-sm font-body-sm">
              <span class="font-semibold text-on-surface">Fluxo de Requisição Especial</span>
              <span class="text-on-surface-variant leading-relaxed">
                Os pedidos fora do inventário padrão são encaminhados diretamente para a coordenação de remessas periódicas com despacho sob validação.
              </span>
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-space-lg">
            <!-- 1. Publicação -->
            <div class="flex flex-col gap-1.5">
              <label class="flex items-center justify-between font-headline-sm text-headline-sm text-on-surface" for="publicationSelect">
                <span>Publicação Solicitada <span class="text-error">*</span></span>
                <span class="font-caption text-caption text-outline">Selecione no catálogo ou indique avulso</span>
              </label>
              <div class="relative">
                <select
                  formControlName="publicacaoId"
                  id="publicationSelect"
                  class="w-full h-11 pl-space-md pr-10 bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none cursor-pointer focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all appearance-none font-medium">
                  <option value="" disabled>Selecione uma publicação...</option>
                  @for (p of publicacoes(); track p.id) {
                    <option [value]="p.id">{{ p.nome }}</option>
                  }
                  <option [value]="VALOR_AVULSO">Não está no catálogo (Artigo Avulso / Não Catalogado)</option>
                </select>
                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-space-md text-on-surface-variant">
                  <span class="material-symbols-outlined text-[20px]">expand_more</span>
                </div>
              </div>
              @if (form.value.publicacaoId === VALOR_AVULSO) {
                <span class="font-caption text-caption text-on-surface-variant flex items-center gap-1">
                  <span class="material-symbols-outlined text-[14px] text-secondary">space_dashboard</span>
                  Preencha a descrição livre abaixo. Pode também indicar uma publicação do catálogo e a descrição será omitida.
                </span>
              }
              @if (form.controls.publicacaoId.touched && form.controls.publicacaoId.invalid) {
                <span class="font-caption text-caption text-error">Selecione uma publicação ou a opção avulsa.</span>
              }
            </div>

            <!-- 2. Descrição Livre (condicional) -->
            @if (form.value.publicacaoId === VALOR_AVULSO) {
              <div class="flex flex-col gap-1.5 p-space-md rounded-lg bg-secondary-container/20">
                <div class="flex items-center justify-between">
                  <label class="font-headline-sm text-headline-sm text-on-surface flex items-center gap-1.5" for="pubDescription">
                    <span class="material-symbols-outlined text-primary text-[18px]">edit_note</span>
                    Descrição da Publicação <span class="text-error">*</span>
                  </label>
                  <span class="font-numeric-badge text-numeric-badge px-1.5 py-0.5 rounded bg-primary text-on-primary font-semibold">CAMPO OBRIGATÓRIO</span>
                </div>
                <textarea
                  formControlName="descricaoLivre"
                  id="pubDescription"
                  rows="3"
                  maxlength="300"
                  class="w-full p-space-md bg-surface-container-lowest text-on-surface font-body-md text-body-md rounded-lg outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all resize-y"
                  placeholder="Descreva em detalhe o título, ano, edição, língua ou formato pretendido (ex: Edição especial de capa dura em formato grande, 2025)..."></textarea>
                @if (form.controls.descricaoLivre.touched && form.controls.descricaoLivre.invalid) {
                  <span class="font-caption text-caption text-error">A descrição é obrigatória para artigos fora de catálogo.</span>
                }
                <div class="flex items-center gap-1.5 font-caption text-caption text-on-surface-variant pt-1">
                  <span class="material-symbols-outlined text-[16px] text-primary shrink-0">forward_to_inbox</span>
                  <span>Esta descrição será enviada à expedição central por não constar do catálogo de stock habitual.</span>
                </div>
              </div>
            }

            <!-- 3 & 4. Publicador & Data -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              <div class="flex flex-col gap-1.5">
                <label class="font-headline-sm text-headline-sm text-on-surface flex items-center justify-between" for="publisherName">
                  <span>Publicador Solicitante <span class="text-error">*</span></span>
                  <span class="font-caption text-caption text-outline">Pessoa destinatária</span>
                </label>
                <div class="relative flex items-center">
                  <div class="absolute left-0 pl-space-md pointer-events-none flex items-center text-on-surface-variant">
                    <span class="material-symbols-outlined text-[20px]">person</span>
                  </div>
                  <input
                    formControlName="publicador"
                    id="publisherName"
                    class="w-full h-11 pl-11 pr-space-md bg-surface-container-low text-on-surface font-body-md text-body-md rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 placeholder:text-outline transition-all"
                    placeholder="Nome do publicador solicitante (ex: Rui Silveira)"
                    type="text" />
                </div>
                @if (form.controls.publicador.touched && form.controls.publicador.invalid) {
                  <span class="font-caption text-caption text-error">O nome do publicador é obrigatório.</span>
                }
              </div>
              <div class="flex flex-col gap-1.5">
                <label class="font-headline-sm text-headline-sm text-on-surface flex items-center justify-between" for="orderDate">
                  <span>Data do Pedido <span class="text-error">*</span></span>
                  <span class="font-caption text-caption text-outline">Data de entrada</span>
                </label>
                <div class="relative flex items-center">
                  <div class="absolute left-0 pl-space-md pointer-events-none flex items-center text-on-surface-variant">
                    <span class="material-symbols-outlined text-[20px]">calendar_today</span>
                  </div>
                  <input
                    formControlName="dataPedido"
                    id="orderDate"
                    type="date"
                    class="w-full h-11 pl-11 pr-space-md bg-surface-container-low text-on-surface font-numeric-table text-numeric-table rounded-lg outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
                @if (form.controls.dataPedido.touched && form.controls.dataPedido.invalid) {
                  <span class="font-caption text-caption text-error">Indique a data do pedido.</span>
                }
              </div>
            </div>

            <!-- Actions -->
            <div class="pt-space-md mt-space-xs flex items-center justify-end gap-space-md">
              <button
                class="h-10 px-space-lg rounded-lg bg-surface-container-high text-on-surface font-headline-sm text-headline-sm hover:bg-surface-container-highest transition-colors flex items-center justify-center"
                type="button"
                routerLink="/pedidos-especiais">
                Cancelar
              </button>
              <button
                class="h-10 px-space-xl rounded-lg bg-primary text-on-primary font-headline-sm text-headline-sm hover:bg-primary-container active:scale-[0.98] transition-all flex items-center gap-space-xs shadow-sm disabled:opacity-50"
                [disabled]="saving()"
                type="submit">
                @if (saving()) {
                  <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                } @else {
                  <span class="material-symbols-outlined text-[20px]">check</span>
                }
                <span>{{ saving() ? 'A guardar...' : 'Guardar Pedido' }}</span>
              </button>
            </div>
          </form>
        </div>

        <div class="mt-space-md px-space-sm flex flex-col sm:flex-row items-center justify-between gap-space-xs text-caption font-caption text-outline">
          <span class="flex items-center gap-1">
            <span class="material-symbols-outlined text-[14px]">shield</span>
            Registo auditável atribuído a Operador Central
          </span>
        </div>
      }
    </div>
  `
})
export class NovoPedidoEspecialComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private service = inject(PedidoEspecialService);
  private pubService = inject(PublicacaoService);
  private notify = inject(NotificationService);

  readonly VALOR_AVULSO = VALOR_AVULSO;

  publicacoes = signal<Publicacao[]>([]);
  loading = signal(true);
  saving = signal(false);

  form = this.fb.group({
    publicacaoId: ['', Validators.required],
    descricaoLivre: [''],
    publicador: ['', Validators.required],
    dataPedido: [todayIso(), Validators.required],
  });

  constructor() {
    this.pubService.getAll().subscribe(pubs => {
      this.publicacoes.set(pubs.filter(p => p.ehPeriodico || true));
      this.loading.set(false);
    });
    this.form.controls.publicacaoId.valueChanges.subscribe(val => {
      const desc = this.form.controls.descricaoLivre;
      if (val === VALOR_AVULSO) {
        desc.setValidators([Validators.required, Validators.minLength(5)]);
      } else {
        desc.clearValidators();
      }
      desc.updateValueAndValidity();
    });
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.value;
    const avulso = v.publicacaoId === VALOR_AVULSO;
    this.saving.set(true);
    this.service.create({
      publicacaoId: avulso ? undefined : v.publicacaoId!,
      descricaoLivre: avulso ? v.descricaoLivre?.trim() : undefined,
      publicador: v.publicador!.trim(),
      dataPedido: v.dataPedido!,
    }).subscribe({
      next: () => {
        this.notify.success('Pedido especial registado com sucesso');
        this.router.navigate(['/pedidos-especiais']);
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar o pedido');
      }
    });
  }
}