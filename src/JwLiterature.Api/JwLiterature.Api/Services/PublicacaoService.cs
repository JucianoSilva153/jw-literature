using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class PublicacaoService
{
    private readonly JwLiteratureDbContext _db;

    public PublicacaoService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<PublicacaoResponse>> GetAllAsync()
    {
        return await _db.Publicacoes
            .OrderBy(p => p.Nome)
            .Select(p => ToResponse(p))
            .ToListAsync();
    }

    public async Task<PublicacaoResponse?> GetByIdAsync(Guid id)
    {
        var pub = await _db.Publicacoes.FindAsync(id);
        return pub is null ? null : ToResponse(pub);
    }

    public async Task<PublicacaoResponse> CreateAsync(PublicacaoRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        if (!string.IsNullOrWhiteSpace(request.Codigo))
        {
            var exists = await _db.Publicacoes.AnyAsync(p => p.Codigo == request.Codigo);
            if (exists)
                throw new InvalidOperationException($"Ja existe uma publicacao com o codigo '{request.Codigo}'.");
        }

        var entity = new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = request.Codigo,
            Nome = request.Nome.Trim(),
            Idioma = request.Idioma.Trim(),
            Categoria = request.Categoria.Trim()
        };

        _db.Publicacoes.Add(entity);
        await _db.SaveChangesAsync();

        return ToResponse(entity);
    }

    public async Task<PublicacaoResponse?> UpdateAsync(Guid id, PublicacaoRequest request)
    {
        var entity = await _db.Publicacoes.FindAsync(id);
        if (entity is null) return null;

        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        if (!string.IsNullOrWhiteSpace(request.Codigo) && request.Codigo != entity.Codigo)
        {
            var exists = await _db.Publicacoes.AnyAsync(p => p.Codigo == request.Codigo);
            if (exists)
                throw new InvalidOperationException($"Ja existe uma publicacao com o codigo '{request.Codigo}'.");
        }

        entity.Codigo = request.Codigo;
        entity.Nome = request.Nome.Trim();
        entity.Idioma = request.Idioma.Trim();
        entity.Categoria = request.Categoria.Trim();

        await _db.SaveChangesAsync();
        return ToResponse(entity);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.Publicacoes.FindAsync(id);
        if (entity is null) return false;

        _db.Publicacoes.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private static PublicacaoResponse ToResponse(Publicacao p) => new()
    {
        Id = p.Id,
        Codigo = p.Codigo,
        Nome = p.Nome,
        Idioma = p.Idioma,
        Categoria = p.Categoria
    };
}
