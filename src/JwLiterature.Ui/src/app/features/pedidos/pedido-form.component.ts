import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  PedidoService,
  PedidoRequest,
  SugestaoPedido,
  TipoPedido
} from '../../core/services/pedido.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { todayIso } from '../../shared/utils/date.utils';

@Component({
  selector: 'app-pedido-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-5xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/pedidos" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">shopping_cart</span>
          Pedidos
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ isEdit ? 'Editar pedido' : 'Novo pedido' }}</span>
      </nav>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">{{ isEdit ? 'Editar pedido' : 'Novo pedido' }}</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
          Um registo por item. A submissão continua a ser feita no JW Hub.
        </p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-space-lg">
          <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg grid grid-cols-1 md:grid-cols-2 gap-space-md">
            <div class="flex flex-col gap-1.5 md:col-span-2">
              <label class="flex items-center gap-space-sm font-headline-sm text-headline-sm text-on-surface">
                <input type="checkbox" [checked]="foraCatalogo()" (change)="setForaCatalogo($event)"
                  class="w-4 h-4 accent-[var(--color-primary)]" />
                Item fora do catálogo
              </label>
              <span class="font-caption text-caption text-on-surface-variant">Use para pedidos especiais sem publicação registada.</span>
            </div>

            @if (!foraCatalogo()) {
              <div class="flex flex-col gap-1.5 md:col-span-2">
                <label class="font-headline-sm text-headline-sm text-on-surface" for="publicacao">Publicação <span class="text-error">*</span></label>
                <select id="publicacao" formControlName="publicacaoId"
                  class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer">
                  <option value="">Selecione...</option>
                  @for (p of publicacoes(); track p.id) {
                    <option [value]="p.id">{{ p.nome }}{{ p.codigo ? ' — ' + p.codigo : '' }}</option>
                  }
                </select>
              </div>
            } @else {
              <div class="flex flex-col gap-1.5 md:col-span-2">
                <label class="font-headline-sm text-headline-sm text-on-surface" for="descricao">Descrição <span class="text-error">*</span></label>
                <input id="descricao" formControlName="descricaoLivre" type="text"
                  class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                  placeholder="Ex: Bíblia em letras grandes" />
              </div>
            }

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="quantidade">Quantidade <span class="text-error">*</span></label>
              <input id="quantidade" formControlName="quantidade" type="number" min="1"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-numeric-table outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20" />
              @if (form.controls.quantidade.invalid && form.controls.quantidade.touched) {
                <span class="font-caption text-caption text-error">Quantidade deve ser maior que zero.</span>
              }
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="idioma">Idioma</label>
              <select id="idioma" formControlName="idiomaId"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer">
                <option value="">Herdar da publicação</option>
                @for (i of idiomas(); track i.id) {
                  <option [value]="i.id">{{ i.nome }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="tipo">Tipo</label>
              <select id="tipo" formControlName="tipo"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer">
                <option value="Unico">Único</option>
                <option value="Recorrente">Recorrente</option>
                <option value="Especial">Especial</option>
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="data">Data</label>
              <input id="data" formControlName="data" type="date"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-numeric-table outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20" />
            </div>

            @if (form.controls.tipo.value === 'Especial') {
              <div class="flex flex-col gap-1.5 md:col-span-2">
                <label class="font-headline-sm text-headline-sm text-on-surface" for="solicitante">Solicitante</label>
                <input id="solicitante" formControlName="solicitante" type="text"
                  class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                  placeholder="Quem pediu o item" />
              </div>
            }

            <div class="flex flex-col gap-1.5 md:col-span-2">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="observacoes">Observações</label>
              <textarea id="observacoes" formControlName="observacoes" rows="2"
                class="w-full bg-surface-container-low rounded-lg p-3 font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 resize-none"
                placeholder="Notas internas"></textarea>
            </div>
          </div>

          @if (sugestoes().length > 0 && !foraCatalogo() && form.controls.tipo.value !== 'Especial') {
            <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg">
              <div class="flex items-center justify-between mb-space-sm">
                <div>
                  <h2 class="font-headline-sm text-headline-sm text-on-surface">Sugestões de quantidade</h2>
                  <p class="font-caption text-caption text-on-surface-variant">Média dos últimos fechos × alvo de meses − stock atual.</p>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-sm">
                @for (s of sugestoes(); track s.publicacaoId) {
                  <button type="button" (click)="usarSugestao(s)"
                    class="text-left p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors">
                    <div class="font-body-sm font-semibold text-on-surface truncate">{{ s.publicacaoNome }}</div>
                    <div class="font-caption text-caption text-on-surface-variant">
                      Stock {{ s.stockAtual }} · Média {{ s.mediaMensal }} · Alvo {{ s.alvoMeses }}m
                    </div>
                    <div class="font-numeric-table text-numeric-table font-semibold mt-1"
                         [class.text-primary]="(s.sugestao ?? 0) > 0"
                         [class.text-on-surface-variant]="(s.sugestao ?? 0) === 0">
                      Sugestão: {{ s.sugestao ?? '—' }}
                    </div>
                  </button>
                }
              </div>
            </div>
          }

          <div class="flex items-center justify-end gap-space-md">
            <a routerLink="/pedidos"
               class="h-10 px-space-lg inline-flex items-center rounded-lg bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-colors">
              Cancelar
            </a>
            <button type="submit" [disabled]="saving()"
              class="h-10 px-space-xl rounded-lg bg-primary text-on-primary font-headline-sm hover:bg-primary-container transition-colors disabled:opacity-50 inline-flex items-center gap-2">
              @if (saving()) {
                <span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
              } @else {
                <span class="material-symbols-outlined text-[18px]">save</span>
              }
              Guardar pedido
            </button>
          </div>
        </form>
      }
    </div>
  `
})
export class PedidoFormComponent {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(PedidoService);
  private pubService = inject(PublicacaoService);
  private idiomaService = inject(IdiomaService);
  private notify = inject(NotificationService);

  isEdit = false;
  private pedidoId: string | null = null;
  loading = signal(true);
  saving = signal(false);
  foraCatalogo = signal(false);
  publicacoes = signal<Publicacao[]>([]);
  idiomas = signal<Idioma[]>([]);
  sugestoes = signal<SugestaoPedido[]>([]);

  form = this.fb.group({
    publicacaoId: [''],
    descricaoLivre: [''],
    quantidade: [1, [Validators.required, Validators.min(1)]],
    idiomaId: [''],
    tipo: ['Unico' as TipoPedido],
    solicitante: [''],
    data: [todayIso()],
    observacoes: [''],
  });

  constructor() {
    this.pubService.getAll().subscribe(pubs => this.publicacoes.set(pubs));
    this.idiomaService.getAll().subscribe(idiomas => {
      this.idiomas.set(idiomas);
      if (!this.form.controls.idiomaId.value && idiomas.length > 0) {
        this.form.controls.idiomaId.setValue(idiomas[0].id);
        this.loadSugestoes(idiomas[0].id);
      }
    });

    this.form.controls.idiomaId.valueChanges.subscribe(id => {
      if (id) this.loadSugestoes(id);
      else this.sugestoes.set([]);
    });

    this.form.controls.tipo.valueChanges.subscribe(tipo => {
      if (tipo === 'Especial') {
        this.sugestoes.set([]);
      } else {
        const idiomaId = this.form.controls.idiomaId.value;
        if (idiomaId) this.loadSugestoes(idiomaId);
      }
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.pedidoId = id;
      this.service.getById(id).subscribe({
        next: (p) => {
          if (p.estado !== 'Registado') {
            this.notify.error('Só é possível editar pedidos registados');
            this.router.navigate(['/pedidos', id]);
            return;
          }
          this.foraCatalogo.set(!p.publicacaoId);
          this.form.patchValue({
            publicacaoId: p.publicacaoId ?? '',
            descricaoLivre: p.descricaoLivre ?? '',
            quantidade: p.quantidade,
            idiomaId: p.idiomaId ?? '',
            tipo: p.tipo,
            solicitante: p.solicitante ?? '',
            data: p.data.substring(0, 10),
            observacoes: p.observacoes ?? '',
          });
          if (p.idiomaId) this.loadSugestoes(p.idiomaId);
          this.loading.set(false);
        },
        error: () => {
          this.notify.error('Erro ao carregar o pedido');
          this.router.navigate(['/pedidos']);
        }
      });
    } else {
      this.loading.set(false);
    }
  }

  setForaCatalogo(event: Event) {
    const valor = (event.target as HTMLInputElement).checked;
    this.foraCatalogo.set(valor);
    if (valor) {
      this.form.controls.publicacaoId.setValue('');
      this.sugestoes.set([]);
    } else {
      this.form.controls.descricaoLivre.setValue('');
    }
  }

  loadSugestoes(idiomaId: string) {
    if (this.form.controls.tipo.value === 'Especial') {
      this.sugestoes.set([]);
      return;
    }
    this.service.getSugestoes(idiomaId).subscribe({
      next: (s) => this.sugestoes.set(s.filter(x => (x.sugestao ?? 0) > 0).slice(0, 6)),
      error: () => this.sugestoes.set([])
    });
  }

  usarSugestao(s: SugestaoPedido) {
    this.foraCatalogo.set(false);
    this.form.controls.publicacaoId.setValue(s.publicacaoId);
    this.form.controls.idiomaId.setValue(s.idiomaId);
    this.form.controls.quantidade.setValue(s.sugestao && s.sugestao > 0 ? s.sugestao : 1);
  }

  onSubmit() {
    if (this.form.controls.quantidade.invalid) {
      this.form.controls.quantidade.markAsTouched();
      return;
    }

    const v = this.form.value;
    if (!this.foraCatalogo() && !v.publicacaoId) {
      this.notify.error('Selecione uma publicação');
      return;
    }
    if (this.foraCatalogo() && !v.descricaoLivre?.trim()) {
      this.notify.error('Indique a descrição do item');
      return;
    }

    const payload: PedidoRequest = {
      data: v.data || null,
      publicacaoId: this.foraCatalogo() ? null : v.publicacaoId,
      descricaoLivre: this.foraCatalogo() ? v.descricaoLivre : null,
      idiomaId: v.idiomaId || null,
      quantidade: v.quantidade ?? 1,
      tipo: v.tipo as TipoPedido,
      solicitante: v.solicitante?.trim() || null,
      observacoes: v.observacoes?.trim() || null,
    };

    this.saving.set(true);
    const request = this.isEdit
      ? this.service.update(this.pedidoId!, payload)
      : this.service.create(payload);

    request.subscribe({
      next: (p) => {
        this.saving.set(false);
        this.notify.success(this.isEdit ? 'Pedido atualizado' : 'Pedido criado');
        this.router.navigate(['/pedidos', p.id]);
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar o pedido');
      }
    });
  }
}
