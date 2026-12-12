using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class PublicacaoService
{
    private readonly JwLiteratureDbContext _db;

    public PublicacaoService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<PublicacaoResponse>> GetAllAsync()
    {
        var publicacoes = await _db.Publicacoes
            .AsNoTracking()
            .Include(p => p.Categoria)
            .Include(p => p.IdiomaRef)
            .OrderBy(p => p.Nome)
            .ToListAsync();

        return publicacoes.Select(ToResponse).ToList();
    }

    public async Task<PublicacaoResponse?> GetByIdAsync(Guid id)
    {
        var pub = await _db.Publicacoes
            .AsNoTracking()
            .Include(p => p.Categoria)
            .Include(p => p.IdiomaRef)
            .FirstOrDefaultAsync(p => p.Id == id);

        return pub is null ? null : ToResponse(pub);
    }

    public async Task<PublicacaoResponse> CreateAsync(PublicacaoRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var (idiomaId, idiomaNome) = await ResolverIdiomaAsync(request.IdiomaId, request.Idioma);
        var codigo = Normalizar(request.Codigo);

        if (!string.IsNullOrWhiteSpace(codigo))
        {
            var exists = await _db.Publicacoes.AnyAsync(p => p.Codigo == codigo);
            if (exists)
                throw new InvalidOperationException($"Ja existe uma publicacao com o codigo '{codigo}'.");
        }

        await ValidarCategoriaAsync(request.CategoriaId);
        ValidarAlvoMeses(request.AlvoMeses);

        var tipoItem = ResolverTipoItem(request);

        var entity = new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = codigo,
            Simbolo = Normalizar(request.Simbolo),
            Nome = request.Nome.Trim(),
            Idioma = idiomaNome,
            IdiomaId = idiomaId,
            CategoriaId = request.CategoriaId,
            TipoItem = tipoItem,
            Formato = request.Formato,
            Edicao = Normalizar(request.Edicao),
            LocalArmazenamento = ResolverLocal(request),
            AlvoMeses = request.AlvoMeses,
            EhPeriodico = tipoItem == TipoItem.Periodico,
            EhPedidoEspecial = request.EhPedidoEspecial,
            Ativo = request.Ativo
        };

        _db.Publicacoes.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id)
            ?? throw new InvalidOperationException("Erro ao criar publicacao.");
    }

    public async Task<PublicacaoResponse?> UpdateAsync(Guid id, PublicacaoRequest request)
    {
        var entity = await _db.Publicacoes.FindAsync(id);
        if (entity is null) return null;

        if (string.IsNullOrWhiteSpace(request.Nome))
            throw new InvalidOperationException("Nome e obrigatorio.");

        var (idiomaId, idiomaNome) = await ResolverIdiomaAsync(request.IdiomaId, request.Idioma);
        var codigo = Normalizar(request.Codigo);

        if (!string.IsNullOrWhiteSpace(codigo) && codigo != entity.Codigo)
        {
            var exists = await _db.Publicacoes.AnyAsync(p => p.Codigo == codigo && p.Id != id);
            if (exists)
                throw new InvalidOperationException($"Ja existe uma publicacao com o codigo '{codigo}'.");
        }

        await ValidarCategoriaAsync(request.CategoriaId);
        ValidarAlvoMeses(request.AlvoMeses);

        var tipoItem = ResolverTipoItem(request);

        entity.Codigo = codigo;
        entity.Simbolo = Normalizar(request.Simbolo);
        entity.Nome = request.Nome.Trim();
        entity.Idioma = idiomaNome;
        entity.IdiomaId = idiomaId;
        entity.CategoriaId = request.CategoriaId;
        entity.TipoItem = tipoItem;
        entity.Formato = request.Formato;
        entity.Edicao = Normalizar(request.Edicao);
        entity.LocalArmazenamento = ResolverLocal(request);
        entity.AlvoMeses = request.AlvoMeses;
        entity.EhPeriodico = tipoItem == TipoItem.Periodico;
        entity.EhPedidoEspecial = request.EhPedidoEspecial;
        entity.Ativo = request.Ativo;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(entity.Id);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.Publicacoes.FindAsync(id);
        if (entity is null) return false;

        _db.Publicacoes.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task<(Guid? Id, string Nome)> ResolverIdiomaAsync(Guid? idiomaId, string? idiomaNome)
    {
        if (idiomaId.HasValue)
        {
            var idioma = await _db.Idiomas.FindAsync(idiomaId.Value)
                ?? throw new InvalidOperationException("Idioma invalido.");

            return (idioma.Id, idioma.Nome);
        }

        var nome = Normalizar(idiomaNome);
        if (string.IsNullOrWhiteSpace(nome))
            throw new InvalidOperationException("Idioma e obrigatorio.");

        var existente = await _db.Idiomas.FirstOrDefaultAsync(i =>
            i.Nome == nome || i.Codigo == nome);

        // Se existir um idioma com esse nome/codigo, associa. Caso contrario, mantem apenas o texto
        // (compatibilidade com dados antigos e backups).
        return existente is null
            ? (null, nome)
            : (existente.Id, existente.Nome);
    }

    private async Task ValidarCategoriaAsync(Guid? categoriaId)
    {
        if (!categoriaId.HasValue) return;

        var existe = await _db.Categorias.AnyAsync(c => c.Id == categoriaId.Value);
        if (!existe)
            throw new InvalidOperationException("Categoria invalida.");
    }

    private static void ValidarAlvoMeses(int alvoMeses)
    {
        if (alvoMeses is < 1 or > 12)
            throw new InvalidOperationException("Alvo de meses deve estar entre 1 e 12.");
    }

    private static TipoItem ResolverTipoItem(PublicacaoRequest request)
    {
        if (request.TipoItem == TipoItem.Outro && request.EhPeriodico)
            return TipoItem.Periodico;

        return request.TipoItem;
    }

    private static LocalArmazenamento ResolverLocal(PublicacaoRequest request)
    {
        if (request.EhPedidoEspecial)
            return LocalArmazenamento.Nenhum;

        return request.LocalArmazenamento;
    }

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static PublicacaoResponse ToResponse(Publicacao p) => new()
    {
        Id = p.Id,
        Codigo = p.Codigo,
        Simbolo = p.Simbolo,
        Nome = p.Nome,
        Idioma = p.IdiomaRef?.Nome ?? p.Idioma,
        IdiomaId = p.IdiomaId,
        CategoriaId = p.CategoriaId,
        CategoriaNome = p.Categoria?.Nome,
        TipoItem = p.TipoItem,
        Formato = p.Formato,
        Edicao = p.Edicao,
        LocalArmazenamento = p.LocalArmazenamento,
        AlvoMeses = p.AlvoMeses,
        EhPeriodico = p.EhPeriodico,
        EhPedidoEspecial = p.EhPedidoEspecial,
        Ativo = p.Ativo
    };
}
