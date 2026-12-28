import { Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ThemeService } from '../../core/services/theme.service';
import { SidebarNavComponent } from './sidebar-nav.component';
import { ToastComponent } from './toast.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, SidebarNavComponent, ToastComponent, ReactiveFormsModule],
  host: { '(window:keydown)': 'atalho($event)' },
  template: `
    <app-sidebar-nav [open]="sidebarOpen()" (close)="sidebarOpen.set(false)" />
    <div class="lg:pl-60">
      <header class="fixed top-0 left-0 lg:left-60 right-0 h-14 bg-surface-container-lowest z-30 flex items-center gap-space-sm px-margin-mobile md:px-space-xl">
        <button
          class="lg:hidden w-11 h-11 -ml-space-sm rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors"
          aria-label="Abrir menu"
          (click)="sidebarOpen.set(true)">
          <span class="material-symbols-outlined text-[24px]">menu</span>
        </button>
        @if (!noPainel()) {
          <form class="flex items-center gap-space-sm bg-surface-container px-space-md h-10 rounded-lg flex-1 min-w-0 max-w-md focus-within:ring-2 focus-within:ring-link" (submit)="search($event)">
            <span class="material-symbols-outlined text-on-surface-variant text-[20px] shrink-0">search</span>
            <input
              [formControl]="searchControl"
              (keydown.escape)="searchControl.setValue('')"
              data-pesquisa
              aria-label="Pesquisar publicações"
              class="bg-transparent text-body-sm text-on-surface placeholder:text-on-surface-variant outline-none w-full min-w-0"
              placeholder="Pesquisar publicações ou códigos (Ctrl+K)"
              type="text" />
          </form>
        } @else {
          <span class="text-body-lg text-on-surface">Painel</span>
        }
        <div class="flex items-center gap-space-sm ml-auto">
          <span class="text-body-sm text-on-surface-variant hidden sm:block">Depósito Principal</span>
          <button
            class="w-11 h-11 rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors"
            [attr.aria-label]="theme.tema() === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'"
            [title]="theme.tema() === 'dark' ? 'Tema claro' : 'Tema escuro'"
            (click)="theme.alternar()">
            <span class="material-symbols-outlined text-[22px]">{{ theme.tema() === 'dark' ? 'light_mode' : 'dark_mode' }}</span>
          </button>
        </div>
      </header>
      <main class="relative w-full px-margin-mobile md:px-space-xl pt-20 md:pt-[5.5rem] pb-margin bg-surface text-on-surface min-h-screen">
        <router-outlet />
      </main>
    </div>
    <app-toast />
  `
})
export class AppShellComponent {
  private router = inject(Router);
  theme = inject(ThemeService);
  searchControl = new FormControl('');
  sidebarOpen = signal(false);

  /** O painel tem a sua própria pesquisa, por isso o cabeçalho não a repete. */
  noPainel(): boolean {
    return this.router.url.split(/[?#]/)[0] === '/';
  }

  atalho(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.querySelector<HTMLInputElement>('[data-pesquisa]')?.focus();
    }
  }

  search(event: Event) {
    event.preventDefault();
    const term = (this.searchControl.value ?? '').trim();
    this.router.navigate(['/catalogo'], { queryParams: term ? { q: term } : {} });
  }
}
