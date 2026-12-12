using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class PedidoService
{
    private readonly JwLiteratureDbContext _db;
    private readonly FechoMensalService _fechos;

    public PedidoService(JwLiteratureDbContext db, FechoMensalService fechos)
    {
        _db = db;
        _fechos = fechos;
    }

    public async Task<List<PedidoResponse>> GetAllAsync(
        EstadoPedido? estado,
        Guid? idiomaId,
        TipoPedido? tipo,
        string? texto,
        bool incluirCancelados = true)
    {
        var query = _db.Pedidos
            .AsNoTracking()
            .Include(p => p.Publicacao)
            .Include(p => p.Idioma)
            .AsQueryable();

        if (!incluirCancelados)
            query = query.Where(p => p.CanceladoEm == null);

        if (estado.HasValue)
            query = query.Where(p => p.Estado == estado.Value);

        if (idiomaId.HasValue)
            query = query.Where(p => p.IdiomaId == idiomaId.Value);

        if (tipo.HasValue)
            query = query.Where(p => p.Tipo == tipo.Value);

        if (!string.IsNullOrWhiteSpace(texto))
        {
            var termo = texto.Trim();
            query = query.Where(p =>
                (p.Publicacao != null && p.Publicacao.Nome.Contains(termo)) ||
                (p.DescricaoLivre != null && p.DescricaoLivre.Contains(termo)) ||
                (p.Solicitante != null && p.Solicitante.Contains(termo)) ||
                (p.Observacoes != null && p.Observacoes.Contains(termo)));
        }

        var pedidos = await query
            .OrderByDescending(p => p.Data)
            .ToListAsync();

        return pedidos.Select(ToResponse).ToList();
    }

    public async Task<PedidoResponse?> GetByIdAsync(Guid id)
    {
        var pedido = await _db.Pedidos
            .AsNoTracking()
            .Include(p => p.Publicacao)
            .Include(p => p.Idioma)
            .FirstOrDefaultAsync(p => p.Id == id);

        return pedido is null ? null : ToResponse(pedido);
    }

    public async Task<PedidoResponse> CreateAsync(PedidoRequest request)
    {
        await ValidarAsync(request);

        var entity = new Pedido
        {
            Id = Guid.NewGuid(),
            Data = NormalizarData(request.Data) ?? DateTime.UtcNow.Date,
            PublicacaoId = request.PublicacaoId,
            DescricaoLivre = Normalizar(request.DescricaoLivre),
            IdiomaId = await ResolverIdiomaAsync(request.IdiomaId, request.PublicacaoId),
            Quantidade = request.Quantidade,
            QuantidadeRecebida = 0,
            Tipo = request.Tipo,
            Estado = EstadoPedido.Registado,
            Solicitante = Normalizar(request.Solicitante),
            Observacoes = Normalizar(request.Observacoes)
        };

        _db.Pedidos.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao criar pedido.");
    }

    public async Task<PedidoResponse?> UpdateAsync(Guid id, PedidoRequest request)
    {
        var entity = await _db.Pedidos.FindAsync(id);
        if (entity is null) return null;

        if (entity.Estado != EstadoPedido.Registado)
            throw new InvalidOperationException("So e possivel editar um pedido registado.");

        await ValidarAsync(request);

        entity.Data = NormalizarData(request.Data) ?? entity.Data;
        entity.PublicacaoId = request.PublicacaoId;
        entity.DescricaoLivre = Normalizar(request.DescricaoLivre);
        entity.IdiomaId = await ResolverIdiomaAsync(request.IdiomaId, request.PublicacaoId);
        entity.Quantidade = request.Quantidade;
        entity.Tipo = request.Tipo;
        entity.Solicitante = Normalizar(request.Solicitante);
        entity.Observacoes = Normalizar(request.Observacoes);

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<PedidoResponse?> MarcarEnviadoAsync(Guid id, DateTime dataEnvioJW)
    {
        var entity = await _db.Pedidos.FindAsync(id);
        if (entity is null) return null;

        if (entity.Estado != EstadoPedido.Registado)
            throw new InvalidOperationException("So e possivel marcar como enviado um pedido registado.");

        if (dataEnvioJW == default)
            throw new InvalidOperationException("Data de envio no JW Hub e obrigatoria.");

        entity.Estado = EstadoPedido.EnviadoJW;
        entity.DataEnvioJW = NormalizarData(dataEnvioJW);

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<PedidoResponse?> ReceberAsync(Guid id, int quantidadeRecebida, DateTime dataRececao)
    {
        var entity = await _db.Pedidos.FindAsync(id);
        if (entity is null) return null;

        if (entity.Estado is EstadoPedido.Recebido or EstadoPedido.Cancelado)
            throw new InvalidOperationException("Este pedido ja esta fechado.");

        if (quantidadeRecebida <= 0)
            throw new InvalidOperationException("Quantidade recebida deve ser maior que zero.");

        if (quantidadeRecebida > entity.Quantidade)
            throw new InvalidOperationException("Quantidade recebida nao pode exceder a pedida. Use uma remessa para o excesso.");

        if (dataRececao == default)
            throw new InvalidOperationException("Data de rececao e obrigatoria.");

        entity.QuantidadeRecebida = quantidadeRecebida;
        entity.DataRececao = NormalizarData(dataRececao);
        entity.Estado = quantidadeRecebida >= entity.Quantidade
            ? EstadoPedido.Recebido
            : EstadoPedido.RecebidoParcial;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<PedidoResponse?> CancelarAsync(Guid id, string motivo)
    {
        var entity = await _db.Pedidos.FindAsync(id);
        if (entity is null) return null;

        if (entity.Estado == EstadoPedido.Recebido)
            throw new InvalidOperationException("Um pedido recebido nao pode ser cancelado.");

        if (entity.CanceladoEm.HasValue)
            throw new InvalidOperationException("Pedido ja cancelado.");

        var motivoLimpo = Normalizar(motivo);
        if (motivoLimpo is null || motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo do cancelamento e obrigatorio.");

        entity.Estado = EstadoPedido.Cancelado;
        entity.CanceladoEm = DateTime.UtcNow;
        entity.CanceladoMotivo = motivoLimpo;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<List<SugestaoPedidoResponse>> GetSugestoesAsync(Guid idiomaId)
    {
        var idioma = await _db.Idiomas.FindAsync(idiomaId)
            ?? throw new InvalidOperationException("Idioma invalido.");

        var publicacoes = await _db.Publicacoes
            .AsNoTracking()
            .Where(p => p.Ativo
                     && !p.EhPedidoEspecial
                     && (p.LocalArmazenamento == LocalArmazenamento.EstoqueCongregacao
                      || p.LocalArmazenamento == LocalArmazenamento.EstoqueCompartilhado)
                     && (p.IdiomaId == idiomaId || (p.IdiomaId == null && p.Idioma == idioma.Nome)))
            .OrderBy(p => p.Nome)
            .ToListAsync();

        var pubIds = publicacoes.Select(p => p.Id).ToList();
        if (pubIds.Count == 0)
            return new List<SugestaoPedidoResponse>();

        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => pubIds.Contains(m.PublicacaoId) && m.CanceladoEm == null)
            .ToListAsync();

        var porPublicacao = movimentos.ToLookup(m => m.PublicacaoId);
        var agora = DateTime.UtcNow;

        var medias = await _fechos.CalcularMediasPorPublicacaoAsync(
            idiomaId,
            agora.Year,
            agora.Month,
            pubIds);

        var resultado = publicacoes.Select(pub =>
        {
            var stock = StockCalculator.CalcularStock(porPublicacao[pub.Id]);
            var media = medias.GetValueOrDefault(pub.Id);

            return new SugestaoPedidoResponse
            {
                PublicacaoId = pub.Id,
                PublicacaoNome = pub.Nome,
                Codigo = pub.Codigo,
                IdiomaId = idiomaId,
                IdiomaNome = idioma.Nome,
                StockAtual = stock,
                MediaMensal = Math.Round(media, 2),
                AlvoMeses = pub.AlvoMeses,
                Sugestao = StockCalculator.SugerirQuantidade(stock, media, pub.AlvoMeses)
            };
        })
        .OrderByDescending(s => s.Sugestao ?? 0)
        .ThenBy(s => s.PublicacaoNome)
        .ToList();

        return resultado;
    }

    private async Task ValidarAsync(PedidoRequest request)
    {
        var temPublicacao = request.PublicacaoId.HasValue;
        var temDescricao = !string.IsNullOrWhiteSpace(request.DescricaoLivre);

        if (!temPublicacao && !temDescricao)
            throw new InvalidOperationException("E necessario indicar a publicacao ou uma descricao.");

        if (request.Quantidade <= 0)
            throw new InvalidOperationException("Quantidade deve ser maior que zero.");

        if (temPublicacao)
        {
            var existe = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId!.Value);
            if (!existe)
                throw new InvalidOperationException("Publicacao nao encontrada.");
        }

        if (request.IdiomaId.HasValue)
        {
            var existe = await _db.Idiomas.AnyAsync(i => i.Id == request.IdiomaId.Value);
            if (!existe)
                throw new InvalidOperationException("Idioma invalido.");
        }
    }

    private async Task<Guid?> ResolverIdiomaAsync(Guid? idiomaId, Guid? publicacaoId)
    {
        if (idiomaId.HasValue)
            return idiomaId;

        if (!publicacaoId.HasValue)
            return null;

        return await _db.Publicacoes
            .Where(p => p.Id == publicacaoId.Value)
            .Select(p => p.IdiomaId)
            .FirstOrDefaultAsync();
    }

    private static PedidoResponse ToResponse(Pedido p) => new()
    {
        Id = p.Id,
        Data = p.Data,
        PublicacaoId = p.PublicacaoId,
        PublicacaoNome = p.Publicacao?.Nome,
        DescricaoLivre = p.DescricaoLivre,
        IdiomaId = p.IdiomaId,
        IdiomaNome = p.Idioma?.Nome,
        Quantidade = p.Quantidade,
        QuantidadeRecebida = p.QuantidadeRecebida,
        Tipo = p.Tipo,
        Estado = p.Estado,
        Solicitante = p.Solicitante,
        DataEnvioJW = p.DataEnvioJW,
        DataRececao = p.DataRececao,
        Observacoes = p.Observacoes,
        RecorrenteId = p.RecorrenteId,
        CanceladoEm = p.CanceladoEm,
        CanceladoMotivo = p.CanceladoMotivo
    };

    private static DateTime? NormalizarData(DateTime? data)
        => data.HasValue ? DateTime.SpecifyKind(data.Value.Date, DateTimeKind.Utc) : null;

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
