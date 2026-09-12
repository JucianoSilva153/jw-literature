import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <body class="bg-surface font-body-md text-on-surface antialiased min-h-screen flex items-center justify-center">
      <main class="w-full">
        <div class="flex flex-col w-full items-center justify-center p-gutter">
          <div class="relative w-full max-w-md">
            <div class="absolute -top-10 -left-10 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>
            <div class="absolute -bottom-8 -right-8 w-44 h-44 bg-secondary-container/20 rounded-full blur-2xl pointer-events-none"></div>
            <div class="relative bg-surface-container-lowest rounded-xl shadow-xl p-space-xl flex flex-col gap-6">
              <!-- Brand -->
              <div class="flex flex-col items-center text-center gap-3">
                <div class="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-1">
                  <span class="material-symbols-outlined text-2xl" style="font-variation-settings: 'FILL' 1">menu_book</span>
                </div>
                <div class="flex flex-col gap-1">
                  <span class="font-caption text-caption text-outline tracking-wider uppercase font-semibold">Acesso Interno</span>
                  <h1 class="font-headline-lg text-headline-lg text-on-surface tracking-tight">Gestão de Inventário</h1>
                  <p class="font-body-sm text-body-sm text-on-surface-variant">Publicações &amp; Logística Editorial</p>
                </div>
              </div>
              <!-- Form -->
              <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4 mt-2">
                <div class="flex flex-col gap-1.5">
                  <label class="font-table-header text-table-header text-on-surface-variant flex items-center justify-between" for="username">
                    <span>Utilizador</span>
                    <span class="font-caption text-caption text-outline">ID Operacional</span>
                  </label>
                  <div class="relative flex items-center">
                    <span class="material-symbols-outlined absolute left-3 text-outline text-lg pointer-events-none">badge</span>
                    <input
                      id="username"
                      formControlName="username"
                      autocomplete="username"
                      class="w-full h-10 pl-10 pr-3 rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md placeholder:text-outline-variant focus:outline-none focus:bg-surface-bright shadow-sm transition-all"
                      placeholder="ex: admin"
                      type="text" />
                  </div>
                </div>
                <div class="flex flex-col gap-1.5">
                  <label class="font-table-header text-table-header text-on-surface-variant flex items-center justify-between" for="password">
                    <span>Password</span>
                    <span class="font-caption text-caption text-outline">Código de Acesso</span>
                  </label>
                  <div class="relative flex items-center">
                    <span class="material-symbols-outlined absolute left-3 text-outline text-lg pointer-events-none">lock</span>
                    <input
                      id="password"
                      formControlName="password"
                      autocomplete="current-password"
                      class="w-full h-10 pl-10 pr-10 rounded-lg bg-surface-container-lowest text-on-surface font-body-md text-body-md placeholder:text-outline-variant focus:outline-none focus:bg-surface-bright shadow-sm transition-all"
                      placeholder="••••••••••••"
                      [type]="showPassword ? 'text' : 'password'" />
                    <button (click)="showPassword = !showPassword" type="button"
                      class="absolute right-2.5 p-1 rounded-md text-outline hover:text-on-surface focus:outline-none">
                      <span class="material-symbols-outlined text-lg block">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  [disabled]="loading"
                  class="w-full h-11 mt-2 bg-primary text-on-primary font-headline-sm text-headline-sm rounded-lg shadow-sm hover:bg-primary-container active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                  @if (loading) {
                    <span class="material-symbols-outlined text-lg animate-spin">progress_activity</span>
                  }
                  <span>{{ loading ? 'A autenticar...' : 'Entrar no Sistema' }}</span>
                  @if (!loading) {
                    <span class="material-symbols-outlined text-lg">arrow_forward</span>
                  }
                </button>
                @if (errorMsg) {
                  <div class="flex items-center gap-2.5 p-3 rounded-lg bg-error-container text-on-error-container text-left shadow-sm">
                    <span class="material-symbols-outlined text-error text-xl shrink-0">error</span>
                    <div class="flex flex-col flex-1 min-w-0">
                      <span class="font-caption text-caption font-semibold text-error uppercase tracking-wider">Falha de Autenticação</span>
                      <span class="font-body-sm text-body-sm text-on-error-container truncate">{{ errorMsg }}</span>
                    </div>
                    <button (click)="errorMsg = ''" type="button" class="text-on-error-container/70 hover:text-on-error-container p-0.5">
                      <span class="material-symbols-outlined text-base block">close</span>
                    </button>
                  </div>
                }
              </form>
              <!-- Footer -->
              <div class="flex items-center justify-between pt-3 text-outline">
                <div class="flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-tertiary"></span>
                  <span class="font-caption text-caption">Nó Central: Online</span>
                </div>
                <span class="font-numeric-badge text-numeric-badge">v1.0.0</span>
              </div>
            </div>
            <div class="text-center mt-4">
              <p class="font-caption text-caption text-outline flex items-center justify-center gap-1">
                <span class="material-symbols-outlined text-xs">verified_user</span>
                Sessão cifrada ponto a ponto (AES-256)
              </p>
            </div>
          </div>
        </div>
      </main>
    </body>
  `
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private notify = inject(NotificationService);

  form = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  loading = false;
  errorMsg = '';
  showPassword = false;

  onSubmit() {
    if (this.form.invalid) return;
    this.loading = true;
    this.errorMsg = '';

    const { username, password } = this.form.value;
    this.authService.login(username!, password!).subscribe({
      next: () => {
        this.notify.success('Sessão iniciada com sucesso');
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading = false;
        this.errorMsg = err.error?.error || 'Credenciais inválidas. Verifique os dados introduzidos.';
      }
    });
  }
}
