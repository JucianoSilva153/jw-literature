import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RelatorioMensalItem {
  publicacaoId: string;
  publicacaoNome: string;
  codigo: string | null;
  stockInicial: number;
  entradas: number;
  saidasPublicador: number;
  saidasUsoGeral: number;
  cedencia: number;
  saidasTotal: number;
  stockFinal: number;
  saldoBalcao: number;
  saldoDeposito: number;
}

export interface RelatorioMensalResponse {
  ano: number;
  mes: number;
  itens: RelatorioMensalItem[];
  totalStockInicial: number;
  totalEntradas: number;
  totalSaidasPublicador: number;
  totalSaidasUsoGeral: number;
  totalCedencia: number;
  totalStockFinal: number;
  totalSaldoBalcao: number;
  totalSaldoDeposito: number;
}

@Injectable({ providedIn: 'root' })
export class RelatorioService {
  constructor(private http: HttpClient) {}

  getMensal(ano: number, mes: number): Observable<RelatorioMensalResponse> {
    const params = new HttpParams().set('ano', ano).set('mes', mes);
    return this.http.get<RelatorioMensalResponse>('/api/Relatorios/mensal', { params });
  }
}
