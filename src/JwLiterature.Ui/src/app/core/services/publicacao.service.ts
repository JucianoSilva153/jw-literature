import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Publicacao {
  id: string;
  codigo: string | null;
  nome: string;
  idioma: string;
  categoriaId: string | null;
  categoriaNome: string | null;
  ehPeriodico: boolean;
}

@Injectable({ providedIn: 'root' })
export class PublicacaoService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<Publicacao[]> {
    return this.http.get<Publicacao[]>('/api/Publicacoes');
  }

  getById(id: string): Observable<Publicacao> {
    return this.http.get<Publicacao>(`/api/Publicacoes/${id}`);
  }

  create(data: Partial<Publicacao>): Observable<Publicacao> {
    return this.http.post<Publicacao>('/api/Publicacoes', data);
  }

  update(id: string, data: Partial<Publicacao>): Observable<Publicacao> {
    return this.http.put<Publicacao>(`/api/Publicacoes/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/Publicacoes/${id}`);
  }
}
