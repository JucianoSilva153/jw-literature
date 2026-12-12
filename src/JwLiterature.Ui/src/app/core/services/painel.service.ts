import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type SeveridadePainel = 'Ok' | 'Info' | 'Alerta' | 'Critico';

export interface PainelItem {
  titulo: string;
  detalhe: string | null;
  severidade: SeveridadePainel;
  link: string | null;
}

export interface PainelBloco {
  chave: string;
  titulo: string;
  severidade: SeveridadePainel;
  contagem: number;
  link: string | null;
  itens: PainelItem[];
}

export interface PainelResumo {
  criticos: number;
  alertas: number;
  informacoes: number;
  ok: number;
}

export interface Painel {
  geradoEm: string;
  resumo: PainelResumo;
  blocos: PainelBloco[];
}

@Injectable({ providedIn: 'root' })
export class PainelService {
  constructor(private http: HttpClient) {}

  get(): Observable<Painel> {
    return this.http.get<Painel>('/api/Painel');
  }
}
