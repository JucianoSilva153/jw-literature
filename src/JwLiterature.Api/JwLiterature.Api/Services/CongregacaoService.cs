using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class CongregacaoService
{
    private readonly JwLiteratureDbContext _db;

    public CongregacaoService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<CongregacaoResponse>> GetAllAsync()
    {
        return await _db.Congregacoes
            .OrderBy(c => c.Nome)
            .Select(c => ToResponse(c))
            .ToListAsync();
    }

    public async Task<CongregacaoResponse?> GetByIdAsync(Guid id)
    {
        var cong = await _db.Congregacoes.FindAsync(id);
        return cong is null ? null : ToResponse(cong);
    }

    public async Task<CongregacaoResponse> CreateAsync(CongregacaoRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var exists = await _db.Congregacoes.AnyAsync(c => c.Nome == request.Nome.Trim());
        if (exists)
            throw new InvalidOperationException($"Ja existe uma congregacao com o nome '{request.Nome.Trim()}'.");

        var entity = new Congregacao
        {
            Id = Guid.NewGuid(),
            Nome = request.Nome.Trim(),
            Tipo = request.Tipo,
            Ativa = request.Ativa,
            Contacto = Normalizar(request.Contacto),
            EnderecoEntrega = Normalizar(request.EnderecoEntrega),
            Observacoes = Normalizar(request.Observacoes)
        };

        _db.Congregacoes.Add(entity);
        await _db.SaveChangesAsync();

        return ToResponse(entity);
    }

    public async Task<CongregacaoResponse?> UpdateAsync(Guid id, CongregacaoRequest request)
    {
        var entity = await _db.Congregacoes.FindAsync(id);
        if (entity is null) return null;

        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var trimmed = request.Nome.Trim();
        if (trimmed != entity.Nome)
        {
            var exists = await _db.Congregacoes.AnyAsync(c => c.Nome == trimmed);
            if (exists)
                throw new InvalidOperationException($"Ja existe uma congregacao com o nome '{trimmed}'.");
        }

        entity.Nome = trimmed;
        entity.Tipo = request.Tipo;
        entity.Ativa = request.Ativa;
        entity.Contacto = Normalizar(request.Contacto);
        entity.EnderecoEntrega = Normalizar(request.EnderecoEntrega);
        entity.Observacoes = Normalizar(request.Observacoes);

        await _db.SaveChangesAsync();
        return ToResponse(entity);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.Congregacoes.FindAsync(id);
        if (entity is null) return false;

        var hasMovements = await _db.Movimentos.AnyAsync(m => m.CongregacaoId == id);
        if (hasMovements)
            throw new InvalidOperationException("Nao e possivel apagar uma congregacao com movimentos associados.");

        _db.Congregacoes.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static CongregacaoResponse ToResponse(Congregacao c) => new()
    {
        Id = c.Id,
        Nome = c.Nome,
        Tipo = c.Tipo,
        Ativa = c.Ativa,
        Contacto = c.Contacto,
        EnderecoEntrega = c.EnderecoEntrega,
        Observacoes = c.Observacoes
    };
}
