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
            + movimentos.Where(m => m.Tipo == TipoMovimento.Ajuste).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  || m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);

        var stockBalcao = movimentos
            .Where(m => m.Tipo == TipoMovimento.SaidaUsoGeral).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  && m.Origem == OrigemMovimento.Balcao).Sum(m => m.Quantidade);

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
        int? quantidadeSugerida = null;

        if (pub.EhPeriodico)
        {
            cobertura = null;
            alerta = null;
            quantidadeSugerida = await _db.Assinaturas
                .Where(a => a.PublicacaoId == publicacaoId)
                .Select(a => (int?)a.Quantidade)
                .FirstOrDefaultAsync();
        }
        else
        {
            cobertura = mediaMensal > 0 ? stockAtual / mediaMensal : null;

            if (stockAtual <= 0)
                alerta = "Stock esgotado";
            else if (cobertura > 3)
                alerta = "Excesso de stock (cobertura > 3 meses)";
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
            QuantidadeSugerida = quantidadeSugerida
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
