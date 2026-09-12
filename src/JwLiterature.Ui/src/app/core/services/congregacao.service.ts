import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Congregacao {
  id: string;
  nome: string;
}

@Injectable({ providedIn: 'root' })
export class CongregacaoService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<Congregacao[]> {
    return this.http.get<Congregacao[]>('/api/Congregacoes');
  }

  getById(id: string): Observable<Congregacao> {
    return this.http.get<Congregacao>(`/api/Congregacoes/${id}`);
  }

  create(data: { nome: string }): Observable<Congregacao> {
    return this.http.post<Congregacao>('/api/Congregacoes', data);
  }

  update(id: string, data: { nome: string }): Observable<Congregacao> {
    return this.http.put<Congregacao>(`/api/Congregacoes/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/Congregacoes/${id}`);
  }
}
