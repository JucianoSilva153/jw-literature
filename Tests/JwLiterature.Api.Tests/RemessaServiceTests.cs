using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class RemessaServiceTests
{
    private static CriarRemessaRequest Request(Guid congregacaoId, params RemessaItemRequest[] itens) => new()
    {
        Numero = $"R-{Guid.NewGuid():N}",
        DataEnvio = new DateTime(2026, 9, 1),
        CongregacaoId = congregacaoId,
        Itens = itens.ToList()
    };

    private static RemessaItemRequest Item(Guid publicacaoId, int enviada, int? recebida = null,
        TipoDivergencia? divergencia = null, string? observacao = null) => new()
    {
        PublicacaoId = publicacaoId,
        QuantidadeEnviada = enviada,
        QuantidadeRecebida = recebida,
        Divergencia = divergencia,
        Observacao = observacao
    };

    [Fact]
    public async Task Create_ComItens_EstadoEmTransito()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));

        Assert.Equal(EstadoRemessa.EmTransito, remessa.Estado);
        Assert.Equal(1, remessa.TotalItens);
        Assert.Equal(10, remessa.TotalEnviado);
        Assert.Equal(10, remessa.TotalRecebido);
        Assert.Single(remessa.Itens);
    }

    [Fact]
    public async Task Create_NumeroDuplicado_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var request = Request(cong, Item(pub, 10));
        await service.CreateAsync(request);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(request));
    }

    [Fact]
    public async Task Create_PublicacaoDuplicada_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(
            Request(cong, Item(pub, 10), Item(pub, 5))));
    }

    [Fact]
    public async Task Create_DanificadoSemObservacao_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(
            Request(cong, Item(pub, 10, 8, TipoDivergencia.Danificado))));
    }

    [Fact]
    public async Task Receber_GeraEntradasSoParaItensDeStock()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        var especial = await db.AdicionarPublicacaoAsync(idioma.Id, "Especial", ehPedidoEspecial: true);
        var grupo = await db.AdicionarPublicacaoAsync(idioma.Id, "Grupo", local: LocalArmazenamento.GrupoTestemunho);

        var service = new RemessaService(db.Db);
        var remessa = await service.CreateAsync(Request(cong,
            Item(pub, 10),
            Item(especial, 5),
            Item(grupo, 3)));

        var recebida = await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        Assert.Equal(EstadoRemessa.Recebida, recebida!.Estado);
        Assert.Equal(3, recebida.Itens.Count);

        var movimentos = db.Db.Movimentos.Where(m => m.RemessaId == remessa.Id).ToList();
        var movimento = Assert.Single(movimentos);
        Assert.Equal(pub, movimento.PublicacaoId);
        Assert.Equal(10, movimento.Quantidade);
        Assert.Equal(TipoMovimento.Entrada, movimento.Tipo);
        Assert.Equal(OrigemMovimento.Remessa, movimento.Origem);
    }

    [Fact]
    public async Task Receber_ComFalta_EstadoComDivergencia()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10, 8)));
        var recebida = await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        Assert.Equal(EstadoRemessa.ComDivergencia, recebida!.Estado);
        Assert.Equal(8, Assert.Single(recebida.Itens).QuantidadeRecebida);
        Assert.Equal(TipoDivergencia.Falta, Assert.Single(recebida.Itens).Divergencia);
        Assert.Equal(8, db.Db.Movimentos.Single(m => m.RemessaId == remessa.Id).Quantidade);
    }

    [Fact]
    public async Task Receber_ComQuantidadeAMais_Permitido()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10, 12)));
        var recebida = await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        Assert.Equal(EstadoRemessa.ComDivergencia, recebida!.Estado);
        Assert.Equal(TipoDivergencia.QuantidadeAMais, Assert.Single(recebida.Itens).Divergencia);
        Assert.Equal(12, db.Db.Movimentos.Single(m => m.RemessaId == remessa.Id).Quantidade);
    }

    [Fact]
    public async Task Receber_DuasVezes_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 16)));
    }

    [Fact]
    public async Task CorrigirRececao_CancelaMovimentosEVoltaATransito()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        var corrigida = await service.CorrigirRececaoAsync(remessa.Id, "Quantidade errada");

        Assert.Equal(EstadoRemessa.EmTransito, corrigida!.Estado);
        Assert.Null(corrigida.DataRececao);
        Assert.All(db.Db.Movimentos.Where(m => m.RemessaId == remessa.Id), m =>
        {
            Assert.NotNull(m.CanceladoEm);
            Assert.Contains("Quantidade errada", m.CanceladoMotivo);
        });

        await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 16));

        Assert.Equal(2, db.Db.Movimentos.Count(m => m.RemessaId == remessa.Id));
        Assert.Equal(1, db.Db.Movimentos.Count(m => m.RemessaId == remessa.Id && m.CanceladoEm == null));
    }

    [Fact]
    public async Task Cancelar_EmTransito_NaoGeraMovimentos()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        var cancelada = await service.CancelarAsync(remessa.Id, "Remessa errada");

        Assert.Equal(EstadoRemessa.Cancelada, cancelada!.Estado);
        Assert.Empty(db.Db.Movimentos.Where(m => m.RemessaId == remessa.Id));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15)));
    }

    [Fact]
    public async Task Cancelar_Recebida_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CancelarAsync(remessa.Id, "Já recebida"));
    }

    [Fact]
    public async Task Divergencia_ResolverSemNota_Throws_EComNotaFecha()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10, 8)));
        var recebida = await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));
        var item = Assert.Single(recebida!.Itens);

        var abertas = await service.GetDivergenciasAsync();
        Assert.Single(abertas);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ResolverDivergenciaAsync(item.Id, " "));

        var resolvida = await service.ResolverDivergenciaAsync(item.Id, "Reenvio pedido à Betel");

        Assert.Equal(EstadoRemessa.Recebida, resolvida!.Estado);
        Assert.Empty(await service.GetDivergenciasAsync());
        Assert.True(Assert.Single(resolvida.Itens).Resolvida);
    }

    [Fact]
    public async Task Rececao_EntraNoFechoDoMes()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();

        var remessas = new RemessaService(db.Db);
        var remessa = await remessas.CreateAsync(Request(cong, Item(pub, 10)));
        await remessas.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        var fechos = new FechoMensalService(db.Db);
        var fecho = await fechos.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        var item = Assert.Single(fecho.Itens);
        Assert.Equal(10, item.Recebido);
        Assert.Equal(10, item.StockAtual);
    }

    [Fact]
    public async Task Update_SubstituiItens_EmTransito()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub1, cong) = db.SeedBase();
        var pub2 = await db.AdicionarPublicacaoAsync(idioma.Id, "Segunda");

        var service = new RemessaService(db.Db);
        var remessa = await service.CreateAsync(Request(cong, Item(pub1, 10)));

        var request = Request(cong, Item(pub2, 20));
        request.Numero = remessa.Numero;

        var atualizada = await service.UpdateAsync(remessa.Id, request);

        var item = Assert.Single(atualizada!.Itens);
        Assert.Equal(pub2, item.PublicacaoId);
        Assert.Equal(20, item.QuantidadeEnviada);
    }

    [Fact]
    public async Task Update_Recebida_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        await service.ReceberAsync(remessa.Id, new DateTime(2026, 9, 15));

        var request = Request(cong, Item(pub, 20));
        request.Numero = remessa.Numero;

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.UpdateAsync(remessa.Id, request));
    }

    [Fact]
    public async Task AtualizarItem_DivergenciaIncoerente_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RemessaService(db.Db);

        var remessa = await service.CreateAsync(Request(cong, Item(pub, 10)));
        var item = Assert.Single(remessa.Itens);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.AtualizarItemAsync(
            remessa.Id,
            item.Id,
            new AtualizarRemessaItemRequest
            {
                QuantidadeRecebida = 8,
                Divergencia = TipoDivergencia.Nenhuma
            }));

        var atualizada = await service.AtualizarItemAsync(remessa.Id, item.Id, new AtualizarRemessaItemRequest
        {
            QuantidadeRecebida = 8,
            Divergencia = TipoDivergencia.Falta,
            Observacao = "Faltou uma caixa"
        });

        Assert.Equal(TipoDivergencia.Falta, Assert.Single(atualizada!.Itens).Divergencia);
    }
}
