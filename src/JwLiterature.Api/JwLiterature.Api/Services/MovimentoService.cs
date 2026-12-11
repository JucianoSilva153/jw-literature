using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class MovimentoService
{
    private readonly JwLiteratureDbContext _db;

    public MovimentoService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<MovimentoResponse>> GetAllAsync(
        Guid? publicacaoId,
        TipoMovimento? tipo,
        DateTime? de,
        DateTime? ate,
        bool incluirCancelados = true)
    {
        var query = _db.Movimentos
            .AsNoTracking()
            .Include(m => m.Publicacao)
            .Include(m => m.Congregacao)
            .AsQueryable();

        if (!incluirCancelados)
            query = query.Where(m => m.CanceladoEm == null);

        if (publicacaoId.HasValue)
            query = query.Where(m => m.PublicacaoId == publicacaoId.Value);

        if (tipo.HasValue)
            query = query.Where(m => m.Tipo == tipo.Value);

        if (de.HasValue)
            query = query.Where(m => m.Data >= de.Value);

        if (ate.HasValue)
            query = query.Where(m => m.Data <= ate.Value);

        return await query
            .OrderByDescending(m => m.Data)
            .Select(m => ToResponse(m))
            .ToListAsync();
    }

    public async Task<MovimentoResponse?> GetByIdAsync(Guid id)
    {
        var mov = await _db.Movimentos
            .AsNoTracking()
            .Include(m => m.Publicacao)
            .Include(m => m.Congregacao)
            .FirstOrDefaultAsync(m => m.Id == id);

        return mov is null ? null : ToResponse(mov);
    }

    public async Task<MovimentoResponse> CreateAsync(MovimentoRequest request)
    {
        if (request.Tipo == TipoMovimento.Ajuste)
        {
            if (request.Quantidade == 0)
                throw new InvalidOperationException("Quantidade do ajuste deve ser diferente de zero.");
        }
        else if (request.Quantidade <= 0)
        {
            throw new InvalidOperationException("Quantidade deve ser maior que zero.");
        }

        if (request.Tipo == TipoMovimento.SaidaPublicador && request.Origem is null)
            throw new InvalidOperationException("Origem e obrigatoria para SaidaPublicador.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        var congExists = await _db.Congregacoes.AnyAsync(c => c.Id == request.CongregacaoId);
        if (!congExists)
            throw new InvalidOperationException("Congregacao nao encontrada.");

        if (request.Tipo == TipoMovimento.SaidaPublicador && string.IsNullOrWhiteSpace(request.Publicador))
            throw new InvalidOperationException("Publicador e obrigatorio para SaidaPublicador.");

        if (request.Tipo == TipoMovimento.Transferencia
            && request.Origem is not (OrigemMovimento.Deposito or OrigemMovimento.Balcao))
        {
            throw new InvalidOperationException("Transferencia exige origem Deposito ou Balcao.");
        }

        if (request.Tipo is TipoMovimento.Transferencia
            or TipoMovimento.SaidaPublicador
            or TipoMovimento.Cedencia
            or TipoMovimento.SaidaUsoGeral)
        {
            var saldos = await CalcularSaldosNoMomentoAsync(request.PublicacaoId, request.Data);
            var origem = request.Tipo == TipoMovimento.SaidaUsoGeral
                ? OrigemMovimento.Deposito
                : request.Origem ?? OrigemMovimento.Deposito;

            if (origem == OrigemMovimento.Balcao && request.Quantidade > saldos.Balcao)
                throw new InvalidOperationException("Saldo de balcao insuficiente.");

            if (origem == OrigemMovimento.Deposito && request.Quantidade > saldos.Deposito)
                throw new InvalidOperationException("Saldo de deposito insuficiente.");
        }

        var entity = new Movimento
        {
            Id = Guid.NewGuid(),
            Data = request.Data,
            Tipo = request.Tipo,
            PublicacaoId = request.PublicacaoId,
            CongregacaoId = request.CongregacaoId,
            Publicador = request.Publicador?.Trim(),
            Quantidade = request.Quantidade,
            Observacoes = request.Observacoes?.Trim(),
            Origem = request.Origem
        };

        _db.Movimentos.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao criar movimento.");
    }

    public async Task<MovimentoResponse?> CancelarAsync(Guid id, string motivo)
    {
        var entity = await _db.Movimentos.FindAsync(id);
        if (entity is null) return null;

        if (entity.CanceladoEm.HasValue)
            throw new InvalidOperationException("Movimento ja cancelado.");

        var motivoLimpo = motivo?.Trim() ?? string.Empty;
        if (motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo do cancelamento e obrigatorio.");

        entity.CanceladoEm = DateTime.UtcNow;
        entity.CanceladoMotivo = motivoLimpo;
        await _db.SaveChangesAsync();

        return await GetByIdAsync(id);
    }

    private async Task<(int Stock, int Balcao, int Deposito)> CalcularSaldosNoMomentoAsync(
        Guid publicacaoId,
        DateTime data)
    {
        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.PublicacaoId == publicacaoId
                     && m.CanceladoEm == null
                     && m.Data <= data)
            .ToListAsync();

        var stock = StockCalculator.CalcularStock(movimentos);
        var balcao = StockCalculator.CalcularSaldoBalcao(movimentos);
        return (stock, balcao, stock - balcao);
    }

    public async Task<int> CalcularStockAsync(Guid publicacaoId)
    {
        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.PublicacaoId == publicacaoId && m.CanceladoEm == null)
            .ToListAsync();

        return StockCalculator.CalcularStock(movimentos);
    }

    private static MovimentoResponse ToResponse(Movimento m) => new()
    {
        Id = m.Id,
        Data = m.Data,
        Tipo = m.Tipo,
        PublicacaoId = m.PublicacaoId,
        PublicacaoNome = m.Publicacao.Nome,
        CongregacaoId = m.CongregacaoId,
        CongregacaoNome = m.Congregacao.Nome,
        Publicador = m.Publicador,
        Quantidade = m.Quantidade,
        Observacoes = m.Observacoes,
        Origem = m.Origem,
        CanceladoEm = m.CanceladoEm,
        CanceladoMotivo = m.CanceladoMotivo
    };
}
