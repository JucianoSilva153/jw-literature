import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type EstadoPedido = 'Pendente' | 'Chegou' | 'Entregue';

export interface PedidoEspecial {
  id: string;
  publicacaoId: string | null;
  publicacaoNome: string | null;
  descricaoLivre: string | null;
  publicador: string;
  estado: EstadoPedido;
  dataPedido: string;
  dataAtualizacaoEstado: string;
}

export interface PedidoEspecialRequest {
  publicacaoId?: string;
  descricaoLivre?: string;
  publicador: string;
  dataPedido: string;
}

@Injectable({ providedIn: 'root' })
export class PedidoEspecialService {
  constructor(private http: HttpClient) {}

  getAll(filters?: { estado?: string; publicacaoId?: string }): Observable<PedidoEspecial[]> {
    let params = new HttpParams();
    if (filters?.estado) params = params.set('estado', filters.estado);
    if (filters?.publicacaoId) params = params.set('publicacaoId', filters.publicacaoId);
    return this.http.get<PedidoEspecial[]>('/api/PedidosEspeciais', { params });
  }

  create(data: PedidoEspecialRequest): Observable<PedidoEspecial> {
    return this.http.post<PedidoEspecial>('/api/PedidosEspeciais', data);
  }

  updateEstado(id: string, estado: string): Observable<PedidoEspecial> {
    return this.http.put<PedidoEspecial>(`/api/PedidosEspeciais/${id}/estado`, `"${estado}"`, {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/PedidosEspeciais/${id}`);
  }
}
