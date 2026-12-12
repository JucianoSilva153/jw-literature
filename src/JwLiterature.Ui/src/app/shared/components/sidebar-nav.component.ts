import { Component, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-sidebar-nav',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (open()) {
      <div class="fixed inset-0 bg-on-surface/50 z-40 lg:hidden" (click)="close.emit()"></div>
    }
    <aside
      [class]="'fixed left-0 top-0 h-dvh w-64 bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-50 flex flex-col justify-between select-none transition-transform duration-300 ease-in-out ' + (open() ? 'translate-x-0 lg:translate-x-0' : '-translate-x-full lg:translate-x-0')">
      <div class="flex flex-col flex-1 overflow-y-auto">
        <!-- Logo -->
        <div class="h-14 px-margin flex items-center gap-space-sm bg-surface-container-low">
          <div class="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <span class="material-symbols-outlined text-on-primary text-[18px]">menu_book</span>
          </div>
          <div class="flex flex-col">
            <span class="font-headline-sm text-headline-sm text-on-surface leading-tight">Publicações</span>
            <span class="font-caption text-caption text-on-surface-variant leading-none">Gestão de Stock</span>
          </div>
        </div>
        <!-- Navigation -->
        <nav class="flex-1 px-space-sm py-space-md flex flex-col gap-space-xs">
          @for (item of navItems; track item.path) {
            <a
              [routerLink]="item.path"
              (click)="navigate()"
              [class]="isActive(item)
                ? 'flex items-center px-space-md py-space-sm rounded-lg bg-primary-container text-on-primary-container font-medium transition-colors font-body-md text-body-md'
                : 'flex items-center px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors font-body-md text-body-md'">
              <span class="material-symbols-outlined text-[20px] mr-2">{{ item.icon }}</span>
              {{ item.label }}
            </a>
          }
        </nav>
      </div>
      <!-- Logout -->
      <div class="p-space-sm bg-surface-container-low">
        <a routerLink="/login"
           (click)="navigate()"
           class="flex items-center px-space-md py-space-sm rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors font-body-md text-body-md">
          <span class="material-symbols-outlined text-[20px] mr-2">logout</span>
          Sair
        </a>
      </div>
    </aside>
  `
})
export class SidebarNavComponent {
  private router = inject(Router);

  open = input(false);
  close = output<void>();

  navItems = [
    { path: '/', label: 'Dashboard', icon: 'dashboard' },
    { path: '/catalogo', label: 'Catálogo', icon: 'library_books' },
    { path: '/congregacoes', label: 'Congregações', icon: 'church' },
    { path: '/movimentos', label: 'Movimentos', icon: 'swap_horiz' },
    { path: '/remessas', label: 'Remessas', icon: 'local_shipping' },
    { path: '/entregas', label: 'Entregas', icon: 'handshake' },
    { path: '/stock', label: 'Stock Atual', icon: 'inventory_2' },
    { path: '/pedidos', label: 'Pedidos', icon: 'shopping_cart' },
    { path: '/pedidos/recorrentes', label: 'Recorrências', icon: 'repeat' },
    { path: '/contagem-fisica', label: 'Contagem Física', icon: 'countertops' },
    { path: '/relatorio-mensal', label: 'Relatório Mensal', icon: 'summarize' },
    { path: '/fechos', label: 'Fechos', icon: 'event_available' },
    { path: '/categorias', label: 'Categorias', icon: 'folder' },
    { path: '/backup', label: 'Backups', icon: 'database' },
  ];

  isActive(item: { path: string }): boolean {
    if (item.path === '/') {
      return this.router.url === '/';
    }
    return this.router.url.startsWith(item.path);
  }

  navigate() {
    this.close.emit();
  }
}