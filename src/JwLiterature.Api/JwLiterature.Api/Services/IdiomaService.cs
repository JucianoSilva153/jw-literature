using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class IdiomaService
{
    private readonly JwLiteratureDbContext _db;

    public IdiomaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<IdiomaResponse>> GetAllAsync()
        => await _db.Idiomas
            .AsNoTracking()
            .OrderBy(i => i.Ordem)
            .ThenBy(i => i.Nome)
            .Select(i => new IdiomaResponse
            {
                Id = i.Id,
                Codigo = i.Codigo,
                Nome = i.Nome,
                Coordenado = i.Coordenado,
                Ordem = i.Ordem
            })
            .ToListAsync();
}
