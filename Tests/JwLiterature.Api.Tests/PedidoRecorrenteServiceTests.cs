using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class PedidoRecorrenteServiceTests
{
    private static PedidoRecorrenteService CreateService(TestDb db)
        => new(db.Db, new PedidoService(db.Db, new FechoMensalService(db.Db)));

    private static PedidoRecorrenteRequest Request(Guid publicacaoId, Guid idiomaId, int quantidade = 10)
        => new()
        {
            PublicacaoId = publicacaoId,
            IdiomaId = idiomaId,
            Formato = Formato.Regular,
            Quantidade = quantidade,
            Periodicidade = Periodicidade.Mensal,
            Ativo = true
        };

    [Fact]
    public async Task Create_Recorrente_ComDados()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();

        var recorrente = await CreateService(db).CreateAsync(Request(pub, idioma.Id, 25));

        Assert.Equal(25, recorrente.Quantidade);
        Assert.True(recorrente.Ativo);
        Assert.False(recorrente.Devido);
    }

    [Fact]
    public async Task Create_DuplicadoMesmaPublicacaoIdiomaFormato_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        await service.CreateAsync(Request(pub, idioma.Id));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(Request(pub, idioma.Id, 20)));
    }

    [Fact]
    public async Task Update_Quantidade()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var criado = await service.CreateAsync(Request(pub, idioma.Id, 10));
        var atualizado = await service.UpdateAsync(criado.Id, Request(pub, idioma.Id, 40));

        Assert.Equal(40, atualizado!.Quantidade);
    }

    [Fact]
    public async Task GerarPedido_CriaPedidoEAtualizaDatas()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var recorrente = await service.CreateAsync(Request(pub, idioma.Id, 15));
        var pedido = await service.GerarPedidoAsync(recorrente.Id);

        Assert.NotNull(pedido);
        Assert.Equal(TipoPedido.Recorrente, pedido!.Tipo);
        Assert.Equal(recorrente.Id, pedido.RecorrenteId);
        Assert.Equal(15, pedido.Quantidade);
        Assert.Equal(EstadoPedido.Registado, pedido.Estado);

        var atualizado = await service.GetByIdAsync(recorrente.Id);
        Assert.NotNull(atualizado!.UltimoPedido);
        Assert.NotNull(atualizado.ProximoPedido);
        Assert.Equal(atualizado.UltimoPedido!.Value.AddMonths(1).Date, atualizado.ProximoPedido!.Value.Date);
    }

    [Fact]
    public async Task Delete_SemHistorico_Remove()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var recorrente = await service.CreateAsync(Request(pub, idioma.Id));

        Assert.True(await service.DeleteAsync(recorrente.Id));
        Assert.Null(await service.GetByIdAsync(recorrente.Id));
    }

    [Fact]
    public async Task Delete_ComHistorico_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var recorrente = await service.CreateAsync(Request(pub, idioma.Id));
        await service.GerarPedidoAsync(recorrente.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DeleteAsync(recorrente.Id));
    }

    [Fact]
    public async Task GetDevidos_FiltraAtivosEData()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        var pub2 = await db.AdicionarPublicacaoAsync(idioma.Id, "Segunda");
        var service = CreateService(db);

        var hoje = DateTime.UtcNow.Date;

        var devido = Request(pub, idioma.Id);
        devido.ProximoPedido = hoje.AddDays(-1);
        await service.CreateAsync(devido);

        var futuro = Request(pub2, idioma.Id);
        futuro.ProximoPedido = hoje.AddDays(5);
        await service.CreateAsync(futuro);

        var devidos = await service.GetDevidosAsync();

        var item = Assert.Single(devidos);
        Assert.Equal(pub, item.PublicacaoId);
    }

    [Fact]
    public async Task Gerar_Inativo_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var request = Request(pub, idioma.Id);
        request.Ativo = false;
        var recorrente = await service.CreateAsync(request);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.GerarPedidoAsync(recorrente.Id));
    }
}
