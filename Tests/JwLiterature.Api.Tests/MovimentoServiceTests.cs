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
    public async Task CalcularStock_Recalcula_AposEliminarMovimento()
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

        await service.DeleteAsync(movId);

        Assert.Equal(0, await service.CalcularStockAsync(pub));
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