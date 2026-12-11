import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Formato } from './publicacao.service';

export type EstadoPedido = 'Registado' | 'EnviadoJW' | 'RecebidoParcial' | 'Recebido' | 'Cancelado';
export type TipoPedido = 'Recorrente' | 'Unico' | 'Especial';
export type Periodicidade = 'Mensal' | 'Bimestral' | 'Trimestral' | 'Anual';

export interface Pedido {
  id: string;
  data: string;
  publicacaoId: string | null;
  publicacaoNome: string | null;
  descricaoLivre: string | null;
  idiomaId: string | null;
  idiomaNome: string | null;
  quantidade: number;
  quantidadeRecebida: number;
  tipo: TipoPedido;
  estado: EstadoPedido;
  solicitante: string | null;
  dataEnvioJW: string | null;
  dataRececao: string | null;
  observacoes: string | null;
  recorrenteId: string | null;
  canceladoEm: string | null;
  canceladoMotivo: string | null;
  cancelado: boolean;
}

export interface PedidoRequest {
  data?: string | null;
  publicacaoId?: string | null;
  descricaoLivre?: string | null;
  idiomaId?: string | null;
  quantidade: number;
  tipo: TipoPedido;
  solicitante?: string | null;
  observacoes?: string | null;
}

export interface PedidoRecorrente {
  id: string;
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  idiomaId: string;
  idiomaNome: string;
  formato: Formato;
  edicao: string | null;
  quantidade: number;
  periodicidade: Periodicidade;
  ativo: boolean;
  proximoPedido: string | null;
  ultimoPedido: string | null;
  observacoes: string | null;
  devido: boolean;
}

export interface PedidoRecorrenteRequest {
  publicacaoId: string;
  idiomaId: string;
  formato: Formato;
  edicao?: string | null;
  quantidade: number;
  periodicidade: Periodicidade;
  ativo: boolean;
  proximoPedido?: string | null;
  observacoes?: string | null;
}

export interface SugestaoPedido {
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  idiomaId: string;
  idiomaNome: string;
  stockAtual: number;
  mediaMensal: number;
  alvoMeses: number;
  sugestao: number | null;
}

@Injectable({ providedIn: 'root' })
export class PedidoService {
  constructor(private http: HttpClient) {}

  getAll(filters?: {
    estado?: string;
    idiomaId?: string;
    tipo?: string;
    texto?: string;
    incluirCancelados?: boolean;
  }): Observable<Pedido[]> {
    let params = new HttpParams();
    if (filters?.estado) params = params.set('estado', filters.estado);
    if (filters?.idiomaId) params = params.set('idiomaId', filters.idiomaId);
    if (filters?.tipo) params = params.set('tipo', filters.tipo);
    if (filters?.texto) params = params.set('texto', filters.texto);
    if (filters?.incluirCancelados !== undefined) {
      params = params.set('incluirCancelados', String(filters.incluirCancelados));
    }
    return this.http.get<Pedido[]>('/api/Pedidos', { params });
  }

  getById(id: string): Observable<Pedido> {
    return this.http.get<Pedido>(`/api/Pedidos/${id}`);
  }

  create(data: PedidoRequest): Observable<Pedido> {
    return this.http.post<Pedido>('/api/Pedidos', data);
  }

  update(id: string, data: PedidoRequest): Observable<Pedido> {
    return this.http.put<Pedido>(`/api/Pedidos/${id}`, data);
  }

  marcarEnviado(id: string, dataEnvioJW: string): Observable<Pedido> {
    return this.http.post<Pedido>(`/api/Pedidos/${id}/enviado`, { dataEnvioJW });
  }

  receber(id: string, quantidadeRecebida: number, dataRececao: string): Observable<Pedido> {
    return this.http.post<Pedido>(`/api/Pedidos/${id}/receber`, { quantidadeRecebida, dataRececao });
  }

  cancelar(id: string, motivo: string): Observable<Pedido> {
    return this.http.post<Pedido>(`/api/Pedidos/${id}/cancelar`, { motivo });
  }

  getSugestoes(idiomaId: string): Observable<SugestaoPedido[]> {
    return this.http.get<SugestaoPedido[]>('/api/Pedidos/sugestoes', {
      params: new HttpParams().set('idiomaId', idiomaId)
    });
  }

  getRecorrentes(incluirInativos = true): Observable<PedidoRecorrente[]> {
    return this.http.get<PedidoRecorrente[]>('/api/PedidosRecorrentes', {
      params: new HttpParams().set('incluirInativos', String(incluirInativos))
    });
  }

  getRecorrentesDevidos(): Observable<PedidoRecorrente[]> {
    return this.http.get<PedidoRecorrente[]>('/api/PedidosRecorrentes/devidos');
  }

  createRecorrente(data: PedidoRecorrenteRequest): Observable<PedidoRecorrente> {
    return this.http.post<PedidoRecorrente>('/api/PedidosRecorrentes', data);
  }

  updateRecorrente(id: string, data: PedidoRecorrenteRequest): Observable<PedidoRecorrente> {
    return this.http.put<PedidoRecorrente>(`/api/PedidosRecorrentes/${id}`, data);
  }

  deleteRecorrente(id: string): Observable<void> {
    return this.http.delete<void>(`/api/PedidosRecorrentes/${id}`);
  }

  gerarRecorrente(id: string): Observable<Pedido> {
    return this.http.post<Pedido>(`/api/PedidosRecorrentes/${id}/gerar`, {});
  }
}
