import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Categoria {
  id: string;
  nome: string;
}

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>('/api/Categorias');
  }

  getById(id: string): Observable<Categoria> {
    return this.http.get<Categoria>(`/api/Categorias/${id}`);
  }

  create(data: { nome: string }): Observable<Categoria> {
    return this.http.post<Categoria>('/api/Categorias', data);
  }

  update(id: string, data: { nome: string }): Observable<Categoria> {
    return this.http.put<Categoria>(`/api/Categorias/${id}`, data);
  }

  delete(id: string, confirm = false): Observable<any> {
    return this.http.delete(`/api/Categorias/${id}?confirm=${confirm}`);
  }
}
