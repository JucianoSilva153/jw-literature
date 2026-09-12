import { Injectable } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { inject } from '@angular/core';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);

  const credsReq = req.clone({ withCredentials: true });

  return next(credsReq).pipe(
    catchError(err => {
      if (err.status === 401 && !req.url.includes('/api/Auth/')) {
        router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};
