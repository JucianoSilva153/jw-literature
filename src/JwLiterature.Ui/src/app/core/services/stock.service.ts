import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface StockItem {
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  stockAtual: number;
  saldoBalcao: number;
  saldoDeposito: number;
  mediaMensalSaidas: number;
  coberturaEmMeses: number | null;
  alerta: string | null;
  periodico: boolean;
  quantidadeSugerida: number | null;
}

@Injectable({ providedIn: 'root' })
export class StockService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<StockItem[]> {
    return this.http.get<StockItem[]>('/api/Stock');
  }

  getByPublicacaoId(publicacaoId: string): Observable<StockItem> {
    return this.http.get<StockItem>(`/api/Stock/${publicacaoId}`);
  }
}
