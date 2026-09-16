import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AppShellComponent } from './shared/components/app-shell.component';
import { LoginComponent } from './features/login/login.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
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
      { path: 'pedidos-especiais', loadComponent: () => import('./features/pedidos-especiais/pedidos-especiais-list.component').then(m => m.PedidosEspeciaisListComponent) },
      { path: 'pedidos-especiais/novo', loadComponent: () => import('./features/novo-pedido-especial/novo-pedido-especial.component').then(m => m.NovoPedidoEspecialComponent) },
      { path: 'assinaturas', loadComponent: () => import('./features/assinaturas/assinaturas.component').then(m => m.AssinaturasComponent) },
      { path: 'contagem-fisica', loadComponent: () => import('./features/contagem-fisica/contagem-fisica.component').then(m => m.ContagemFisicaComponent) },
      { path: 'relatorio-mensal', loadComponent: () => import('./features/relatorio-mensal/relatorio-mensal.component').then(m => m.RelatorioMensalComponent) },
      { path: 'backup', loadComponent: () => import('./features/backup/backup.component').then(m => m.BackupComponent) },
      { path: 'categorias', loadComponent: () => import('./features/categorias/categorias.component').then(m => m.CategoriasComponent) },
    ]
  },
  { path: '**', redirectTo: '' }
];
