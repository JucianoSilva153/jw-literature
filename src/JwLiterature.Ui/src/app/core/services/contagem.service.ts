import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ContagemFisica {
  id: string;
  data: string;
  publicacaoId: string;
  publicacaoNome: string;
  congregacaoId?: string;
  congregacaoNome?: string;
  quantidadeContada: number;
  quantidadeBalcao: number;
  quantidadeDeposito: number;
  quantidadeCalculadaNoMomento: number;
  saldoBalcaoCalculado: number;
  saldoDepositoCalculado: number;
  diferenca: number;
  diferencaBalcao: number;
  diferencaDeposito: number;
}

export interface ContagemFisicaRequest {
  data: string;
  publicacaoId: string;
  congregacaoId: string;
  quantidadeContada: number;
  quantidadeBalcao?: number;
  quantidadeDeposito?: number;
  observacoes?: string;
}

@Injectable({ providedIn: 'root' })
export class ContagemService {
  constructor(private http: HttpClient) {}

  getAll(filters?: { publicacaoId?: string; de?: string; ate?: string }): Observable<ContagemFisica[]> {
    let params = new HttpParams();
    if (filters?.publicacaoId) params = params.set('publicacaoId', filters.publicacaoId);
    if (filters?.de) params = params.set('de', filters.de);
    if (filters?.ate) params = params.set('ate', filters.ate);
    return this.http.get<ContagemFisica[]>('/api/ContagensFisicas', { params });
  }

  create(data: ContagemFisicaRequest): Observable<ContagemFisica> {
    return this.http.post<ContagemFisica>('/api/ContagensFisicas', data);
  }
}
