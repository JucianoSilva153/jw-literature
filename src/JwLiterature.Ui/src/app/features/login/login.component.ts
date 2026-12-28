import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <main class="min-h-dvh bg-surface text-on-surface flex sm:items-center sm:justify-center sm:p-gutter">
      <div class="w-full sm:max-w-md flex flex-col sm:rounded-xl sm:overflow-hidden sm:bg-surface-container-lowest">
        <div class="bg-brand text-on-brand px-space-xl pt-16 sm:pt-space-xl pb-space-xl flex flex-col gap-space-md">
          <span class="material-symbols-outlined text-[52px]!" aria-hidden="true">menu_book</span>
          <h1 class="text-[30px] leading-9 font-semibold">JW Literature</h1>
        </div>
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-space-xl flex flex-col gap-space-lg">
          <div class="flex flex-col gap-1.5">
            <label class="text-body-sm text-on-surface-variant" for="username">Utilizador</label>
            <input
              id="username"
              formControlName="username"
              autocomplete="username"
              class="w-full h-12 px-3.5 rounded-lg border border-outline bg-surface-container text-on-surface text-body-lg"
              type="text" />
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="text-body-sm text-on-surface-variant" for="password">Password</label>
            <div class="relative">
              <input
                id="password"
                formControlName="password"
                autocomplete="current-password"
                class="w-full h-12 pl-3.5 pr-12 rounded-lg border border-outline bg-surface-container text-on-surface text-body-lg"
                [type]="showPassword ? 'text' : 'password'" />
              <button (click)="showPassword = !showPassword" type="button"
                [attr.aria-label]="showPassword ? 'Esconder password' : 'Mostrar password'"
                class="absolute right-0.5 top-0.5 w-11 h-11 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface">
                <span class="material-symbols-outlined text-[22px]">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
              </button>
            </div>
          </div>
          @if (errorMsg()) {
            <p role="alert" class="p-space-md rounded-lg bg-error-container text-on-error-container text-body-sm">{{ errorMsg() }}</p>
          }
          <button
            type="submit"
            [disabled]="loading()"
            class="w-full h-12 mt-space-xs bg-primary text-on-primary text-body-lg font-semibold rounded-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-50">
            {{ loading() ? 'A entrar...' : 'Entrar' }}
          </button>
        </form>
        <p class="mt-auto px-space-xl pb-space-xl text-body-sm text-on-surface-variant">
          Aplicação não oficial, para apoio às Testemunhas de Jeová.
        </p>
      </div>
    </main>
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

  loading = signal(false);
  errorMsg = signal('');
  showPassword = false;

  onSubmit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMsg.set('');

    const { username, password } = this.form.value;
    this.authService.login(username!, password!).subscribe({
      next: () => {
        this.notify.success('Sessão iniciada com sucesso');
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.error || 'Credenciais inválidas. Verifique os dados introduzidos.');
      }
    });
  }
}
