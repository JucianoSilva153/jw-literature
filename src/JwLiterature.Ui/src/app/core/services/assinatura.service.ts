import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Assinatura {
  id: string;
  publicacaoId: string;
  publicacaoNome: string;
  quantidade: number;
}

export interface AssinaturaRequest {
  publicacaoId: string;
  quantidade: number;
}

@Injectable({ providedIn: 'root' })
export class AssinaturaService {
  constructor(private http: HttpClient) {}

  getAll(filters?: { publicacaoId?: string }): Observable<Assinatura[]> {
    let params = new HttpParams();
    if (filters?.publicacaoId) params = params.set('publicacaoId', filters.publicacaoId);
    return this.http.get<Assinatura[]>('/api/Assinaturas', { params });
  }

  create(data: AssinaturaRequest): Observable<Assinatura> {
    return this.http.post<Assinatura>('/api/Assinaturas', data);
  }

  update(id: string, data: AssinaturaRequest): Observable<Assinatura> {
    return this.http.put<Assinatura>(`/api/Assinaturas/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/Assinaturas/${id}`);
  }
}
