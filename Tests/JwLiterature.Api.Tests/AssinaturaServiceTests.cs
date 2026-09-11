using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class AssinaturaServiceTests
{
    [Fact]
    public async Task Create_ComPublicacaoValida_GuardaPublicacaoIdEQuantidade()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        var result = await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 30 });

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal(pub, result.PublicacaoId);
        Assert.Equal("Traquejos de Proclamacao", result.PublicacaoNome);
        Assert.Equal(30, result.Quantidade);

        var saved = db.Db.Assinaturas.Single();
        Assert.Equal(pub, saved.PublicacaoId);
        Assert.Equal(30, saved.Quantidade);
    }

    [Fact]
    public async Task Create_QuantidadeZeroOuNegativa_Throws()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 0 }));
    }

    [Fact]
    public async Task Create_PublicacaoInexistente_Throws()
    {
        using var db = new TestDb();
        var service = new AssinaturaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new AssinaturaRequest { PublicacaoId = Guid.NewGuid(), Quantidade = 10 }));
    }

    [Fact]
    public async Task Create_SegundaAssinaturaMesmaPublicacao_ThrowsPorUnicidade()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 10 });

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 20 }));

        Assert.Contains("ja existe uma assinatura", ex.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(10, db.Db.Assinaturas.Single().Quantidade);
    }

    [Fact]
    public async Task Update_AlteraQuantidade()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        var created = await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 10 });
        var updated = await service.UpdateAsync(created.Id, new AssinaturaRequest { PublicacaoId = pub, Quantidade = 40 });

        Assert.NotNull(updated);
        Assert.Equal(40, updated.Quantidade);
    }

    [Fact]
    public async Task Update_IdInexistente_RetornaNull()
    {
        using var db = new TestDb();
        var service = new AssinaturaService(db.Db);

        var result = await service.UpdateAsync(Guid.NewGuid(), new AssinaturaRequest { PublicacaoId = Guid.NewGuid(), Quantidade = 10 });

        Assert.Null(result);
    }

    [Fact]
    public async Task Update_ParaPublicacaoOcupadaPorOutra_Throws()
    {
        using var db = new TestDb();
        var (pub1, _) = db.SeedBase();
        var (pub2, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        var created = await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub1, Quantidade = 10 });
        var entity2 = new Assinatura { Id = Guid.NewGuid(), PublicacaoId = pub2, Quantidade = 5 };
        db.Db.Assinaturas.Add(entity2);
        await db.Db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.UpdateAsync(created.Id, new AssinaturaRequest { PublicacaoId = pub2, Quantidade = 8 }));

        Assert.Contains("ja existe uma assinatura", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task GetAll_FiltraPorPublicacao()
    {
        using var db = new TestDb();
        var (pub1, _) = db.SeedBase();
        var (pub2, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub1, Quantidade = 10 });
        await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub2, Quantidade = 20 });

        var filtrado = await service.GetAllAsync(pub1);

        var all = Assert.Single(filtrado);
        Assert.Equal(10, all.Quantidade);

        var todos = await service.GetAllAsync(null);
        Assert.Equal(2, todos.Count);
    }

    [Fact]
    public async Task Delete_RemoveAssinatura()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new AssinaturaService(db.Db);

        var created = await service.CreateAsync(new AssinaturaRequest { PublicacaoId = pub, Quantidade = 10 });

        Assert.True(await service.DeleteAsync(created.Id));
        Assert.False(await service.DeleteAsync(created.Id));
        Assert.Empty(db.Db.Assinaturas);
    }
}