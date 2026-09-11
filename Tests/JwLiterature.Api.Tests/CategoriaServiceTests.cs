using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class CategoriaServiceTests
{
    [Fact]
    public async Task Create_TrimNome_ReturnsCreated()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);

        var result = await service.CreateAsync(new CategoriaRequest { Nome = "  Revista  " });

        Assert.Equal("Revista", result.Nome);
        Assert.Single(await service.GetAllAsync());
    }

    [Fact]
    public async Task Create_Duplicado_Throws()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);

        await service.CreateAsync(new CategoriaRequest { Nome = "Revista" });

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new CategoriaRequest { Nome = "revista" }));
    }

    [Fact]
    public async Task Update_Inexistente_ReturnsNull()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);

        var result = await service.UpdateAsync(Guid.NewGuid(), new CategoriaRequest { Nome = "X" });

        Assert.Null(result);
    }

    [Fact]
    public async Task Update_AceitaManterOMesmoNome()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);
        var criada = await service.CreateAsync(new CategoriaRequest { Nome = "Revista" });

        var result = await service.UpdateAsync(criada.Id, new CategoriaRequest { Nome = "Revista" });

        Assert.Equal("Revista", result!.Nome);
    }

    [Fact]
    public async Task Update_NomeOcupadoPorOutra_Throws()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);
        await service.CreateAsync(new CategoriaRequest { Nome = "Livro" });
        var outra = await service.CreateAsync(new CategoriaRequest { Nome = "Folheto" });

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.UpdateAsync(outra.Id, new CategoriaRequest { Nome = "Livro" }));
    }

    [Fact]
    public async Task Delete_SemConfirm_EComPublicacoes_RetornaCountENaoApaga()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);
        var cat = await service.CreateAsync(new CategoriaRequest { Nome = "Revista" });

        var pubService = new PublicacaoService(db.Db);
        await pubService.CreateAsync(new PublicacaoRequest
        {
            Nome = "Sentinelas",
            Idioma = "PT",
            CategoriaId = cat.Id
        });

        var (deleted, publicationCount, _) = await service.DeleteAsync(cat.Id, confirm: false);

        Assert.False(deleted);
        Assert.Equal(1, publicationCount);
        Assert.NotNull(await service.GetByIdAsync(cat.Id));
    }

    [Fact]
    public async Task Delete_ComConfirm_ApagaENulificaCategoriaDasPublicacoes()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);
        var cat = await service.CreateAsync(new CategoriaRequest { Nome = "Revista" });

        var pubService = new PublicacaoService(db.Db);
        await pubService.CreateAsync(new PublicacaoRequest
        {
            Nome = "Sentinelas",
            Idioma = "PT",
            CategoriaId = cat.Id
        });

        var (deleted, publicationCount, _) = await service.DeleteAsync(cat.Id, confirm: true);

        Assert.True(deleted);
        Assert.Equal(1, publicationCount);
        Assert.Null(await service.GetByIdAsync(cat.Id));

        var pubs = await pubService.GetAllAsync();
        var pub = pubs.Single();
        Assert.Null(pub.CategoriaId);
        Assert.Null(pub.CategoriaNome);
    }

    [Fact]
    public async Task Delete_SemPublicacoes_DeleteImediato()
    {
        using var db = new TestDb();
        var service = new CategoriaService(db.Db);
        var cat = await service.CreateAsync(new CategoriaRequest { Nome = "Revista" });

        var (deleted, publicationCount, _) = await service.DeleteAsync(cat.Id, confirm: false);

        Assert.True(deleted);
        Assert.Equal(0, publicationCount);
        Assert.Null(await service.GetByIdAsync(cat.Id));
    }
}