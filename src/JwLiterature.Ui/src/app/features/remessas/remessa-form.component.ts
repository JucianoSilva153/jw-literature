import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  RemessaService,
  CriarRemessaRequest,
  RemessaItemRequest,
  TipoDivergencia
} from '../../core/services/remessa.service';
import { PublicacaoService, Publicacao } from '../../core/services/publicacao.service';
import { CongregacaoService } from '../../core/services/congregacao.service';
import { IdiomaService, Idioma } from '../../core/services/idioma.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { todayIso } from '../../shared/utils/date.utils';

interface ItemForm {
  publicacaoId: string;
  nome: string;
  codigo: string | null;
  quantidadeEnviada: number;
  quantidadeRecebida: number;
  divergencia: TipoDivergencia;
  observacao: string | null;
}

@Component({
  selector: 'app-remessa-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
  template: `
    <div class="max-w-5xl mx-auto w-full pb-space-xl">
      <nav class="flex items-center gap-space-xs font-caption text-caption text-on-surface-variant mb-space-md">
        <a routerLink="/remessas" class="hover:text-primary transition-colors flex items-center gap-1">
          <span class="material-symbols-outlined text-[15px]">local_shipping</span>
          Remessas
        </a>
        <span class="material-symbols-outlined text-[13px] text-outline">chevron_right</span>
        <span class="text-on-surface font-semibold">{{ isEdit ? 'Editar remessa' : 'Nova remessa' }}</span>
      </nav>

      <div class="mb-space-lg">
        <h1 class="font-headline-xl text-headline-xl text-on-surface tracking-tight">{{ isEdit ? 'Editar remessa' : 'Nova remessa' }}</h1>
        <p class="font-body-md text-body-md text-on-surface-variant mt-0.5">
          Copie os dados da nota de envio do JW Hub. Pode conferir as quantidades recebidas depois.
        </p>
      </div>

      @if (loading()) {
        <app-loading-spinner />
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-space-lg">
          <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg grid grid-cols-1 md:grid-cols-2 gap-space-md">
            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="numero">Número da nota <span class="text-error">*</span></label>
              <input id="numero" formControlName="numero" type="text"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                placeholder="Ex: 2026-10-001" />
              @if (form.controls.numero.invalid && form.controls.numero.touched) {
                <span class="font-caption text-caption text-error">O número é obrigatório.</span>
              }
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="dataEnvio">Data de envio</label>
              <input id="dataEnvio" formControlName="dataEnvio" type="date"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-numeric-table outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20" />
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="congregacao">Congregação <span class="text-error">*</span></label>
              <select id="congregacao" formControlName="congregacaoId"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer">
                <option value="" disabled>Selecione...</option>
                @for (c of congregacoes(); track c.id) {
                  <option [value]="c.id">{{ c.nome }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="idioma">Idioma</label>
              <select id="idioma" formControlName="idiomaId"
                class="w-full h-11 px-space-md bg-surface-container-low rounded-lg font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 cursor-pointer">
                <option value="">Não indicado</option>
                @for (i of idiomas(); track i.id) {
                  <option [value]="i.id">{{ i.nome }}</option>
                }
              </select>
            </div>

            <div class="flex flex-col gap-1.5 md:col-span-2">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="mensagem">Mensagem da Betel</label>
              <textarea id="mensagem" formControlName="mensagemBetel" rows="2"
                class="w-full bg-surface-container-low rounded-lg p-3 font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 resize-none"
                placeholder="Ex: quantidade reduzida por falta de stock"></textarea>
            </div>

            <div class="flex flex-col gap-1.5 md:col-span-2">
              <label class="font-headline-sm text-headline-sm text-on-surface" for="observacoes">Observações</label>
              <textarea id="observacoes" formControlName="observacoes" rows="2"
                class="w-full bg-surface-container-low rounded-lg p-3 font-body-md outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 resize-none"
                placeholder="Notas internas"></textarea>
            </div>
          </div>

          <div class="bg-surface-container-lowest rounded-xl shadow-sm p-space-lg">
            <div class="flex items-center justify-between mb-space-sm">
              <div>
                <h2 class="font-headline-sm text-headline-sm text-on-surface">Itens da remessa</h2>
                <p class="font-caption text-caption text-on-surface-variant">Um item por publicação; some as caixas na mesma linha.</p>
              </div>
              <span class="font-numeric-badge text-numeric-badge px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
                {{ itens().length }} itens · {{ total() }} unid.
              </span>
            </div>

            <div class="flex flex-col sm:flex-row gap-space-sm items-stretch sm:items-end mb-space-md">
              <div class="flex flex-col gap-1.5 flex-1">
                <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Publicação</label>
                <select [formControl]="publicacaoControl"
                  class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-body-sm outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer">
                  <option value="">Selecione uma publicação...</option>
                  @for (p of publicacoes(); track p.id) {
                    <option [value]="p.id">{{ p.nome }}{{ p.codigo ? ' — ' + p.codigo : '' }}</option>
                  }
                </select>
              </div>
              <div class="flex flex-col gap-1.5 w-full sm:w-32">
                <label class="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-semibold">Quantidade</label>
                <input type="number" min="1" [formControl]="quantidadeControl"
                  class="h-10 px-space-md rounded-lg bg-surface-container-low text-on-surface font-numeric-table outline-none focus:ring-2 focus:ring-primary/20" />
              </div>
              <button type="button" (click)="adicionarItem()"
                class="h-10 px-space-lg rounded-lg bg-secondary-container text-on-secondary-container font-body-sm font-semibold hover:bg-secondary-container/80 transition-colors">
                Adicionar
              </button>
            </div>

            @if (itens().length === 0) {
              <div class="py-8 text-center font-body-sm text-outline bg-surface-container-low rounded-lg">
                Ainda não adicionou itens.
              </div>
            } @else {
              <div class="overflow-x-auto">
                <table class="w-full text-left">
                  <thead>
                    <tr class="bg-surface-container-low text-on-surface-variant font-table-header text-table-header uppercase tracking-wider">
                      <th class="py-2 px-space-md font-semibold">Publicação</th>
                      <th class="py-2 px-space-md font-semibold text-right">Quantidade</th>
                      <th class="py-2 px-space-md"></th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-container font-body-sm">
                    @for (item of itens(); track item.publicacaoId; let i = $index) {
                      <tr>
                        <td class="py-2 px-space-md">
                          <div class="font-medium text-on-surface">{{ item.nome }}</div>
                          @if (item.codigo) {
                            <div class="font-caption text-caption text-on-surface-variant">{{ item.codigo }}</div>
                          }
                        </td>
                        <td class="py-2 px-space-md text-right">
                          <input type="number" min="1" [value]="item.quantidadeEnviada"
                            (change)="setQuantidade(i, $event)"
                            class="w-24 text-right bg-surface-container-low rounded px-2 py-1 font-numeric-table outline-none focus:ring-2 focus:ring-primary/30" />
                        </td>
                        <td class="py-2 px-space-md text-right">
                          <button type="button" (click)="removerItem(i)"
                            class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container transition-colors">
                            <span class="material-symbols-outlined text-[18px]">close</span>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>

          <div class="flex items-center justify-end gap-space-md">
            <a routerLink="/remessas"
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
              Guardar remessa
            </button>
          </div>
        </form>
      }
    </div>
  `
})
export class RemessaFormComponent {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(RemessaService);
  private pubService = inject(PublicacaoService);
  private congService = inject(CongregacaoService);
  private idiomaService = inject(IdiomaService);
  private notify = inject(NotificationService);

  isEdit = false;
  private remessaId: string | null = null;
  loading = signal(true);
  saving = signal(false);
  publicacoes = signal<Publicacao[]>([]);
  congregacoes = signal<{ id: string; nome: string }[]>([]);
  idiomas = signal<Idioma[]>([]);
  itens = signal<ItemForm[]>([]);

  publicacaoControl = new FormControl('');
  quantidadeControl = new FormControl(1);

  form = this.fb.group({
    numero: ['', Validators.required],
    dataEnvio: [todayIso()],
    congregacaoId: ['', Validators.required],
    idiomaId: [''],
    mensagemBetel: [''],
    observacoes: [''],
  });

  constructor() {
    this.pubService.getAll().subscribe(pubs => this.publicacoes.set(pubs));
    this.congService.getAll().subscribe(congs => {
      this.congregacoes.set(congs);
      if (!this.isEdit && !this.form.controls.congregacaoId.value && congs.length > 0) {
        this.form.controls.congregacaoId.setValue(congs[0].id);
      }
    });
    this.idiomaService.getAll().subscribe(idiomas => this.idiomas.set(idiomas));

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.remessaId = id;
      this.service.getById(id).subscribe({
        next: (r) => {
          if (r.estado !== 'EmTransito') {
            this.notify.error('Só é possível editar remessas em trânsito');
            this.router.navigate(['/remessas', id]);
            return;
          }
          this.form.patchValue({
            numero: r.numero,
            dataEnvio: r.dataEnvio ? r.dataEnvio.substring(0, 10) : '',
            congregacaoId: r.congregacaoId,
            idiomaId: r.idiomaId ?? '',
            mensagemBetel: r.mensagemBetel ?? '',
            observacoes: r.observacoes ?? '',
          });
          this.itens.set(r.itens.map(i => ({
            publicacaoId: i.publicacaoId,
            nome: i.publicacaoNome,
            codigo: i.codigo,
            quantidadeEnviada: i.quantidadeEnviada,
            quantidadeRecebida: i.quantidadeRecebida,
            divergencia: i.divergencia,
            observacao: i.observacao,
          })));
          this.loading.set(false);
        },
        error: () => {
          this.notify.error('Erro ao carregar a remessa');
          this.router.navigate(['/remessas']);
        }
      });
    } else {
      this.loading.set(false);
    }
  }

  adicionarItem() {
    const pubId = this.publicacaoControl.value;
    const qty = Number(this.quantidadeControl.value ?? 0);

    if (!pubId) {
      this.notify.error('Selecione uma publicação');
      return;
    }
    if (qty <= 0) {
      this.notify.error('Quantidade deve ser maior que zero');
      return;
    }
    if (this.itens().some(i => i.publicacaoId === pubId)) {
      this.notify.error('Esta publicação já está na remessa');
      return;
    }

    const pub = this.publicacoes().find(p => p.id === pubId);
    if (!pub) return;

    this.itens.update(list => [...list, {
      publicacaoId: pub.id,
      nome: pub.nome,
      codigo: pub.codigo,
      quantidadeEnviada: qty,
      quantidadeRecebida: qty,
      divergencia: 'Nenhuma',
      observacao: null,
    }]);
    this.publicacaoControl.setValue('');
    this.quantidadeControl.setValue(1);
  }

  removerItem(index: number) {
    this.itens.update(list => list.filter((_, i) => i !== index));
  }

  setQuantidade(index: number, event: Event) {
    const qty = Number((event.target as HTMLInputElement).value);
    this.itens.update(list => list.map((item, i) => {
      if (i !== index) return item;
      const quantidade = qty > 0 ? qty : 1;
      return {
        ...item,
        quantidadeEnviada: quantidade,
        quantidadeRecebida: quantidade,
        divergencia: 'Nenhuma' as TipoDivergencia,
        observacao: null,
      };
    }));
  }

  total(): number {
    return this.itens().reduce((sum, i) => sum + i.quantidadeEnviada, 0);
  }

  onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.itens().length === 0) {
      this.notify.error('Adicione pelo menos um item');
      return;
    }

    const v = this.form.value;
    const payload: CriarRemessaRequest = {
      numero: v.numero!.trim(),
      dataEnvio: v.dataEnvio || null,
      congregacaoId: v.congregacaoId!,
      idiomaId: v.idiomaId || null,
      mensagemBetel: v.mensagemBetel?.trim() || null,
      observacoes: v.observacoes?.trim() || null,
      itens: this.itens().map<RemessaItemRequest>(i => ({
        publicacaoId: i.publicacaoId,
        quantidadeEnviada: i.quantidadeEnviada,
        quantidadeRecebida: i.quantidadeRecebida,
        divergencia: i.divergencia,
        observacao: i.observacao ?? undefined,
      })),
    };

    this.saving.set(true);
    const request = this.isEdit
      ? this.service.update(this.remessaId!, payload)
      : this.service.create(payload);

    request.subscribe({
      next: (r) => {
        this.saving.set(false);
        this.notify.success(this.isEdit ? 'Remessa atualizada' : 'Remessa criada');
        this.router.navigate(['/remessas', r.id]);
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.error(err?.error?.error ?? 'Erro ao guardar a remessa');
      }
    });
  }
}
