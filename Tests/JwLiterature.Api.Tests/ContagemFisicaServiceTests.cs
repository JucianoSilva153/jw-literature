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