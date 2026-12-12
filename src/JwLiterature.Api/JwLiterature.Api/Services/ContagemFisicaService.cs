using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class ContagemFisicaService
{
    private readonly JwLiteratureDbContext _db;

    public ContagemFisicaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<ContagemFisicaResponse>> GetAllAsync(
        Guid? congregacaoId,
        Guid? publicacaoId,
        DateTime? de,
        DateTime? ate)
    {
        var query = _db.ContagensFisicas
            .AsNoTracking()
            .Include(c => c.Publicacao)
            .Include(c => c.Congregacao)
            .AsQueryable();

        if (congregacaoId.HasValue)
            query = query.Where(c => c.CongregacaoId == congregacaoId.Value);

        if (publicacaoId.HasValue)
            query = query.Where(c => c.PublicacaoId == publicacaoId.Value);

        if (de.HasValue)
            query = query.Where(c => c.Data >= de.Value);

        if (ate.HasValue)
            query = query.Where(c => c.Data <= ate.Value);

        return await query
            .OrderByDescending(c => c.Data)
            .Select(c => ToResponse(c))
            .ToListAsync();
    }

    public async Task<ContagemFisicaResponse?> GetByIdAsync(Guid id)
    {
        var contagem = await _db.ContagensFisicas
            .AsNoTracking()
            .Include(c => c.Publicacao)
            .Include(c => c.Congregacao)
            .FirstOrDefaultAsync(c => c.Id == id);

        return contagem is null ? null : ToResponse(contagem);
    }

    public async Task<ContagemFisicaResponse> CreateAsync(ContagemFisicaRequest request)
    {
        var congExists = await _db.Congregacoes.AnyAsync(c => c.Id == request.CongregacaoId);
        if (!congExists)
            throw new InvalidOperationException("Congregacao nao encontrada.");

        var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId);
        if (!pubExists)
            throw new InvalidOperationException("Publicacao nao encontrada.");

        if (request.QuantidadeContada < 0)
            throw new InvalidOperationException("Quantidade contada nao pode ser negativa.");

        var (balcao, deposito) = ResolverContagem(request);
        if (balcao < 0 || deposito < 0)
            throw new InvalidOperationException("As quantidades do balcao e do deposito nao podem ser negativas.");

        var quantidadeContada = balcao + deposito;

        var (sistemaTotal, sistemaBalcao, sistemaDeposito) =
            await CalcularSaldosNoMomentoAsync(request.PublicacaoId, request.Data);

        var diferencaTotal = quantidadeContada - sistemaTotal;
        var diferencaBalcao = balcao - sistemaBalcao;
        var diferencaDeposito = deposito - sistemaDeposito;

        var entity = new ContagemFisica
        {
            Id = Guid.NewGuid(),
            Data = request.Data,
            CongregacaoId = request.CongregacaoId,
            PublicacaoId = request.PublicacaoId,
            QuantidadeContada = quantidadeContada,
            QuantidadeBalcao = balcao,
            QuantidadeDeposito = deposito,
            QuantidadeCalculadaNoMomento = sistemaTotal,
            SaldoBalcaoCalculado = sistemaBalcao,
            SaldoDepositoCalculado = sistemaDeposito,
            Diferenca = diferencaTotal,
            DiferencaBalcao = diferencaBalcao,
            DiferencaDeposito = diferencaDeposito,
            Observacoes = request.Observacoes
        };

        _db.ContagensFisicas.Add(entity);

        // 1) Ajusta o total. O ajuste cai no deposito (nao altera o balcao).
        if (diferencaTotal != 0)
        {
            _db.Movimentos.Add(new Movimento
            {
                Id = Guid.NewGuid(),
                Data = request.Data,
                CongregacaoId = request.CongregacaoId,
                PublicacaoId = request.PublicacaoId,
                Tipo = TipoMovimento.Ajuste,
                Origem = OrigemMovimento.Contagem,
                Quantidade = diferencaTotal,
                Observacoes = string.IsNullOrWhiteSpace(request.Observacoes)
                    ? "Ajuste automatico de contagem fisica."
                    : $"Ajuste automatico de contagem fisica: {request.Observacoes}"
            });
        }

        // 2) Corrige a repartição balcao/deposito sem alterar o total.
        if (diferencaBalcao != 0)
        {
            _db.Movimentos.Add(new Movimento
            {
                Id = Guid.NewGuid(),
                Data = request.Data,
                CongregacaoId = request.CongregacaoId,
                PublicacaoId = request.PublicacaoId,
                Tipo = TipoMovimento.Transferencia,
                Origem = diferencaBalcao > 0
                    ? OrigemMovimento.Deposito
                    : OrigemMovimento.Balcao,
                Quantidade = Math.Abs(diferencaBalcao),
                Observacoes = "Correcao de contagem fisica (balcao/deposito)."
            });
        }

        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id)
            ?? throw new InvalidOperationException("Erro ao registar contagem.");
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.ContagensFisicas.FindAsync(id);
        if (entity is null) return false;

        _db.ContagensFisicas.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task<(int Total, int Balcao, int Deposito)> CalcularSaldosNoMomentoAsync(
        Guid publicacaoId,
        DateTime momento)
    {
        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => m.PublicacaoId == publicacaoId
                     && m.CanceladoEm == null
                     && m.Data <= momento)
            .ToListAsync();

        var total = StockCalculator.CalcularStock(movimentos);
        var balcao = StockCalculator.CalcularSaldoBalcao(movimentos);
        return (total, balcao, total - balcao);
    }

    private static (int Balcao, int Deposito) ResolverContagem(ContagemFisicaRequest request)
    {
        // Compatibilidade com contagens antigas: só total -> assume depósito.
        if (!request.QuantidadeBalcao.HasValue && !request.QuantidadeDeposito.HasValue)
            return (0, request.QuantidadeContada);

        if (request.QuantidadeBalcao.HasValue && request.QuantidadeDeposito.HasValue)
            return (request.QuantidadeBalcao.Value, request.QuantidadeDeposito.Value);

        if (request.QuantidadeBalcao.HasValue)
            return (request.QuantidadeBalcao.Value, request.QuantidadeContada - request.QuantidadeBalcao.Value);

        return (request.QuantidadeContada - request.QuantidadeDeposito!.Value, request.QuantidadeDeposito.Value);
    }

    private static ContagemFisicaResponse ToResponse(ContagemFisica c) => new()
    {
        Id = c.Id,
        Data = c.Data,
        CongregacaoId = c.CongregacaoId,
        CongregacaoNome = c.Congregacao.Nome,
        PublicacaoId = c.PublicacaoId,
        PublicacaoNome = c.Publicacao.Nome,
        QuantidadeContada = c.QuantidadeContada,
        QuantidadeBalcao = c.QuantidadeBalcao,
        QuantidadeDeposito = c.QuantidadeDeposito,
        QuantidadeCalculadaNoMomento = c.QuantidadeCalculadaNoMomento,
        SaldoBalcaoCalculado = c.SaldoBalcaoCalculado,
        SaldoDepositoCalculado = c.SaldoDepositoCalculado,
        Diferenca = c.Diferenca,
        DiferencaBalcao = c.DiferencaBalcao,
        DiferencaDeposito = c.DiferencaDeposito,
        Observacoes = c.Observacoes
    };
}
