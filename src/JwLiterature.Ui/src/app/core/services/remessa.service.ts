import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { LocalArmazenamento } from './publicacao.service';

export type EstadoRemessa = 'EmTransito' | 'Recebida' | 'ComDivergencia' | 'Cancelada';
export type TipoDivergencia = 'Nenhuma' | 'Falta' | 'Danificado' | 'QuantidadeAMais';

export interface RemessaItem {
  id: string;
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  localArmazenamento: LocalArmazenamento;
  ehPedidoEspecial: boolean;
  quantidadeEnviada: number;
  quantidadeRecebida: number;
  divergencia: TipoDivergencia;
  observacao: string | null;
  resolvida: boolean;
  resolvidaEm: string | null;
  resolvidaNota: string | null;
  entraNoStock: boolean;
}

export interface RemessaResumo {
  id: string;
  numero: string;
  dataEnvio: string | null;
  dataRececao: string | null;
  dataCriacao: string;
  congregacaoId: string;
  congregacaoNome: string;
  idiomaId: string | null;
  idiomaNome: string | null;
  estado: EstadoRemessa;
  totalItens: number;
  totalEnviado: number;
  totalRecebido: number;
  divergenciasAbertas: number;
  diasEmTransito: number;
}

export interface Remessa extends RemessaResumo {
  mensagemBetel: string | null;
  observacoes: string | null;
  canceladoEm: string | null;
  canceladoMotivo: string | null;
  itens: RemessaItem[];
}

export interface RemessaItemRequest {
  publicacaoId: string;
  quantidadeEnviada: number;
  quantidadeRecebida?: number;
  divergencia?: TipoDivergencia;
  observacao?: string;
}

export interface CriarRemessaRequest {
  numero: string;
  dataEnvio?: string | null;
  congregacaoId: string;
  idiomaId?: string | null;
  mensagemBetel?: string | null;
  observacoes?: string | null;
  itens: RemessaItemRequest[];
}

export interface AtualizarRemessaItemRequest {
  quantidadeRecebida: number;
  divergencia: TipoDivergencia;
  observacao?: string | null;
}

export interface Divergencia {
  remessaId: string;
  remessaNumero: string;
  dataReferencia: string;
  itemId: string;
  publicacaoId: string;
  publicacaoNome: string;
  divergencia: TipoDivergencia;
  quantidadeEnviada: number;
  quantidadeRecebida: number;
  observacao: string | null;
  diasEmAberto: number;
}

@Injectable({ providedIn: 'root' })
export class RemessaService {
  constructor(private http: HttpClient) {}

  getAll(filters?: {
    estado?: string;
    de?: string;
    ate?: string;
    incluirCanceladas?: boolean;
  }): Observable<RemessaResumo[]> {
    let params = new HttpParams();
    if (filters?.estado) params = params.set('estado', filters.estado);
    if (filters?.de) params = params.set('de', filters.de);
    if (filters?.ate) params = params.set('ate', filters.ate);
    if (filters?.incluirCanceladas !== undefined) {
      params = params.set('incluirCanceladas', String(filters.incluirCanceladas));
    }
    return this.http.get<RemessaResumo[]>('/api/Remessas', { params });
  }

  getById(id: string): Observable<Remessa> {
    return this.http.get<Remessa>(`/api/Remessas/${id}`);
  }

  create(data: CriarRemessaRequest): Observable<Remessa> {
    return this.http.post<Remessa>('/api/Remessas', data);
  }

  update(id: string, data: CriarRemessaRequest): Observable<Remessa> {
    return this.http.put<Remessa>(`/api/Remessas/${id}`, data);
  }

  atualizarItem(id: string, itemId: string, data: AtualizarRemessaItemRequest): Observable<Remessa> {
    return this.http.put<Remessa>(`/api/Remessas/${id}/itens/${itemId}`, data);
  }

  receber(id: string, dataRececao: string): Observable<Remessa> {
    return this.http.post<Remessa>(`/api/Remessas/${id}/receber`, { dataRececao });
  }

  corrigir(id: string, motivo: string): Observable<Remessa> {
    return this.http.post<Remessa>(`/api/Remessas/${id}/corrigir-rececao`, { motivo });
  }

  cancelar(id: string, motivo: string): Observable<Remessa> {
    return this.http.post<Remessa>(`/api/Remessas/${id}/cancelar`, { motivo });
  }

  getDivergencias(): Observable<Divergencia[]> {
    return this.http.get<Divergencia[]>('/api/Remessas/divergencias');
  }

  resolver(itemId: string, nota: string): Observable<Remessa> {
    return this.http.post<Remessa>(`/api/Remessas/divergencias/${itemId}/resolver`, { nota });
  }
}
