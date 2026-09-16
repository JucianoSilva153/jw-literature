using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class ContagemFisicaService
{
    private readonly JwLiteratureDbContext _db;

    public ContagemFisicaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<ContagemFisicaResponse>> GetAllAsync(Guid? congregacaoId, Guid? publicacaoId, DateTime? de, DateTime? ate)
    {
        var query = _db.ContagensFisicas
            .Include(c => c.Publicacao)
            .Include(c => c.Congregacao)
            .AsQueryable();

        if (congregacaoId.HasValue)
            query = query.Where(c => c.CongregacaoId == congregacaoId.Value);

        if (publicacaoId.HasValue)
            query = query.Where(c => c.PublicacaoId == publicacaoId.Value);

        if (de.HasValue)
            query = query.Where(c => c.Data >= de.Value);

        if (ate.HasValue)
            query = query.Where(c => c.Data <= ate.Value);

        return await query
            .OrderByDescending(c => c.Data)
            .Select(c => ToResponse(c))
            .ToListAsync();
    }

    public async Task<ContagemFisicaResponse?> GetByIdAsync(Guid id)
    {
        var contagem = await _db.ContagensFisicas
            .Include(c => c.Publicacao)
            .Include(c => c.Congregacao)
            .FirstOrDefaultAsync(c => c.Id == id);

        return contagem is null ? null : ToResponse(contagem);
    }

    public async Task<ContagemFisicaResponse> CreateAsync(ContagemFisicaRequest request)
    {
        var congExists = await _db.Congregacoes.AnyAsync(c => c.Id == request.CongregacaoId);
        if (!congExists)
            throw new InvalidOperationException("Congregacao nao encontrada.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        if (request.QuantidadeContada < 0)
            throw new InvalidOperationException("QuantidadeContada nao pode ser negativa.");

        var calculada = await CalcularStockNoMomentoAsync(request.PublicacaoId, request.Data);
        var diferenca = request.QuantidadeContada - calculada;

        var entity = new ContagemFisica
        {
            Id = Guid.NewGuid(),
            Data = request.Data,
            CongregacaoId = request.CongregacaoId,
            PublicacaoId = request.PublicacaoId,
            QuantidadeContada = request.QuantidadeContada,
            QuantidadeCalculadaNoMomento = calculada,
            Diferenca = diferenca,
            Observacoes = request.Observacoes
        };

        _db.ContagensFisicas.Add(entity);

        if (diferenca != 0)
        {
            _db.Movimentos.Add(new Movimento
            {
                Id = Guid.NewGuid(),
                Data = request.Data,
                CongregacaoId = request.CongregacaoId,
                PublicacaoId = request.PublicacaoId,
                Tipo = TipoMovimento.Ajuste,
                Quantidade = diferenca,
                Observacoes = string.IsNullOrWhiteSpace(request.Observacoes)
                    ? "Ajuste automatico de contagem fisica."
                    : $"Ajuste automatico de contagem fisica: {request.Observacoes}"
            });
        }

        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao registar contagem.");
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.ContagensFisicas.FindAsync(id);
        if (entity is null) return false;

        _db.ContagensFisicas.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task<int> CalcularStockNoMomentoAsync(Guid publicacaoId, DateTime momento)
    {
        var movimentos = await _db.Movimentos
            .Where(m => m.PublicacaoId == publicacaoId
                     && m.Data <= momento)
            .ToListAsync();

        return movimentos
            .Where(m => m.Tipo == TipoMovimento.Entrada).Sum(m => m.Quantidade)
            + movimentos.Where(m => m.Tipo == TipoMovimento.Ajuste).Sum(m => m.Quantidade)
            - movimentos.Where(m => m.Tipo == TipoMovimento.SaidaPublicador
                                  || m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);
    }

    private static ContagemFisicaResponse ToResponse(ContagemFisica c) => new()
    {
        Id = c.Id,
        Data = c.Data,
        CongregacaoId = c.CongregacaoId,
        CongregacaoNome = c.Congregacao.Nome,
        PublicacaoId = c.PublicacaoId,
        PublicacaoNome = c.Publicacao.Nome,
        QuantidadeContada = c.QuantidadeContada,
        QuantidadeCalculadaNoMomento = c.QuantidadeCalculadaNoMomento,
        Diferenca = c.Diferenca,
        Observacoes = c.Observacoes
    };
}
