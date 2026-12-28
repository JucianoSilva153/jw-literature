import { Injectable, signal } from '@angular/core';

export type Tema = 'dark' | 'light';

const CHAVE = 'jw-literature.tema';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly tema = signal<Tema>(this.lerGuardado());

  constructor() {
    this.aplicar(this.tema());
  }

  alternar() {
    const novo: Tema = this.tema() === 'dark' ? 'light' : 'dark';
    this.tema.set(novo);
    this.aplicar(novo);
    try {
      localStorage.setItem(CHAVE, novo);
    } catch {
      // Sem armazenamento local, a escolha vale só até recarregar a página.
    }
  }

  private lerGuardado(): Tema {
    try {
      return localStorage.getItem(CHAVE) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }

  private aplicar(tema: Tema) {
    document.documentElement.dataset['theme'] = tema;
  }
}
