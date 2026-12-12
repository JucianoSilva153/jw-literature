using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class EntregaService
{
    private readonly JwLiteratureDbContext _db;

    public EntregaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<EntregaResumoResponse>> GetAllAsync(
        Guid? congregacaoId,
        SentidoEntrega? sentido,
        DateTime? de,
        DateTime? ate,
        bool incluirCanceladas = true)
    {
        var query = _db.Entregas
            .AsNoTracking()
            .Include(e => e.Congregacao)
            .Include(e => e.Itens)
            .AsQueryable();

        if (!incluirCanceladas)
            query = query.Where(e => e.CanceladoEm == null);

        if (congregacaoId.HasValue)
            query = query.Where(e => e.CongregacaoId == congregacaoId.Value);

        if (sentido.HasValue)
            query = query.Where(e => e.Sentido == sentido.Value);

        if (de.HasValue)
            query = query.Where(e => e.Data >= de.Value.Date);

        if (ate.HasValue)
        {
            var fim = ate.Value.Date.AddDays(1);
            query = query.Where(e => e.Data < fim);
        }

        var entregas = await query
            .OrderByDescending(e => e.Data)
            .ThenByDescending(e => e.Id)
            .ToListAsync();

        return entregas.Select(ToResumo).ToList();
    }

    public async Task<EntregaResponse?> GetByIdAsync(Guid id)
    {
        var entrega = await _db.Entregas
            .AsNoTracking()
            .Include(e => e.Congregacao)
            .Include(e => e.Itens)
                .ThenInclude(i => i.Publicacao)
            .FirstOrDefaultAsync(e => e.Id == id);

        return entrega is null ? null : ToResponse(entrega);
    }

    public async Task<EntregaResponse> CreateAsync(CriarEntregaRequest request)
    {
        var congregacao = await _db.Congregacoes.FindAsync(request.CongregacaoId)
            ?? throw new InvalidOperationException("Congregacao invalida.");

        if (!congregacao.Ativa)
            throw new InvalidOperationException("A congregacao esta inativa.");

        var id = Guid.NewGuid();
        var itens = await BuildItensAsync(request.Itens, id);

        var entrega = new Entrega
        {
            Id = id,
            Data = NormalizarData(request.Data) ?? DateTime.UtcNow.Date,
            CongregacaoId = request.CongregacaoId,
            Sentido = request.Sentido,
            EntreguePor = Normalizar(request.EntreguePor),
            Observacoes = Normalizar(request.Observacoes),
            Itens = itens
        };

        await using var transaction = await _db.Database.BeginTransactionAsync();

        _db.Entregas.Add(entrega);
        await _db.SaveChangesAsync();

        foreach (var item in itens)
        {
            _db.Movimentos.Add(new Movimento
            {
                Id = Guid.NewGuid(),
                Data = entrega.Data,
                Tipo = entrega.Sentido == SentidoEntrega.Cedencia
                    ? TipoMovimento.Cedencia
                    : TipoMovimento.Devolucao,
                Origem = OrigemMovimento.Entrega,
                PublicacaoId = item.PublicacaoId,
                CongregacaoId = entrega.CongregacaoId,
                Publicador = entrega.EntreguePor,
                Quantidade = item.Quantidade,
                Observacoes = entrega.Observacoes,
                EntregaId = entrega.Id
            });
        }

        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return await GetByIdAsync(entrega.Id) ?? throw new InvalidOperationException("Erro ao criar entrega.");
    }

    public async Task<EntregaResponse?> CancelarAsync(Guid id, string motivo)
    {
        var entrega = await _db.Entregas
            .Include(e => e.Itens)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (entrega is null) return null;

        if (entrega.CanceladoEm.HasValue)
            throw new InvalidOperationException("Entrega ja cancelada.");

        var motivoLimpo = Normalizar(motivo);
        if (motivoLimpo is null || motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo do cancelamento e obrigatorio.");

        var movimentos = await _db.Movimentos
            .Where(m => m.EntregaId == id && m.CanceladoEm == null)
            .ToListAsync();

        foreach (var movimento in movimentos)
        {
            movimento.CanceladoEm = DateTime.UtcNow;
            movimento.CanceladoMotivo = $"Cancelamento de entrega: {motivoLimpo}";
        }

        entrega.CanceladoEm = DateTime.UtcNow;
        entrega.CanceladoMotivo = motivoLimpo;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<ResumoEntregaResponse?> GetResumoAsync(Guid congregacaoId, DateTime? de, DateTime? ate)
    {
        var congregacao = await _db.Congregacoes
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == congregacaoId);

        if (congregacao is null) return null;

        var query = _db.Movimentos
            .AsNoTracking()
            .Include(m => m.Publicacao)
                .ThenInclude(p => p.IdiomaRef)
            .Where(m => m.CongregacaoId == congregacaoId
                     && m.CanceladoEm == null
                     && (m.Tipo == TipoMovimento.Cedencia || m.Tipo == TipoMovimento.Devolucao));

        if (de.HasValue)
            query = query.Where(m => m.Data >= de.Value.Date);

        if (ate.HasValue)
        {
            var fim = ate.Value.Date.AddDays(1);
            query = query.Where(m => m.Data < fim);
        }

        var movimentos = await query.ToListAsync();

        var itens = movimentos
            .GroupBy(m => m.PublicacaoId)
            .Select(g =>
            {
                var pub = g.First().Publicacao;
                var cedido = g.Where(m => m.Tipo == TipoMovimento.Cedencia).Sum(m => m.Quantidade);
                var devolvido = g.Where(m => m.Tipo == TipoMovimento.Devolucao).Sum(m => m.Quantidade);

                return new ResumoEntregaItemResponse
                {
                    PublicacaoId = g.Key,
                    PublicacaoNome = pub.Nome,
                    Codigo = pub.Codigo,
                    IdiomaNome = pub.IdiomaRef?.Nome ?? pub.Idioma,
                    Cedido = cedido,
                    Devolvido = devolvido,
                    EmPosse = cedido - devolvido
                };
            })
            .OrderBy(i => i.PublicacaoNome)
            .ToList();

        return new ResumoEntregaResponse
        {
            CongregacaoId = congregacao.Id,
            CongregacaoNome = congregacao.Nome,
            De = de?.Date,
            Ate = ate?.Date,
            Itens = itens
        };
    }

    private async Task<List<EntregaItem>> BuildItensAsync(List<EntregaItemRequest> requests, Guid entregaId)
    {
        if (requests.Count == 0)
            throw new InvalidOperationException("A entrega tem de ter pelo menos um item.");

        if (requests.GroupBy(r => r.PublicacaoId).Any(g => g.Count() > 1))
            throw new InvalidOperationException("Cada publicacao so pode aparecer uma vez na entrega.");

        var pubIds = requests.Select(r => r.PublicacaoId).ToList();
        var publicacoes = await _db.Publicacoes
            .Where(p => pubIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id);

        var itens = new List<EntregaItem>();

        foreach (var request in requests)
        {
            if (!publicacoes.TryGetValue(request.PublicacaoId, out var pub))
                throw new InvalidOperationException("Publicacao nao encontrada.");

            if (request.Quantidade <= 0)
                throw new InvalidOperationException("Quantidade deve ser maior que zero.");

            if (pub.EhPedidoEspecial
                || (pub.LocalArmazenamento != LocalArmazenamento.EstoqueCongregacao
                 && pub.LocalArmazenamento != LocalArmazenamento.EstoqueCompartilhado))
            {
                throw new InvalidOperationException(
                    $"A publicacao '{pub.Nome}' nao faz parte do stock da congregacao.");
            }

            itens.Add(new EntregaItem
            {
                Id = Guid.NewGuid(),
                EntregaId = entregaId,
                PublicacaoId = request.PublicacaoId,
                Quantidade = request.Quantidade
            });
        }

        return itens;
    }

    private static EntregaResumoResponse ToResumo(Entrega e) => new()
    {
        Id = e.Id,
        Data = e.Data,
        CongregacaoId = e.CongregacaoId,
        CongregacaoNome = e.Congregacao?.Nome ?? string.Empty,
        Sentido = e.Sentido,
        EntreguePor = e.EntreguePor,
        TotalItens = e.Itens.Count,
        TotalVolumes = e.Itens.Sum(i => i.Quantidade),
        CanceladoEm = e.CanceladoEm,
        CanceladoMotivo = e.CanceladoMotivo
    };

    private static EntregaResponse ToResponse(Entrega e) => new()
    {
        Id = e.Id,
        Data = e.Data,
        CongregacaoId = e.CongregacaoId,
        CongregacaoNome = e.Congregacao?.Nome ?? string.Empty,
        Sentido = e.Sentido,
        EntreguePor = e.EntreguePor,
        TotalItens = e.Itens.Count,
        TotalVolumes = e.Itens.Sum(i => i.Quantidade),
        CanceladoEm = e.CanceladoEm,
        CanceladoMotivo = e.CanceladoMotivo,
        Observacoes = e.Observacoes,
        Itens = e.Itens
            .OrderBy(i => i.Publicacao.Nome)
            .Select(i => new EntregaItemResponse
            {
                Id = i.Id,
                PublicacaoId = i.PublicacaoId,
                PublicacaoNome = i.Publicacao.Nome,
                Codigo = i.Publicacao.Codigo,
                Quantidade = i.Quantidade
            })
            .ToList()
    };

    private static DateTime? NormalizarData(DateTime? data)
        => data.HasValue ? DateTime.SpecifyKind(data.Value.Date, DateTimeKind.Utc) : null;

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
