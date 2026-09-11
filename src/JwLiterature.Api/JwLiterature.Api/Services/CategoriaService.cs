using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class CategoriaService
{
    private readonly JwLiteratureDbContext _db;

    public CategoriaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<CategoriaResponse>> GetAllAsync()
    {
        return await _db.Categorias
            .OrderBy(c => c.Nome)
            .Select(c => new CategoriaResponse { Id = c.Id, Nome = c.Nome })
            .ToListAsync();
    }

    public async Task<CategoriaResponse?> GetByIdAsync(Guid id)
    {
        var cat = await _db.Categorias.FindAsync(id);
        return cat is null ? null : new CategoriaResponse { Id = cat.Id, Nome = cat.Nome };
    }

    public async Task<CategoriaResponse> CreateAsync(CategoriaRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var nome = request.Nome.Trim();
        var exists = await _db.Categorias.AnyAsync(c => c.Nome.ToLower() == nome.ToLower());
        if (exists)
            throw new InvalidOperationException($"Ja existe uma categoria com o nome '{nome}'.");

        var entity = new Categoria { Id = Guid.NewGuid(), Nome = nome };
        _db.Categorias.Add(entity);
        await _db.SaveChangesAsync();

        return new CategoriaResponse { Id = entity.Id, Nome = entity.Nome };
    }

    public async Task<CategoriaResponse?> UpdateAsync(Guid id, CategoriaRequest request)
    {
        var entity = await _db.Categorias.FindAsync(id);
        if (entity is null) return null;

        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var nome = request.Nome.Trim();
        var exists = await _db.Categorias.AnyAsync(c => c.Nome.ToLower() == nome.ToLower() && c.Id != id);
        if (exists)
            throw new InvalidOperationException($"Ja existe uma categoria com o nome '{nome}'.");

        entity.Nome = nome;
        await _db.SaveChangesAsync();

        return new CategoriaResponse { Id = entity.Id, Nome = entity.Nome };
    }

    public async Task<(bool deleted, int publicationCount, string nome)> DeleteAsync(Guid id, bool confirm)
    {
        var entity = await _db.Categorias.FindAsync(id);
        if (entity is null) return (false, 0, string.Empty);

        var count = await _db.Publicacoes.CountAsync(p => p.CategoriaId == id);

        if (!confirm && count > 0)
            return (false, count, entity.Nome);

        if (count > 0)
        {
            await _db.Publicacoes
                .Where(p => p.CategoriaId == id)
                .ExecuteUpdateAsync(p => p.SetProperty(x => x.CategoriaId, (Guid?)null));
        }

        var nome = entity.Nome;
        _db.Categorias.Remove(entity);
        await _db.SaveChangesAsync();
        return (true, count, nome);
    }
}
