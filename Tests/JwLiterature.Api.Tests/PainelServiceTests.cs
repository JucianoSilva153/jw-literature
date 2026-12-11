using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class PainelServiceTests
{
    private static PainelService Create(TestDb db)
    {
        var fechos = new FechoMensalService(db.Db);
        var remessas = new RemessaService(db.Db);
        var pedidos = new PedidoService(db.Db, fechos);
        var recorrentes = new PedidoRecorrenteService(db.Db, pedidos);
        var stock = new StockService(db.Db);
        var idiomas = new IdiomaService(db.Db);
        return new PainelService(fechos, remessas, pedidos, recorrentes, stock, idiomas);
    }

    private static CriarRemessaRequest Remessa(Guid congregacaoId, Guid publicacaoId, int diasAtras = 0)
        => new()
        {
            Numero = $"R-{Guid.NewGuid():N}",
            DataEnvio = DateTime.UtcNow.AddDays(-diasAtras),
            CongregacaoId = congregacaoId,
            Itens = new List<RemessaItemRequest>
            {
                new() { PublicacaoId = publicacaoId, QuantidadeEnviada = 10 }
            }
        };

    [Fact]
    public async Task GetAsync_SemDados_IncluiBlocoFechosEOmiteVazios()
    {
        using var db = new TestDb();
        db.SeedIdioma();

        var painel = await Create(db).GetAsync();

        Assert.Contains(painel.Blocos, b => b.Chave == "fechos");
        Assert.DoesNotContain(painel.Blocos, b => b.Chave == "remessas");
        Assert.DoesNotContain(painel.Blocos, b => b.Chave == "divergencias");
        Assert.Equal(painel.Blocos.Count, painel.Resumo.Criticos + painel.Resumo.Alertas + painel.Resumo.Informacoes + painel.Resumo.Ok);
    }

    [Fact]
    public async Task RemessaEmTransito20Dias_Alerta()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);
        await service.CreateAsync(Remessa(cong, pub, diasAtras: 20));

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "remessas");
        var item = Assert.Single(bloco.Itens);
        Assert.Equal(SeveridadePainel.Alerta, item.Severidade);
    }

    [Fact]
    public async Task DivergenciaFaltaHa10Dias_Critico()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var request = Remessa(cong, pub);
        request.Itens[0].QuantidadeRecebida = 8;
        var remessa = await service.CreateAsync(request);
        await service.ReceberAsync(remessa.Id, DateTime.UtcNow.Date);

        var tracked = await db.Db.Remessas.FindAsync(remessa.Id);
        tracked!.DataRececao = DateTime.UtcNow.AddDays(-10);
        await db.Db.SaveChangesAsync();

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "divergencias");
        var item = Assert.Single(bloco.Itens);
        Assert.Equal(SeveridadePainel.Critico, item.Severidade);
    }

    [Fact]
    public async Task PedidoEnviadoHa40Dias_Alerta()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var fechos = new FechoMensalService(db.Db);
        var pedidos = new PedidoService(db.Db, fechos);

        var pedido = await pedidos.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 10 });
        await pedidos.MarcarEnviadoAsync(pedido.Id, DateTime.UtcNow.AddDays(-40));

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "pedidos");
        var item = Assert.Single(bloco.Itens);
        Assert.Equal(SeveridadePainel.Alerta, item.Severidade);
    }

    [Fact]
    public async Task RecorrenteDevidaHa10Dias_Alerta()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, _) = db.SeedBase();
        var fechos = new FechoMensalService(db.Db);
        var pedidos = new PedidoService(db.Db, fechos);
        var recorrentes = new PedidoRecorrenteService(db.Db, pedidos);

        await recorrentes.CreateAsync(new PedidoRecorrenteRequest
        {
            PublicacaoId = pub,
            IdiomaId = idioma.Id,
            Formato = Formato.Regular,
            Quantidade = 10,
            ProximoPedido = DateTime.UtcNow.AddDays(-10)
        });

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "recorrentes");
        var item = Assert.Single(bloco.Itens);
        Assert.Equal(SeveridadePainel.Alerta, item.Severidade);
    }

    [Fact]
    public async Task StockRutura_Critico()
    {
        using var db = new TestDb();
        db.SeedBase();

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "stock-rutura");
        Assert.Equal(SeveridadePainel.Critico, bloco.Severidade);
    }

    [Fact]
    public async Task StockExcesso_Alerta()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var agora = DateTime.UtcNow;

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 1, agora.AddDays(-10), "Ana");

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "stock-excesso");
        Assert.Equal(SeveridadePainel.Alerta, bloco.Severidade);
    }

    [Fact]
    public async Task Sugestoes_Info()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var agora = DateTime.UtcNow;

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 50, agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-1), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-2), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, agora.AddMonths(-3), "Ana");

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "sugestoes");
        Assert.Equal(SeveridadePainel.Info, bloco.Severidade);
    }

    [Fact]
    public async Task Bloco_LimitaCincoItensMasContaTodos()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        for (var i = 0; i < 6; i++)
            await service.CreateAsync(Remessa(cong, pub, diasAtras: 2));

        var painel = await Create(db).GetAsync();

        var bloco = Assert.Single(painel.Blocos, b => b.Chave == "remessas");
        Assert.Equal(6, bloco.Contagem);
        Assert.Equal(5, bloco.Itens.Count);
    }
}
