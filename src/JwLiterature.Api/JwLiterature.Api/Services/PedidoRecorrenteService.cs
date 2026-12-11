using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class PedidoRecorrenteService
{
    private readonly JwLiteratureDbContext _db;
    private readonly PedidoService _pedidos;

    public PedidoRecorrenteService(JwLiteratureDbContext db, PedidoService pedidos)
    {
        _db = db;
        _pedidos = pedidos;
    }

    public async Task<List<PedidoRecorrenteResponse>> GetAllAsync(bool incluirInativos = true)
    {
        var query = _db.PedidosRecorrentes
            .AsNoTracking()
            .Include(p => p.Publicacao)
            .Include(p => p.Idioma)
            .AsQueryable();

        if (!incluirInativos)
            query = query.Where(p => p.Ativo);

        var recorrentes = await query
            .OrderBy(p => p.Publicacao.Nome)
            .ToListAsync();

        return recorrentes.Select(ToResponse).ToList();
    }

    public async Task<PedidoRecorrenteResponse?> GetByIdAsync(Guid id)
    {
        var recorrente = await _db.PedidosRecorrentes
            .AsNoTracking()
            .Include(p => p.Publicacao)
            .Include(p => p.Idioma)
            .FirstOrDefaultAsync(p => p.Id == id);

        return recorrente is null ? null : ToResponse(recorrente);
    }

    public async Task<PedidoRecorrenteResponse> CreateAsync(PedidoRecorrenteRequest request)
    {
        await ValidarAsync(request);

        var entity = new PedidoRecorrente
        {
            Id = Guid.NewGuid(),
            PublicacaoId = request.PublicacaoId,
            IdiomaId = request.IdiomaId,
            Formato = request.Formato,
            Edicao = Normalizar(request.Edicao),
            Quantidade = request.Quantidade,
            Periodicidade = request.Periodicidade,
            Ativo = request.Ativo,
            ProximoPedido = NormalizarData(request.ProximoPedido),
            Observacoes = Normalizar(request.Observacoes)
        };

        _db.PedidosRecorrentes.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id)
            ?? throw new InvalidOperationException("Erro ao criar pedido recorrente.");
    }

    public async Task<PedidoRecorrenteResponse?> UpdateAsync(Guid id, PedidoRecorrenteRequest request)
    {
        var entity = await _db.PedidosRecorrentes.FindAsync(id);
        if (entity is null) return null;

        await ValidarAsync(request, id);

        entity.PublicacaoId = request.PublicacaoId;
        entity.IdiomaId = request.IdiomaId;
        entity.Formato = request.Formato;
        entity.Edicao = Normalizar(request.Edicao);
        entity.Quantidade = request.Quantidade;
        entity.Periodicidade = request.Periodicidade;
        entity.Ativo = request.Ativo;
        entity.ProximoPedido = NormalizarData(request.ProximoPedido);
        entity.Observacoes = Normalizar(request.Observacoes);

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.PedidosRecorrentes.FindAsync(id);
        if (entity is null) return false;

        var temHistorico = await _db.Pedidos.AnyAsync(p => p.RecorrenteId == id);
        if (temHistorico)
            throw new InvalidOperationException("Esta recorrencia ja gerou pedidos. Desative-a em vez de eliminar.");

        _db.PedidosRecorrentes.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task<PedidoResponse?> GerarPedidoAsync(Guid id)
    {
        var recorrente = await _db.PedidosRecorrentes.FindAsync(id);
        if (recorrente is null) return null;

        if (!recorrente.Ativo)
            throw new InvalidOperationException("Ative a recorrencia antes de gerar o pedido.");

        var hoje = DateTime.UtcNow.Date;

        var pedido = new Pedido
        {
            Id = Guid.NewGuid(),
            Data = hoje,
            PublicacaoId = recorrente.PublicacaoId,
            IdiomaId = recorrente.IdiomaId,
            Quantidade = recorrente.Quantidade,
            QuantidadeRecebida = 0,
            Tipo = TipoPedido.Recorrente,
            Estado = EstadoPedido.Registado,
            RecorrenteId = recorrente.Id,
            Observacoes = recorrente.Observacoes
        };

        _db.Pedidos.Add(pedido);

        recorrente.UltimoPedido = hoje;
        recorrente.ProximoPedido = CalcularProximo(hoje, recorrente.Periodicidade);

        await _db.SaveChangesAsync();
        return await _pedidos.GetByIdAsync(pedido.Id);
    }

    public async Task<List<PedidoRecorrenteResponse>> GetDevidosAsync()
    {
        var hoje = DateTime.UtcNow.Date;

        var recorrentes = await _db.PedidosRecorrentes
            .AsNoTracking()
            .Include(p => p.Publicacao)
            .Include(p => p.Idioma)
            .Where(p => p.Ativo && p.ProximoPedido != null && p.ProximoPedido <= hoje)
            .OrderBy(p => p.ProximoPedido)
            .ToListAsync();

        return recorrentes.Select(ToResponse).ToList();
    }

    private async Task ValidarAsync(PedidoRecorrenteRequest request, Guid? id = null)
    {
        if (request.Quantidade <= 0)
            throw new InvalidOperationException("Quantidade deve ser maior que zero.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        var idiomaExists = await _db.Idiomas.AnyAsync(i => i.Id == request.IdiomaId);
        if (!idiomaExists)
            throw new InvalidOperationException("Idioma invalido.");

        var duplicado = await _db.PedidosRecorrentes.AnyAsync(p =>
            p.Id != (id ?? Guid.Empty)
            && p.PublicacaoId == request.PublicacaoId
            && p.IdiomaId == request.IdiomaId
            && p.Formato == request.Formato);

        if (duplicado)
            throw new InvalidOperationException("Ja existe uma recorrencia para esta publicacao, idioma e formato.");
    }

    private static PedidoRecorrenteResponse ToResponse(PedidoRecorrente p)
    {
        var hoje = DateTime.UtcNow.Date;

        return new PedidoRecorrenteResponse
        {
            Id = p.Id,
            PublicacaoId = p.PublicacaoId,
            PublicacaoNome = p.Publicacao.Nome,
            Codigo = p.Publicacao.Codigo,
            IdiomaId = p.IdiomaId,
            IdiomaNome = p.Idioma.Nome,
            Formato = p.Formato,
            Edicao = p.Edicao,
            Quantidade = p.Quantidade,
            Periodicidade = p.Periodicidade,
            Ativo = p.Ativo,
            ProximoPedido = p.ProximoPedido,
            UltimoPedido = p.UltimoPedido,
            Observacoes = p.Observacoes,
            Devido = p.Ativo && p.ProximoPedido.HasValue && p.ProximoPedido.Value.Date <= hoje
        };
    }

    private static DateTime CalcularProximo(DateTime data, Periodicidade periodicidade) => periodicidade switch
    {
        Periodicidade.Bimestral => data.AddMonths(2),
        Periodicidade.Trimestral => data.AddMonths(3),
        Periodicidade.Anual => data.AddYears(1),
        _ => data.AddMonths(1)
    };

    private static DateTime? NormalizarData(DateTime? data)
        => data.HasValue ? DateTime.SpecifyKind(data.Value.Date, DateTimeKind.Utc) : null;

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
