import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Idioma {
  id: string;
  codigo: string;
  nome: string;
  coordenado: boolean;
  ordem: number;
}

@Injectable({ providedIn: 'root' })
export class IdiomaService {
  constructor(private http: HttpClient) {}

  getAll(): Observable<Idioma[]> {
    return this.http.get<Idioma[]>('/api/Idiomas');
  }
}
