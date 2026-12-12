import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TipoItem =
  | 'Outro'
  | 'Periodico'
  | 'Livro'
  | 'Brochura'
  | 'Folheto'
  | 'Convite'
  | 'Cartaz'
  | 'Equipamento'
  | 'Formulario';

export type Formato = 'Regular' | 'LetrasGrandes' | 'Braille' | 'LinguaSinais' | 'Audio' | 'Digital';

export type LocalArmazenamento =
  | 'EstoqueCongregacao'
  | 'EstoqueCompartilhado'
  | 'Equipamento'
  | 'GrupoTestemunho'
  | 'Nenhum';

export interface Publicacao {
  id: string;
  codigo: string | null;
  simbolo: string | null;
  nome: string;
  idioma: string;
  idiomaId: string | null;
  categoriaId: string | null;
  categoriaNome: string | null;
  tipoItem: TipoItem;
  formato: Formato;
  edicao: string | null;
  localArmazenamento: LocalArmazenamento;
  alvoMeses: number;
  ehPeriodico: boolean;
  ehPedidoEspecial: boolean;
  ativo: boolean;
}

export interface PublicacaoRequest {
  codigo?: string | null;
  simbolo?: string | null;
  nome: string;
  idioma?: string;
  idiomaId?: string | null;
  categoriaId?: string | null;
  tipoItem?: TipoItem;
  formato?: Formato;
  edicao?: string | null;
  localArmazenamento?: LocalArmazenamento;
  alvoMeses?: number;
  ehPeriodico?: boolean;
  ehPedidoEspecial?: boolean;
  ativo?: boolean;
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

  create(data: PublicacaoRequest): Observable<Publicacao> {
    return this.http.post<Publicacao>('/api/Publicacoes', data);
  }

  update(id: string, data: PublicacaoRequest): Observable<Publicacao> {
    return this.http.put<Publicacao>(`/api/Publicacoes/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/Publicacoes/${id}`);
  }
}
