import { Component, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

interface NavItem {
  path: string;
  label: string;
}

interface NavGroup {
  titulo: string | null;
  itens: NavItem[];
}

@Component({
  selector: 'app-sidebar-nav',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (open()) {
      <div class="fixed inset-0 bg-scrim/60 z-40 lg:hidden" (click)="close.emit()"></div>
    }
    <aside
      [class]="'fixed left-0 top-0 h-dvh w-60 bg-surface-container-lowest z-50 flex flex-col select-none transition-[transform,visibility] duration-300 ease-in-out lg:visible lg:translate-x-0 ' + (open() ? 'translate-x-0' : 'invisible -translate-x-full')">
      <a routerLink="/" (click)="close.emit()" class="h-14 shrink-0 px-4 flex items-center gap-2.5 bg-brand text-on-brand">
        <span class="material-symbols-outlined text-[26px]" aria-hidden="true">menu_book</span>
        <span class="text-[17px] font-semibold">JW Literature</span>
      </a>
      <nav aria-label="Principal" class="flex-1 overflow-y-auto py-3 flex flex-col">
        @for (grupo of grupos; track grupo.titulo) {
          @if (grupo.titulo) {
            <h2 class="px-4 pt-3 pb-1 text-[13px] font-bold text-on-surface">{{ grupo.titulo }}</h2>
          }
          @for (item of grupo.itens; track item.path) {
            <a
              [routerLink]="item.path"
              (click)="close.emit()"
              [attr.aria-current]="isActive(item) ? 'page' : null"
              [class]="'flex items-center min-h-11 lg:min-h-9 px-4 text-[14px] transition-colors ' + (isActive(item)
                ? 'bg-surface-container-high text-on-surface font-semibold'
                : 'text-link hover:bg-surface-container-low')">
              {{ item.label }}
            </a>
          }
        }
      </nav>
      <div class="py-2 shrink-0 border-t border-outline-variant/30">
        <button type="button" (click)="sair()" [disabled]="aSair()"
           class="w-full flex items-center min-h-11 px-4 text-[14px] text-link hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-50">
          Sair
        </button>
        @if (erroSair()) {
          <p role="alert" class="px-4 pb-2 text-[12px] text-error">Não foi possível terminar a sessão. Tente novamente.</p>
        }
        <p class="px-4 pb-1 text-[12px] text-on-surface-variant">Aplicação não oficial.</p>
      </div>
    </aside>
  `
})
export class SidebarNavComponent {
  private router = inject(Router);
  private auth = inject(AuthService);

  open = input(false);
  close = output<void>();
  aSair = signal(false);
  erroSair = signal(false);

  grupos: NavGroup[] = [
    { titulo: null, itens: [{ path: '/', label: 'Painel' }] },
    {
      titulo: 'Stock',
      itens: [
        { path: '/stock', label: 'Stock atual' },
        { path: '/catalogo', label: 'Catálogo' },
        { path: '/movimentos', label: 'Movimentos' },
        { path: '/contagem-fisica', label: 'Contagem física' },
      ]
    },
    {
      titulo: 'Pedidos',
      itens: [
        { path: '/pedidos', label: 'Pedidos' },
        { path: '/pedidos/recorrentes', label: 'Recorrências' },
        { path: '/remessas', label: 'Remessas' },
        { path: '/entregas', label: 'Entregas' },
      ]
    },
    {
      titulo: 'Fecho',
      itens: [
        { path: '/fechos', label: 'Fechos' },
        { path: '/relatorio-mensal', label: 'Relatório mensal' },
      ]
    },
    {
      titulo: 'Gestão',
      itens: [
        { path: '/congregacoes', label: 'Congregações' },
        { path: '/categorias', label: 'Categorias' },
        { path: '/backup', label: 'Backups' },
      ]
    },
  ];

  private itens = this.grupos.flatMap(g => g.itens);

  /** Só vai para o login depois de o servidor terminar a sessão. */
  sair() {
    this.aSair.set(true);
    this.erroSair.set(false);
    this.auth.logout().subscribe({
      next: () => {
        this.close.emit();
        this.router.navigate(['/login']);
      },
      error: () => {
        this.aSair.set(false);
        this.erroSair.set(true);
      }
    });
  }

  /** O item ativo é o de caminho mais longo: em /pedidos/recorrentes só "Recorrências" fica marcado. */
  isActive(item: NavItem): boolean {
    const url = this.router.url.split(/[?#]/)[0];
    const ativo = this.itens
      .filter(i => url === i.path || (i.path !== '/' && url.startsWith(i.path + '/')))
      .sort((a, b) => b.path.length - a.path.length)[0];
    return ativo?.path === item.path;
  }
}
