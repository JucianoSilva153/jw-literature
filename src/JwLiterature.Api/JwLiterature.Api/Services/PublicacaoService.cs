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
            .Include(p => p.Categoria)
            .OrderBy(p => p.Nome)
            .Select(p => new PublicacaoResponse
            {
                Id = p.Id,
                Codigo = p.Codigo,
                Nome = p.Nome,
                Idioma = p.Idioma,
                CategoriaId = p.CategoriaId,
                CategoriaNome = p.Categoria != null ? p.Categoria.Nome : null,
                EhPeriodico = p.EhPeriodico
            })
            .ToListAsync();
    }

    public async Task<PublicacaoResponse?> GetByIdAsync(Guid id)
    {
        var pub = await _db.Publicacoes.Include(p => p.Categoria).FirstOrDefaultAsync(p => p.Id == id);
        return pub is null ? null : await ToResponseAsync(pub);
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

        if (request.CategoriaId.HasValue)
        {
            var catExists = await _db.Categorias.AnyAsync(c => c.Id == request.CategoriaId.Value);
            if (!catExists)
                throw new InvalidOperationException("Categoria invalida.");
        }

        var entity = new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = request.Codigo,
            Nome = request.Nome.Trim(),
            Idioma = request.Idioma.Trim(),
            CategoriaId = request.CategoriaId,
            EhPeriodico = request.EhPeriodico
        };

        _db.Publicacoes.Add(entity);
        await _db.SaveChangesAsync();

        return await ToResponseAsync(entity);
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

        if (request.CategoriaId.HasValue)
        {
            var catExists = await _db.Categorias.AnyAsync(c => c.Id == request.CategoriaId.Value);
            if (!catExists)
                throw new InvalidOperationException("Categoria invalida.");
        }

        entity.Codigo = request.Codigo;
        entity.Nome = request.Nome.Trim();
        entity.Idioma = request.Idioma.Trim();
        entity.CategoriaId = request.CategoriaId;
        entity.EhPeriodico = request.EhPeriodico;

        await _db.SaveChangesAsync();
        return await ToResponseAsync(entity);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.Publicacoes.FindAsync(id);
        if (entity is null) return false;

        _db.Publicacoes.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task<PublicacaoResponse> ToResponseAsync(Publicacao p)
    {
        if (p.Categoria is null && p.CategoriaId.HasValue)
        {
            var cat = await _db.Categorias.FindAsync(p.CategoriaId.Value);
            return new PublicacaoResponse
            {
                Id = p.Id,
                Codigo = p.Codigo,
                Nome = p.Nome,
                Idioma = p.Idioma,
                CategoriaId = p.CategoriaId,
                CategoriaNome = cat?.Nome,
                EhPeriodico = p.EhPeriodico
            };
        }

        return new PublicacaoResponse
        {
            Id = p.Id,
            Codigo = p.Codigo,
            Nome = p.Nome,
            Idioma = p.Idioma,
            CategoriaId = p.CategoriaId,
            CategoriaNome = p.Categoria?.Nome,
            EhPeriodico = p.EhPeriodico
        };
    }
}
