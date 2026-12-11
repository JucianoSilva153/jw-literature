using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class RelatorioMensalService
{
    private readonly JwLiteratureDbContext _db;

    public RelatorioMensalService(JwLiteratureDbContext db) => _db = db;

    public async Task<RelatorioMensalResponse> GetAsync(int ano, int mes)
    {
        var mesInicio = new DateTime(ano, mes, 1);
        var mesFim = mesInicio.AddMonths(1);

        var publicacoes = await _db.Publicacoes
            .AsNoTracking()
            .Where(p => !p.EhPedidoEspecial
                     && (p.LocalArmazenamento == LocalArmazenamento.EstoqueCongregacao
                      || p.LocalArmazenamento == LocalArmazenamento.EstoqueCompartilhado))
            .OrderBy(p => p.Nome)
            .ToListAsync();

        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.CanceladoEm == null && m.Data < mesFim)
            .ToListAsync();

        var porPublicacao = movimentos.ToLookup(m => m.PublicacaoId);

        var itens = new List<RelatorioMensalItem>();

        foreach (var pub in publicacoes)
        {
            var todos = porPublicacao[pub.Id].ToList();
            var noMes = todos.Where(m => m.Data >= mesInicio && m.Data < mesFim).ToList();

            var stockInicial = StockCalculator
                .CalcularPeriodo(todos, DateTime.MinValue, mesInicio)
                .StockFinal;

            var stockFinal = StockCalculator
                .CalcularPeriodo(todos, DateTime.MinValue, mesFim)
                .StockFinal;

            var saldoBalcao = StockCalculator.CalcularSaldoBalcao(todos);
            var saldoDeposito = stockFinal - saldoBalcao;

            var entradas = noMes
                .Where(m => m.Tipo == TipoMovimento.Entrada || m.Tipo == TipoMovimento.Devolucao)
                .Sum(m => m.Quantidade);
            var ajustes = noMes.Where(m => m.Tipo == TipoMovimento.Ajuste).Sum(m => m.Quantidade);
            var saidasPublicador = noMes.Where(m => m.Tipo == TipoMovimento.SaidaPublicador).Sum(m => m.Quantidade);
            var saidasUsoGeral = noMes.Where(m => m.Tipo == TipoMovimento.SaidaUsoGeral).Sum(m => m.Quantidade);
            var cedencia = noMes.Where(m => m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);
            var saidasTotal = saidasPublicador + cedencia;

            itens.Add(new RelatorioMensalItem
            {
                PublicacaoId = pub.Id,
                PublicacaoNome = pub.Nome,
                Codigo = pub.Codigo,
                StockInicial = stockInicial,
                Entradas = entradas,
                Ajustes = ajustes,
                SaidasPublicador = saidasPublicador,
                SaidasUsoGeral = saidasUsoGeral,
                Cedencia = cedencia,
                SaidasTotal = saidasTotal,
                SaldoBalcao = saldoBalcao,
                SaldoDeposito = saldoDeposito,
                StockFinal = stockFinal
            });
        }

        return new RelatorioMensalResponse
        {
            Ano = ano,
            Mes = mes,
            Itens = itens,
            TotalStockInicial = itens.Sum(i => i.StockInicial),
            TotalEntradas = itens.Sum(i => i.Entradas),
            TotalAjustes = itens.Sum(i => i.Ajustes),
            TotalSaidasPublicador = itens.Sum(i => i.SaidasPublicador),
            TotalSaidasUsoGeral = itens.Sum(i => i.SaidasUsoGeral),
            TotalCedencia = itens.Sum(i => i.Cedencia),
            TotalSaidasTotal = itens.Sum(i => i.SaidasTotal),
            TotalSaldoBalcao = itens.Sum(i => i.SaldoBalcao),
            TotalSaldoDeposito = itens.Sum(i => i.SaldoDeposito),
            TotalStockFinal = itens.Sum(i => i.StockFinal)
        };
    }
}
