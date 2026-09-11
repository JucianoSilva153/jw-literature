using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class AssinaturaService
{
    private readonly JwLiteratureDbContext _db;

    public AssinaturaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<AssinaturaResponse>> GetAllAsync(Guid? publicacaoId)
    {
        var query = _db.Assinaturas
            .Include(a => a.Publicacao)
            .AsQueryable();

        if (publicacaoId.HasValue)
            query = query.Where(a => a.PublicacaoId == publicacaoId.Value);

        return await query
            .OrderBy(a => a.Publicacao.Nome)
            .Select(a => ToResponse(a))
            .ToListAsync();
    }

    public async Task<AssinaturaResponse?> GetByIdAsync(Guid id)
    {
        var assinatura = await _db.Assinaturas
            .Include(a => a.Publicacao)
            .FirstOrDefaultAsync(a => a.Id == id);

        return assinatura is null ? null : ToResponse(assinatura);
    }

    public async Task<AssinaturaResponse> CreateAsync(AssinaturaRequest request)
    {
        if (request.Quantidade <= 0)
            throw new InvalidOperationException("Quantidade deve ser maior que zero.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        var existente = await _db.Assinaturas.AnyAsync(a => a.PublicacaoId == request.PublicacaoId);
        if (existente)
            throw new InvalidOperationException("Ja existe uma assinatura para esta publicacao.");

        var entity = new Assinatura
        {
            Id = Guid.NewGuid(),
            PublicacaoId = request.PublicacaoId,
            Quantidade = request.Quantidade
        };

        _db.Assinaturas.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao criar assinatura.");
    }

    public async Task<AssinaturaResponse?> UpdateAsync(Guid id, AssinaturaRequest request)
    {
        var entity = await _db.Assinaturas.FindAsync(id);
        if (entity is null) return null;

        if (request.Quantidade <= 0)
            throw new InvalidOperationException("Quantidade deve ser maior que zero.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        if (request.PublicacaoId != entity.PublicacaoId)
        {
            var ocupado = await _db.Assinaturas.AnyAsync(a => a.PublicacaoId == request.PublicacaoId);
            if (ocupado)
                throw new InvalidOperationException("Ja existe uma assinatura para esta publicacao.");
        }

        entity.PublicacaoId = request.PublicacaoId;
        entity.Quantidade = request.Quantidade;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(entity.Id);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.Assinaturas.FindAsync(id);
        if (entity is null) return false;

        _db.Assinaturas.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private static AssinaturaResponse ToResponse(Assinatura a) => new()
    {
        Id = a.Id,
        PublicacaoId = a.PublicacaoId,
        PublicacaoNome = a.Publicacao.Nome,
        Quantidade = a.Quantidade
    };
}