import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type EstadoFecho = 'EmPreparacao' | 'Pronto' | 'Enviado' | 'Cancelado';

export interface FechoTotais {
  stockAnterior: number;
  recebido: number;
  ajustes: number;
  stockAtual: number;
  saldoBalcao: number;
  saldoDeposito: number;
  saidasRegistadas: number;
  saidasOficiais: number;
  divergencia: number;
}

export interface FechoResumo {
  id: string | null;
  ano: number;
  mes: number;
  idiomaId: string;
  idiomaNome: string;
  estado: EstadoFecho | null;
  dataPronto: string | null;
  dataEnvio: string | null;
  totalItens: number;
  itensConcluidos: number;
  totalStock: number;
  totalDivergencia: number;
  prazo: string;
  diasAtePrazo: number;
}

export interface FechoItem {
  id: string;
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  simbolo: string | null;
  categoriaNome: string | null;
  formato: string;
  stockAnterior: number;
  recebido: number;
  ajustes: number;
  stockAtual: number;
  saldoBalcao: number;
  saldoDeposito: number;
  stockAtualEditado: boolean;
  saidasRegistadas: number;
  saidasOficiais: number;
  divergencia: number;
  concluido: boolean;
  observacoes: string | null;
  mediaMensal: number;
  sugestao: number | null;
}

export interface Fecho {
  id: string;
  ano: number;
  mes: number;
  idiomaId: string;
  idiomaNome: string;
  estado: EstadoFecho;
  dataCriacao: string;
  dataPronto: string | null;
  dataEnvio: string | null;
  prazo: string;
  diasAtePrazo: number;
  observacoes: string | null;
  totais: FechoTotais;
  itens: FechoItem[];
}

export interface FechoItemUpdate {
  stockAtual: number;
  concluido: boolean;
  observacoes?: string | null;
}

@Injectable({ providedIn: 'root' })
export class FechoService {
  constructor(private http: HttpClient) {}

  getResumo(ano: number, mes: number): Observable<FechoResumo[]> {
    const params = new HttpParams().set('ano', ano).set('mes', mes);
    return this.http.get<FechoResumo[]>('/api/Fechos', { params });
  }

  getById(id: string): Observable<Fecho> {
    return this.http.get<Fecho>(`/api/Fechos/${id}`);
  }

  create(ano: number, mes: number, idiomaId: string): Observable<Fecho> {
    return this.http.post<Fecho>('/api/Fechos', { ano, mes, idiomaId });
  }

  recalcular(id: string): Observable<Fecho> {
    return this.http.post<Fecho>(`/api/Fechos/${id}/recalcular`, {});
  }

  updateItem(fechoId: string, itemId: string, data: FechoItemUpdate): Observable<Fecho> {
    return this.http.put<Fecho>(`/api/Fechos/${fechoId}/itens/${itemId}`, data);
  }

  marcarPronto(id: string): Observable<Fecho> {
    return this.http.post<Fecho>(`/api/Fechos/${id}/pronto`, {});
  }

  enviar(id: string, dataEnvio: string): Observable<Fecho> {
    return this.http.post<Fecho>(`/api/Fechos/${id}/enviar`, { dataEnvio });
  }

  reabrir(id: string, motivo: string): Observable<Fecho> {
    return this.http.post<Fecho>(`/api/Fechos/${id}/reabrir`, { motivo });
  }

  cancelar(id: string, motivo: string): Observable<void> {
    return this.http.delete<void>(`/api/Fechos/${id}`, { body: { motivo } });
  }
}
