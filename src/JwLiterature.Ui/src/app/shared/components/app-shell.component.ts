import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarNavComponent } from './sidebar-nav.component';
import { ToastComponent } from './toast.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, SidebarNavComponent, ToastComponent],
  template: `
    <app-sidebar-nav />
    <div class="pl-64">
      <header class="fixed top-0 left-64 right-0 h-14 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-40 flex items-center justify-between px-margin">
        <div class="flex items-center gap-space-sm bg-surface-container-lowest px-space-md py-space-xs rounded-lg shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
          <span class="material-symbols-outlined text-outline text-[18px]">search</span>
          <input
            class="bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none w-72"
            placeholder="Pesquisar publicações, códigos... (Ctrl+K)"
            type="text" />
        </div>
        <div class="flex items-center gap-space-md">
          <div class="flex items-center gap-space-xs">
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors" title="Notificações">
              <span class="material-symbols-outlined text-[20px]">notifications</span>
            </button>
          </div>
          <div class="h-4 w-[1px] bg-surface-container-highest"></div>
          <div class="flex items-center gap-space-sm">
            <div class="text-right hidden sm:block">
              <div class="font-body-sm text-body-sm font-semibold text-on-surface leading-tight">Operador Central</div>
              <div class="font-caption text-caption text-on-surface-variant">Depósito Principal</div>
            </div>
            <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </div>
      </header>
      <main class="relative pt-14 w-full px-margin py-margin bg-surface min-h-screen">
        <router-outlet />
      </main>
    </div>
    <app-toast />
  `
})
export class AppShellComponent {}
