import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './shared/components/app-shell.component';
import { LoginComponent } from './features/login/login.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: 'fechos/:id/imprimir',
    canActivate: [authGuard],
    loadComponent: () => import('./features/fechos/fecho-print.component').then(m => m.FechoPrintComponent)
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'catalogo', loadComponent: () => import('./features/catalogo/catalogo-list.component').then(m => m.CatalogoListComponent) },
      { path: 'catalogo/novo', loadComponent: () => import('./features/catalogo/catalogo-form.component').then(m => m.CatalogoFormComponent) },
      { path: 'catalogo/:id/editar', loadComponent: () => import('./features/catalogo/catalogo-form.component').then(m => m.CatalogoFormComponent) },
      { path: 'congregacoes', loadComponent: () => import('./features/congregacoes/congregacoes.component').then(m => m.CongregacoesComponent) },
      { path: 'movimentos', loadComponent: () => import('./features/movimentos/movimentos-list.component').then(m => m.MovimentosListComponent) },
      { path: 'movimentos/novo', loadComponent: () => import('./features/novo-movimento/novo-movimento.component').then(m => m.NovoMovimentoComponent) },
      { path: 'stock', loadComponent: () => import('./features/stock/stock.component').then(m => m.StockComponent) },
      { path: 'pedidos', loadComponent: () => import('./features/pedidos/pedidos-list.component').then(m => m.PedidosListComponent) },
      { path: 'pedidos/novo', loadComponent: () => import('./features/pedidos/pedido-form.component').then(m => m.PedidoFormComponent) },
      { path: 'pedidos/recorrentes', loadComponent: () => import('./features/pedidos/recorrentes-list.component').then(m => m.RecorrentesListComponent) },
      { path: 'pedidos/:id/editar', loadComponent: () => import('./features/pedidos/pedido-form.component').then(m => m.PedidoFormComponent) },
      { path: 'pedidos/:id', loadComponent: () => import('./features/pedidos/pedido-detail.component').then(m => m.PedidoDetailComponent) },
      { path: 'contagem-fisica', loadComponent: () => import('./features/contagem-fisica/contagem-fisica.component').then(m => m.ContagemFisicaComponent) },
      { path: 'relatorio-mensal', loadComponent: () => import('./features/relatorio-mensal/relatorio-mensal.component').then(m => m.RelatorioMensalComponent) },
      { path: 'fechos', loadComponent: () => import('./features/fechos/fechos-list.component').then(m => m.FechosListComponent) },
      { path: 'fechos/:id', loadComponent: () => import('./features/fechos/fecho-detail.component').then(m => m.FechoDetailComponent) },
      { path: 'remessas', loadComponent: () => import('./features/remessas/remessas-list.component').then(m => m.RemessasListComponent) },
      { path: 'remessas/nova', loadComponent: () => import('./features/remessas/remessa-form.component').then(m => m.RemessaFormComponent) },
      { path: 'remessas/divergencias', loadComponent: () => import('./features/remessas/divergencias-list.component').then(m => m.DivergenciasListComponent) },
      { path: 'remessas/:id/editar', loadComponent: () => import('./features/remessas/remessa-form.component').then(m => m.RemessaFormComponent) },
      { path: 'remessas/:id', loadComponent: () => import('./features/remessas/remessa-detail.component').then(m => m.RemessaDetailComponent) },
      { path: 'entregas', loadComponent: () => import('./features/entregas/entregas-list.component').then(m => m.EntregasListComponent) },
      { path: 'entregas/nova', loadComponent: () => import('./features/entregas/entrega-form.component').then(m => m.EntregaFormComponent) },
      { path: 'entregas/resumo', loadComponent: () => import('./features/entregas/entregas-resumo.component').then(m => m.EntregasResumoComponent) },
      { path: 'entregas/:id', loadComponent: () => import('./features/entregas/entrega-detail.component').then(m => m.EntregaDetailComponent) },
      { path: 'backup', loadComponent: () => import('./features/backup/backup.component').then(m => m.BackupComponent) },
      { path: 'categorias', loadComponent: () => import('./features/categorias/categorias.component').then(m => m.CategoriasComponent) },
    ]
  },
  { path: '**', redirectTo: '' }
];
