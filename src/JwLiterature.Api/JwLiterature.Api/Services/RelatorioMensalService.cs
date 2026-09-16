using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class RelatorioMensalService
{
    private readonly JwLiteratureDbContext _db;

    public RelatorioMensalService(JwLiteratureDbContext db) => _db = db;

    public async Task<RelatorioMensalResponse> GetAsync(int ano, int mes)
    {
        var publicacoes = await _db.Publicacoes.OrderBy(p => p.Nome).ToListAsync();

        var mesInicio = new DateTime(ano, mes, 1);
        var mesFim = mesInicio.AddMonths(1);

        var movimentosNoMes = await _db.Movimentos
            .Where(m => m.Data >= mesInicio && m.Data < mesFim)
            .GroupBy(m => m.PublicacaoId)
            .Select(g => new
            {
                PublicacaoId = g.Key,
                Entradas = g.Where(m => m.Tipo == TipoMovimento.Entrada).Sum(m => m.Quantidade),
                Ajustes = g.Where(m => m.Tipo == TipoMovimento.Ajuste).Sum(m => m.Quantidade),
                SaidasPublicador = g.Where(m => m.Tipo == TipoMovimento.SaidaPublicador).Sum(m => m.Quantidade),
                SaidasUsoGeral = g.Where(m => m.Tipo == TipoMovimento.SaidaUsoGeral).Sum(m => m.Quantidade),
                Cedencia = g.Where(m => m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade)
            })
            .ToListAsync();

        var itens = new List<RelatorioMensalItem>();

        foreach (var pub in publicacoes)
        {
            var (stockInicial, _, _) = await CalcularSaldosNoMomentoAsync(pub.Id, mesInicio);

            var noMes = movimentosNoMes.FirstOrDefault(g => g.PublicacaoId == pub.Id);
            var entradas = noMes?.Entradas ?? 0;
            var ajustes = noMes?.Ajustes ?? 0;
            var saidasPublicador = noMes?.SaidasPublicador ?? 0;
            var saidasUsoGeral = noMes?.SaidasUsoGeral ?? 0;
            var cedencia = noMes?.Cedencia ?? 0;
            var saidasTotal = saidasPublicador + cedencia;

            var (stockFinal, saldoBalcao, saldoDeposito) = await CalcularSaldosNoMomentoAsync(pub.Id, mesFim);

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

    private async Task<(int Stock, int SaldoBalcao, int SaldoDeposito)> CalcularSaldosNoMomentoAsync(Guid publicacaoId, DateTime momento)
    {
        var movimentos = await _db.Movimentos
            .Where(m => m.PublicacaoId == publicacaoId && m.Data < momento)
            .ToListAsync();

        var stock = movimentos
            .Where(m => m.Tipo == TipoMovimento.Entrada).Sum(m => m.Quantidade)
            + movimentos.Where(m => m.Tipo == TipoMovimento.Ajuste).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  || m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);

        var saldoBalcao = movimentos
            .Where(m => m.Tipo == TipoMovimento.SaidaUsoGeral).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  && m.Origem == OrigemMovimento.Balcao).Sum(m => m.Quantidade);

        var saldoDeposito = stock - saldoBalcao;

        return (stock, saldoBalcao, saldoDeposito);
    }
}
