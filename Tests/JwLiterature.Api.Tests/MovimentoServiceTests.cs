using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class MovimentoServiceTests
{
    [Fact]
    public async Task CalcularStock_SomaEntradas_MenosTodasAsSaidas()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 15, new DateTime(2026, 8, 5), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaUsoGeral, 10, new DateTime(2026, 8, 8));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Cedencia, 5, new DateTime(2026, 8, 10));

        var stock = await service.CalcularStockAsync(pub);

        Assert.Equal(80, stock);
    }

    [Fact]
    public async Task CalcularStock_Recalcula_AposCancelarMovimento()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        var movId = (await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 100
        })).Id;

        Assert.Equal(100, await service.CalcularStockAsync(pub));

        var cancelado = await service.CancelarAsync(movId, "Registo duplicado");

        Assert.NotNull(cancelado);
        Assert.True(cancelado!.Cancelado);
        Assert.Equal(0, await service.CalcularStockAsync(pub));
    }

    [Fact]
    public async Task Cancelar_SemMotivo_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        var movId = (await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 10
        })).Id;

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CancelarAsync(movId, "  "));
    }

    [Fact]
    public async Task Cancelar_DuasVezes_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        var movId = (await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 10
        })).Id;

        await service.CancelarAsync(movId, "Primeiro cancelamento");

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CancelarAsync(movId, "Segundo cancelamento"));
    }

    [Fact]
    public async Task Create_TransferenciaDepositoParaBalcao_MantemTotalEMoveSplit()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 100
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            Origem = OrigemMovimento.Deposito,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 30
        });

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(100, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(30, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public async Task Create_TransferenciaAcimaDoDeposito_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 10
        });

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            Origem = OrigemMovimento.Deposito,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 11
        }));
    }

    [Fact]
    public async Task Create_TransferenciaSemOrigem_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 1
        }));
    }

    [Fact]
    public async Task Create_SaidaPublicadorDoBalcao_DescontaBalcao()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 100
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            Origem = OrigemMovimento.Deposito,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 30
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 3),
            Tipo = TipoMovimento.SaidaPublicador,
            Origem = OrigemMovimento.Balcao,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Publicador = "Ana",
            Quantidade = 10
        });

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(90, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(20, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public async Task Create_SaidaPublicadorBalcaoAcimaDoSaldo_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 10
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            Origem = OrigemMovimento.Deposito,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 5
        });

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 3),
            Tipo = TipoMovimento.SaidaPublicador,
            Origem = OrigemMovimento.Balcao,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Publicador = "Ana",
            Quantidade = 6
        }));
    }

    [Fact]
    public async Task Create_CedenciaDoBalcao_DescontaBalcao()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 100
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 2),
            Tipo = TipoMovimento.Transferencia,
            Origem = OrigemMovimento.Deposito,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 30
        });

        await service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 3),
            Tipo = TipoMovimento.Cedencia,
            Origem = OrigemMovimento.Balcao,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 5
        });

        var movimentos = db.Db.Movimentos.ToList();
        Assert.Equal(95, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(25, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public async Task Create_QuantidadeZero_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 0
        }));
    }

    [Fact]
    public async Task Create_SaidaPublicadorSemPublicador_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.SaidaPublicador,
            PublicacaoId = pub,
            CongregacaoId = cong,
            Quantidade = 5
        }));
    }

    [Fact]
    public async Task Create_PublicacaoOuCongregacaoInexistente_Throws()
    {
        using var db = new TestDb();
        var (_, cong) = db.SeedBase();
        var service = new MovimentoService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(new MovimentoRequest
        {
            Data = new DateTime(2026, 8, 1),
            Tipo = TipoMovimento.Entrada,
            PublicacaoId = Guid.NewGuid(),
            CongregacaoId = cong,
            Quantidade = 5
        }));
    }
}