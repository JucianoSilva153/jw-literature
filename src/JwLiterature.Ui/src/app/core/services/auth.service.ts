import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, BehaviorSubject } from 'rxjs';

interface LoginResponse {
  user: { Id: string; Username: string };
}

interface MeResponse {
  username: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private currentUserSubject = new BehaviorSubject<{ id: string; username: string } | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {}

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/Auth/login', { username, password }).pipe(
      tap(res => this.currentUserSubject.next({ id: res.user.Id, username: res.user.Username }))
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>('/api/Auth/logout', {}).pipe(
      tap(() => this.currentUserSubject.next(null))
    );
  }

  me(): Observable<MeResponse> {
    return this.http.get<MeResponse>('/api/Auth/me').pipe(
      tap(res => this.currentUserSubject.next({ id: '', username: res.username }))
    );
  }

  get isLoggedIn(): boolean {
    return this.currentUserSubject.value !== null;
  }
}
