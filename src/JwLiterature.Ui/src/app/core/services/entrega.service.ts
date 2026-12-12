import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type SentidoEntrega = 'Cedencia' | 'Devolucao';

export interface EntregaItem {
  id: string;
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  quantidade: number;
}

export interface EntregaResumo {
  id: string;
  data: string;
  congregacaoId: string;
  congregacaoNome: string;
  sentido: SentidoEntrega;
  entreguePor: string | null;
  totalItens: number;
  totalVolumes: number;
  canceladoEm: string | null;
  canceladoMotivo: string | null;
  cancelada: boolean;
}

export interface Entrega extends EntregaResumo {
  observacoes: string | null;
  itens: EntregaItem[];
}

export interface CriarEntregaRequest {
  data?: string | null;
  congregacaoId: string;
  sentido: SentidoEntrega;
  entreguePor?: string | null;
  observacoes?: string | null;
  itens: { publicacaoId: string; quantidade: number }[];
}

export interface ResumoEntregaItem {
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  idiomaNome: string | null;
  cedido: number;
  devolvido: number;
  emPosse: number;
}

export interface ResumoEntrega {
  congregacaoId: string;
  congregacaoNome: string;
  de: string | null;
  ate: string | null;
  itens: ResumoEntregaItem[];
}

@Injectable({ providedIn: 'root' })
export class EntregaService {
  constructor(private http: HttpClient) {}

  getAll(filters?: {
    congregacaoId?: string;
    sentido?: string;
    de?: string;
    ate?: string;
    incluirCanceladas?: boolean;
  }): Observable<EntregaResumo[]> {
    let params = new HttpParams();
    if (filters?.congregacaoId) params = params.set('congregacaoId', filters.congregacaoId);
    if (filters?.sentido) params = params.set('sentido', filters.sentido);
    if (filters?.de) params = params.set('de', filters.de);
    if (filters?.ate) params = params.set('ate', filters.ate);
    if (filters?.incluirCanceladas !== undefined) {
      params = params.set('incluirCanceladas', String(filters.incluirCanceladas));
    }
    return this.http.get<EntregaResumo[]>('/api/Entregas', { params });
  }

  getById(id: string): Observable<Entrega> {
    return this.http.get<Entrega>(`/api/Entregas/${id}`);
  }

  create(data: CriarEntregaRequest): Observable<Entrega> {
    return this.http.post<Entrega>('/api/Entregas', data);
  }

  cancelar(id: string, motivo: string): Observable<Entrega> {
    return this.http.post<Entrega>(`/api/Entregas/${id}/cancelar`, { motivo });
  }

  getResumo(congregacaoId: string, de?: string, ate?: string): Observable<ResumoEntrega> {
    let params = new HttpParams().set('congregacaoId', congregacaoId);
    if (de) params = params.set('de', de);
    if (ate) params = params.set('ate', ate);
    return this.http.get<ResumoEntrega>('/api/Entregas/resumo', { params });
  }
}
