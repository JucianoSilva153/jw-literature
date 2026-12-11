using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class PedidoServiceTests
{
    private static PedidoService CreateService(TestDb db)
        => new(db.Db, new FechoMensalService(db.Db));

    [Fact]
    public async Task Create_ComPublicacao_HerdeIdioma()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();

        var pedido = await CreateService(db).CreateAsync(new PedidoRequest
        {
            PublicacaoId = pub,
            Quantidade = 10,
            Tipo = TipoPedido.Unico
        });

        Assert.Equal(EstadoPedido.Registado, pedido.Estado);
        Assert.Equal(idioma.Id, pedido.IdiomaId);
        Assert.Equal(10, pedido.Quantidade);
        Assert.Equal(0, pedido.QuantidadeRecebida);
    }

    [Fact]
    public async Task Create_EspecialComDescricao_Permitido()
    {
        using var db = new TestDb();
        db.SeedBase();

        var pedido = await CreateService(db).CreateAsync(new PedidoRequest
        {
            DescricaoLivre = "Bíblia em letras grandes",
            Quantidade = 1,
            Tipo = TipoPedido.Especial,
            Solicitante = "Irmã Joana"
        });

        Assert.Equal(TipoPedido.Especial, pedido.Tipo);
        Assert.Equal("Irmã Joana", pedido.Solicitante);
        Assert.Null(pedido.PublicacaoId);
    }

    [Fact]
    public async Task Create_SemItemNemDescricao_Throws()
    {
        using var db = new TestDb();
        db.SeedBase();

        await Assert.ThrowsAsync<InvalidOperationException>(() => CreateService(db).CreateAsync(new PedidoRequest
        {
            Quantidade = 1
        }));
    }

    [Fact]
    public async Task Create_QuantidadeZero_Throws()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();

        await Assert.ThrowsAsync<InvalidOperationException>(() => CreateService(db).CreateAsync(new PedidoRequest
        {
            PublicacaoId = pub,
            Quantidade = 0
        }));
    }

    [Fact]
    public async Task MarcarEnviado_Registado_MudaEstado()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var pedido = await service.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });
        var enviado = await service.MarcarEnviadoAsync(pedido.Id, new DateTime(2026, 9, 5));

        Assert.Equal(EstadoPedido.EnviadoJW, enviado!.Estado);
        Assert.Equal(new DateTime(2026, 9, 5), enviado.DataEnvioJW!.Value.Date);
    }

    [Fact]
    public async Task Receber_ParcialDepoisTotal()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var pedido = await service.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });

        var parcial = await service.ReceberAsync(pedido.Id, 4, new DateTime(2026, 9, 10));
        Assert.Equal(EstadoPedido.RecebidoParcial, parcial!.Estado);
        Assert.Equal(4, parcial.QuantidadeRecebida);

        var total = await service.ReceberAsync(pedido.Id, 10, new DateTime(2026, 9, 12));
        Assert.Equal(EstadoPedido.Recebido, total!.Estado);
        Assert.Equal(10, total.QuantidadeRecebida);
    }

    [Fact]
    public async Task Receber_AcimaDoPedido_Throws()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var pedido = await service.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ReceberAsync(pedido.Id, 11, new DateTime(2026, 9, 10)));
    }

    [Fact]
    public async Task Cancelar_Registado_MudaEstado()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var pedido = await service.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });
        var cancelado = await service.CancelarAsync(pedido.Id, "Pedido duplicado");

        Assert.Equal(EstadoPedido.Cancelado, cancelado!.Estado);
        Assert.True(cancelado.Cancelado);
    }

    [Fact]
    public async Task Cancelar_Recebido_Throws()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = CreateService(db);

        var pedido = await service.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });
        await service.ReceberAsync(pedido.Id, 10, new DateTime(2026, 9, 10));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CancelarAsync(pedido.Id, "Já recebido"));
    }

    [Fact]
    public async Task GetSugestoes_UsaMediaDosMovimentosQuandoNaoHaFechos()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        var agora = DateTime.UtcNow;

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 50, agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-1), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-2), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-3), "Ana");

        var sugestoes = await CreateService(db).GetSugestoesAsync(idioma.Id);

        var item = Assert.Single(sugestoes);
        Assert.Equal(20, item.StockAtual);
        Assert.Equal(10, item.MediaMensal);
        Assert.Equal(10, item.Sugestao);
    }

    [Fact]
    public async Task GetSugestoes_ExcluiEspeciaisEGrupos()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();
        await db.AdicionarPublicacaoAsync(idioma.Id, "Especial", ehPedidoEspecial: true);
        await db.AdicionarPublicacaoAsync(idioma.Id, "Grupo", local: LocalArmazenamento.GrupoTestemunho);

        var sugestoes = await CreateService(db).GetSugestoesAsync(idioma.Id);

        Assert.Single(sugestoes);
        Assert.DoesNotContain(sugestoes, s => s.PublicacaoNome == "Especial");
        Assert.DoesNotContain(sugestoes, s => s.PublicacaoNome == "Grupo");
    }
}
