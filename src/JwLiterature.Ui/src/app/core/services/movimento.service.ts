import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TipoMovimento =
  | 'Entrada'
  | 'SaidaPublicador'
  | 'SaidaUsoGeral'
  | 'Cedencia'
  | 'Ajuste'
  | 'Devolucao'
  | 'Transferencia';

export type OrigemMovimento = 'Deposito' | 'Balcao' | 'Remessa' | 'Contagem' | 'Entrega' | 'Manual';

export interface Movimento {
  id: string;
  data: string;
  tipo: TipoMovimento;
  publicacaoId: string;
  publicacaoNome: string | null;
  congregacaoId: string;
  congregacaoNome: string | null;
  publicador: string | null;
  quantidade: number;
  observacoes: string | null;
  origem: OrigemMovimento | null;
  origemLabel: string;
  canceladoEm: string | null;
  canceladoMotivo: string | null;
  cancelado: boolean;
}

export interface MovimentoRequest {
  data: string;
  tipo: TipoMovimento;
  publicacaoId: string;
  congregacaoId: string;
  publicador?: string;
  quantidade: number;
  origem?: OrigemMovimento;
  observacoes?: string;
}

@Injectable({ providedIn: 'root' })
export class MovimentoService {
  constructor(private http: HttpClient) {}

  getAll(filters?: {
    publicacaoId?: string;
    tipo?: string;
    de?: string;
    ate?: string;
    incluirCancelados?: boolean;
  }): Observable<Movimento[]> {
    let params = new HttpParams();
    if (filters?.publicacaoId) params = params.set('publicacaoId', filters.publicacaoId);
    if (filters?.tipo) params = params.set('tipo', filters.tipo);
    if (filters?.de) params = params.set('de', filters.de);
    if (filters?.ate) params = params.set('ate', filters.ate);
    if (filters?.incluirCancelados !== undefined) {
      params = params.set('incluirCancelados', String(filters.incluirCancelados));
    }
    return this.http.get<Movimento[]>('/api/Movimentos', { params });
  }

  create(data: MovimentoRequest): Observable<Movimento> {
    return this.http.post<Movimento>('/api/Movimentos', data);
  }

  cancelar(id: string, motivo: string): Observable<Movimento> {
    return this.http.post<Movimento>(`/api/Movimentos/${id}/cancelar`, { motivo });
  }
}
