using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class ContagemFisicaServiceTests
{
    [Fact]
    public async Task Create_CalculaDiferenca_QuandoContadaIgual()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 20, new DateTime(2026, 8, 5), "Ana");

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 80
        });

        Assert.Equal(80, contagem.QuantidadeCalculadaNoMomento);
        Assert.Equal(0, contagem.Diferenca);
    }

    [Fact]
    public async Task Create_DiferencaNegativa_QuandoContadaMenos()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 20, new DateTime(2026, 8, 5), "Ana");

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 75
        });

        Assert.Equal(80, contagem.QuantidadeCalculadaNoMomento);
        Assert.Equal(-5, contagem.Diferenca);
    }

    [Fact]
    public async Task Create_IgnoraMovimentosDepoisDoMomento()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 10));

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 5),
            PublicacaoId = pub,
            QuantidadeContada = 50
        });

        Assert.Equal(0, contagem.QuantidadeCalculadaNoMomento);
        Assert.Equal(50, contagem.Diferenca);
    }

    [Fact]
    public async Task Create_NaoAlteraHistorico_QuandoDiferencaDetetada()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 20, new DateTime(2026, 8, 5), "Ana");

        await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 75
        });

        var movimentos = db.Db.Movimentos.Where(m => m.PublicacaoId == pub).ToList();

        Assert.Equal(3, movimentos.Count);
    }

    [Fact]
    public async Task Create_ContagemComBalcaoEDeposito_CorrigeSplit()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Transferencia, 30,
            new DateTime(2026, 8, 2), origem: OrigemMovimento.Deposito);

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 90,
            QuantidadeBalcao = 20,
            QuantidadeDeposito = 70
        });

        Assert.Equal(20, contagem.QuantidadeBalcao);
        Assert.Equal(70, contagem.QuantidadeDeposito);
        Assert.Equal(30, contagem.SaldoBalcaoCalculado);
        Assert.Equal(70, contagem.SaldoDepositoCalculado);
        Assert.Equal(-10, contagem.Diferenca);
        Assert.Equal(-10, contagem.DiferencaBalcao);
        Assert.Equal(0, contagem.DiferencaDeposito);

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(90, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(20, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));

        Assert.Contains(movimentos, m => m.Tipo == TipoMovimento.Ajuste && m.Quantidade == -10);
        Assert.Contains(movimentos, m => m.Tipo == TipoMovimento.Transferencia
                                      && m.Origem == OrigemMovimento.Balcao
                                      && m.Quantidade == 10);
    }

    [Fact]
    public async Task Create_ContagemComExcessoNoBalcao_CorrigeSplit()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Transferencia, 30,
            new DateTime(2026, 8, 2), origem: OrigemMovimento.Deposito);

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 110,
            QuantidadeBalcao = 40,
            QuantidadeDeposito = 70
        });

        Assert.Equal(10, contagem.Diferenca);
        Assert.Equal(10, contagem.DiferencaBalcao);
        Assert.Equal(0, contagem.DiferencaDeposito);

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(110, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(40, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));

        Assert.Contains(movimentos, m => m.Tipo == TipoMovimento.Ajuste && m.Quantidade == 10);
        Assert.Contains(movimentos, m => m.Tipo == TipoMovimento.Transferencia
                                      && m.Origem == OrigemMovimento.Deposito
                                      && m.Quantidade == 10);
    }

    [Fact]
    public async Task Create_ContagemComDepositoDiferente_AjustaTotal()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Transferencia, 30,
            new DateTime(2026, 8, 2), origem: OrigemMovimento.Deposito);

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 90,
            QuantidadeBalcao = 30,
            QuantidadeDeposito = 60
        });

        Assert.Equal(-10, contagem.Diferenca);
        Assert.Equal(0, contagem.DiferencaBalcao);
        Assert.Equal(-10, contagem.DiferencaDeposito);

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(90, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(30, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(60, StockCalculator.CalcularSaldoDeposito(movimentos));

        Assert.Contains(movimentos, m => m.Tipo == TipoMovimento.Ajuste && m.Quantidade == -10);
        // Apenas a transferência inicial (depósito -> balcão), nenhuma correção de split.
        Assert.Single(movimentos, m => m.Tipo == TipoMovimento.Transferencia);
    }

    [Fact]
    public async Task Create_ContagemSoTotal_AssumeDeposito()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));

        var contagem = await service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = 90
        });

        Assert.Equal(0, contagem.QuantidadeBalcao);
        Assert.Equal(90, contagem.QuantidadeDeposito);
        Assert.Equal(0, contagem.SaldoBalcaoCalculado);
        Assert.Equal(100, contagem.SaldoDepositoCalculado);
        Assert.Equal(-10, contagem.Diferenca);
    }

    [Fact]
    public async Task Create_QuantidadeNegativa_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new ContagemFisicaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new ContagemFisicaRequest
        {
            CongregacaoId = cong,
            Data = new DateTime(2026, 8, 10),
            PublicacaoId = pub,
            QuantidadeContada = -1
        }));
    }
}