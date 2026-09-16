import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SidebarNavComponent } from './sidebar-nav.component';
import { ToastComponent } from './toast.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, SidebarNavComponent, ToastComponent, ReactiveFormsModule],
  template: `
    <app-sidebar-nav [open]="sidebarOpen()" (close)="sidebarOpen.set(false)" />
    <div class="lg:pl-64">
      <header class="fixed top-0 left-0 lg:left-64 right-0 h-14 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center gap-space-sm px-margin-mobile md:px-margin">
        <button
          class="lg:hidden w-9 h-9 -ml-space-xs rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
          aria-label="Abrir menu"
          (click)="sidebarOpen.set(true)">
          <span class="material-symbols-outlined text-[22px]">menu</span>
        </button>
        <form class="flex items-center gap-space-sm bg-surface-container-lowest px-space-md py-space-xs rounded-lg shadow-[0_1px_4px_rgba(0,0,0,0.02)] flex-1 min-w-0 max-w-sm" (submit)="search($event)">
          <span class="material-symbols-outlined text-outline text-[18px] shrink-0">search</span>
          <input
            [formControl]="searchControl"
            (keydown.escape)="searchControl.setValue('')"
            #searchInput
            class="bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none w-full min-w-0"
            placeholder="Pesquisar publicações, códigos... (Ctrl+K)"
            type="text" />
        </form>
        <div class="flex items-center gap-space-sm ml-auto">
          <div class="flex items-center gap-space-xs">
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors" title="Notificações">
              <span class="material-symbols-outlined text-[20px]">notifications</span>
            </button>
          </div>
          <div class="hidden sm:block h-4 w-[1px] bg-surface-container-highest"></div>
          <div class="flex items-center gap-space-sm">
            <div class="text-right hidden sm:block">
              <div class="font-body-sm text-body-sm font-semibold text-on-surface leading-tight">Operador Central</div>
              <div class="font-caption text-caption text-on-surface-variant">Depósito Principal</div>
            </div>
            <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </div>
      </header>
      <main class="relative pt-14 w-full px-margin-mobile md:px-margin py-margin bg-surface min-h-screen">
        <router-outlet />
      </main>
    </div>
    <app-toast />
  `
})
export class AppShellComponent {
  private router = inject(Router);
  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;
  searchControl = new FormControl('');
  sidebarOpen = signal(false);

  constructor() {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.searchInput?.nativeElement.focus();
      }
    });
  }

  search(event: Event) {
    event.preventDefault();
    const term = (this.searchControl.value ?? '').trim();
    this.router.navigate(['/catalogo'], { queryParams: term ? { q: term } : {} });
  }
}