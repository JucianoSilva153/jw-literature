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
            .OrderBy(a => a.Publicador)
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

        if (string.IsNullOrWhiteSpace(request.Publicador))
            throw new InvalidOperationException("Publicador e obrigatorio.");

        var entity = new Assinatura
        {
            Id = Guid.NewGuid(),
            PublicacaoId = request.PublicacaoId,
            Publicador = request.Publicador.Trim(),
            Quantidade = request.Quantidade,
            DataAdesao = request.DataAdesao == default ? DateTime.UtcNow.Date : request.DataAdesao
        };

        _db.Assinaturas.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao criar assinatura.");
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
        Publicador = a.Publicador,
        Quantidade = a.Quantidade,
        DataAdesao = a.DataAdesao
    };
}