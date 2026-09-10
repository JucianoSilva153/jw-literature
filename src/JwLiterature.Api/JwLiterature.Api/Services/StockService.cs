using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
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
            .Where(m => m.PublicacaoId == publicacaoId)
            .ToListAsync();

        var stockAtual = movimentos
            .Where(m => m.Tipo == TipoMovimento.Entrada).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  || m.Tipo == TipoMovimento.SaidaUsoGeral
                                  || m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);

        var agora = DateTime.UtcNow;
        var tresMesesAtras = agora.AddMonths(-3);

        var saidasUltimos3Meses = movimentos
            .Where(m => m.Data >= tresMesesAtras
                      && (m.Tipo == TipoMovimento.SaidaPublicador
                       || m.Tipo == TipoMovimento.SaidaUsoGeral
                       || m.Tipo == TipoMovimento.Cedencia))
            .Sum(m => m.Quantidade);

        var mediaMensal = saidasUltimos3Meses / 3.0;

        var cobertura = mediaMensal > 0 ? stockAtual / mediaMensal : stockAtual > 0 ? 999.0 : 0;

        string? alerta = null;
        if (stockAtual <= 0)
            alerta = "Stock esgotado";
        else if (cobertura > 3)
            alerta = "Excesso de stock (cobertura > 3 meses)";

        return new StockResponse
        {
            PublicacaoId = pub.Id,
            PublicacaoNome = pub.Nome,
            Codigo = pub.Codigo,
            StockAtual = stockAtual,
            MediaMensalSaidas = Math.Round(mediaMensal, 2),
            CoberturaEmMeses = Math.Round(cobertura, 1),
            Alerta = alerta
        };
    }

    public async Task<List<StockResponse>> GetAllStockAsync()
    {
        var publicacoes = await _db.Publicacoes.OrderBy(p => p.Nome).ToListAsync();
        var result = new List<StockResponse>();

        foreach (var pub in publicacoes)
        {
            var stock = await GetStockAsync(pub.Id);
            if (stock is not null)
                result.Add(stock);
        }

        return result;
    }
}
