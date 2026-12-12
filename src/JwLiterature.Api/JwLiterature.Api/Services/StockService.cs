using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class StockService
{
    private readonly JwLiteratureDbContext _db;

    public StockService(JwLiteratureDbContext db) => _db = db;

    public async Task<StockResponse?> GetStockAsync(Guid publicacaoId)
    {
        var pub = await _db.Publicacoes.FindAsync(publicacaoId);
        if (pub is null) return null;

        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.PublicacaoId == publicacaoId && m.CanceladoEm == null)
            .ToListAsync();

        var quantidadesRecorrentes = pub.EhPeriodico
            ? await _db.PedidosRecorrentes
                .Where(a => a.PublicacaoId == publicacaoId && a.Ativo)
                .Select(a => a.Quantidade)
                .ToListAsync()
            : new List<int>();

        var quantidadeSugerida = quantidadesRecorrentes.Count > 0
            ? quantidadesRecorrentes.Sum()
            : (int?)null;

        return BuildResponse(pub, movimentos, quantidadeSugerida);
    }

    public async Task<List<StockResponse>> GetAllStockAsync()
    {
        var publicacoes = await _db.Publicacoes
            .AsNoTracking()
            .Where(p => !p.EhPedidoEspecial
                     && (p.LocalArmazenamento == LocalArmazenamento.EstoqueCongregacao
                      || p.LocalArmazenamento == LocalArmazenamento.EstoqueCompartilhado))
            .OrderBy(p => p.Nome)
            .ToListAsync();

        // Uma única consulta para todos os movimentos relevantes (evita N+1).
        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.CanceladoEm == null)
            .ToListAsync();

        var porPublicacao = movimentos.ToLookup(m => m.PublicacaoId);

        var recorrentes = await _db.PedidosRecorrentes
            .AsNoTracking()
            .Where(a => a.Ativo)
            .ToListAsync();

        var recorrentesPorPublicacao = recorrentes
            .GroupBy(a => a.PublicacaoId)
            .ToDictionary(g => g.Key, g => g.Sum(a => a.Quantidade));

        return publicacoes
            .Select(pub => BuildResponse(
                pub,
                porPublicacao[pub.Id].ToList(),
                pub.EhPeriodico && recorrentesPorPublicacao.TryGetValue(pub.Id, out var q) ? q : null))
            .ToList();
    }

    private static StockResponse BuildResponse(Publicacao pub, List<Movimento> movimentos, int? quantidadeSugerida)
    {
        var stockAtual = StockCalculator.CalcularStock(movimentos);
        var stockBalcao = StockCalculator.CalcularSaldoBalcao(movimentos);
        var stockDeposito = stockAtual - stockBalcao;

        var agora = DateTime.UtcNow;
        var tresMesesAtras = agora.AddMonths(-3);

        var saidasUltimos3Meses = movimentos
            .Where(m => m.Data >= tresMesesAtras
                      && (m.Tipo == TipoMovimento.SaidaPublicador
                       || m.Tipo == TipoMovimento.Cedencia))
            .Sum(m => m.Quantidade);

        var primeiroMovimento = movimentos.Count > 0 ? movimentos.Min(m => m.Data) : (DateTime?)null;
        var mesesHistorico = primeiroMovimento is null
            ? 1
            : (agora.Year - primeiroMovimento.Value.Year) * 12 + (agora.Month - primeiroMovimento.Value.Month);
        var divisorMedia = Math.Clamp(mesesHistorico, 1, 3);
        var mediaMensal = saidasUltimos3Meses / (double)divisorMedia;

        double? cobertura;
        string? alerta;

        if (pub.EhPeriodico)
        {
            cobertura = null;
            alerta = null;
        }
        else
        {
            cobertura = mediaMensal > 0 ? stockAtual / mediaMensal : null;

            if (stockAtual <= 0)
                alerta = "Stock esgotado";
            else if (cobertura > pub.AlvoMeses)
                alerta = $"Excesso de stock (cobertura > {pub.AlvoMeses} meses)";
            else
                alerta = null;
        }

        return new StockResponse
        {
            PublicacaoId = pub.Id,
            PublicacaoNome = pub.Nome,
            Codigo = pub.Codigo,
            StockAtual = stockAtual,
            SaldoBalcao = stockBalcao,
            SaldoDeposito = stockDeposito,
            MediaMensalSaidas = pub.EhPeriodico ? 0 : Math.Round(mediaMensal, 2),
            CoberturaEmMeses = cobertura is null ? null : Math.Round(cobertura.Value, 1),
            Alerta = alerta,
            Periodico = pub.EhPeriodico,
            QuantidadeSugerida = pub.EhPeriodico ? quantidadeSugerida : null
        };
    }
}
