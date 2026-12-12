using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class FechoMensalServiceTests
{
    private static readonly DateTime Agosto = new(2026, 8, 1);

    [Fact]
    public async Task Create_IncluiSoItensDeStockDoIdioma()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();

        await db.AdicionarPublicacaoAsync(idioma.Id, "Pedido especial", ehPedidoEspecial: true);
        await db.AdicionarPublicacaoAsync(idioma.Id, "Grupo de testemunho",
            local: LocalArmazenamento.GrupoTestemunho);
        await db.AdicionarPublicacaoAsync(idioma.Id, "Equipamento",
            local: LocalArmazenamento.Equipamento);

        var outroIdioma = db.SeedIdioma("pt-AO", "Português (Angola)");
        await db.AdicionarPublicacaoAsync(outroIdioma.Id, "Outro idioma");

        var service = new FechoMensalService(db.Db);

        var fecho = await service.CreateAsync(new CriarFechoRequest
        {
            Ano = 2026,
            Mes = 9,
            IdiomaId = idioma.Id
        });

        var item = Assert.Single(fecho.Itens);
        Assert.Equal(pub, item.PublicacaoId);
    }

    [Fact]
    public async Task Create_CalculaFormulaOficialComAjustes()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 10));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 20, new DateTime(2026, 9, 5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Ajuste, -2, new DateTime(2026, 9, 6));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, new DateTime(2026, 9, 10), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Cedencia, 6, new DateTime(2026, 9, 12));

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        var item = Assert.Single(fecho.Itens);
        Assert.Equal(100, item.StockAnterior);
        Assert.Equal(20, item.Recebido);
        Assert.Equal(-2, item.Ajustes);
        Assert.Equal(16, item.SaidasRegistadas);
        Assert.Equal(102, item.StockAtual);
        Assert.Equal(16, item.SaidasOficiais);
        Assert.Equal(0, item.Divergencia);
    }

    [Fact]
    public async Task Create_Idempotente_DevolveMesmoFecho()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();

        var service = new FechoMensalService(db.Db);
        var primeiro = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var segundo = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        Assert.Equal(primeiro.Id, segundo.Id);
        Assert.Single(segundo.Itens);
    }

    [Fact]
    public async Task AtualizarItem_DivergenciaSemObservacao_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agosto);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(fecho.Itens);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.AtualizarItemAsync(
            fecho.Id,
            item.Id,
            new FechoMensalItemUpdateRequest { StockAtual = 90, Concluido = true }));
    }

    [Fact]
    public async Task AtualizarItem_ComDivergenciaEObservacao_PermiteConcluir()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agosto);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(fecho.Itens);

        var atualizado = await service.AtualizarItemAsync(fecho.Id, item.Id, new FechoMensalItemUpdateRequest
        {
            StockAtual = 90,
            Concluido = true,
            Observacoes = "Faltaram 10 exemplares na contagem."
        });

        var linha = Assert.Single(atualizado!.Itens);
        Assert.Equal(90, linha.StockAtual);
        Assert.Equal(10, linha.Divergencia);
        Assert.True(linha.Concluido);
    }

    [Fact]
    public async Task MarcarPronto_ComItensPorConcluir_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.MarcarProntoAsync(fecho.Id));
    }

    [Fact]
    public async Task Fluxo_ProntoEnviarEReabrir()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        foreach (var item in fecho.Itens)
        {
            await service.AtualizarItemAsync(fecho.Id, item.Id, new FechoMensalItemUpdateRequest
            {
                StockAtual = item.StockAtual,
                Concluido = true
            });
        }

        var pronto = await service.MarcarProntoAsync(fecho.Id);
        Assert.Equal(EstadoFecho.Pronto, pronto!.Estado);
        Assert.NotNull(pronto.DataPronto);

        var enviado = await service.EnviarAsync(fecho.Id, new DateTime(2026, 10, 8));
        Assert.Equal(EstadoFecho.Enviado, enviado!.Estado);
        Assert.Equal(new DateTime(2026, 10, 8), enviado.DataEnvio!.Value.Date);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ReabrirAsync(fecho.Id, null));

        var reaberto = await service.ReabrirAsync(fecho.Id, "Correção de contagem");
        Assert.Equal(EstadoFecho.EmPreparacao, reaberto!.Estado);
        Assert.Contains("Correção de contagem", reaberto.Observacoes);
        Assert.Null(reaberto.DataEnvio);
    }

    [Fact]
    public async Task Enviado_NaoMudaComMovimentoPosterior()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 50, Agosto);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(fecho.Itens);

        await service.AtualizarItemAsync(fecho.Id, item.Id, new FechoMensalItemUpdateRequest
        {
            StockAtual = item.StockAtual,
            Concluido = true
        });
        await service.MarcarProntoAsync(fecho.Id);
        await service.EnviarAsync(fecho.Id, new DateTime(2026, 10, 8));

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 20, new DateTime(2026, 9, 20), "Ana");

        var depois = await service.GetAsync(fecho.Id);

        Assert.Equal(50, Assert.Single(depois!.Itens).StockAtual);
        Assert.Equal(0, depois.Totais.SaidasRegistadas);
    }

    [Fact]
    public async Task Recalcular_AtualizaRecebidoEPreservaStockEditado()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agosto);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(fecho.Itens);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 20, new DateTime(2026, 9, 5));

        var recalculado = await service.RecalcularAsync(fecho.Id);
        var linha = Assert.Single(recalculado!.Itens);
        Assert.Equal(20, linha.Recebido);
        Assert.Equal(120, linha.StockAtual);
        Assert.False(linha.StockAtualEditado);

        await service.AtualizarItemAsync(fecho.Id, linha.Id, new FechoMensalItemUpdateRequest
        {
            StockAtual = 110,
            Concluido = false,
            Observacoes = "Contagem física"
        });

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 5, new DateTime(2026, 9, 10));

        var recalculado2 = await service.RecalcularAsync(fecho.Id);
        var linha2 = Assert.Single(recalculado2!.Itens);
        Assert.Equal(25, linha2.Recebido);
        Assert.Equal(110, linha2.StockAtual);
        Assert.True(linha2.StockAtualEditado);
        Assert.Equal(15, linha2.Divergencia);
    }

    [Fact]
    public async Task Create_UsaStockAtualDoFechoAnteriorEnviado()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agosto);
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 30, new DateTime(2026, 8, 20), "Ana");

        var service = new FechoMensalService(db.Db);

        var agostoFecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 8, IdiomaId = idioma.Id });
        await service.AtualizarItemAsync(agostoFecho.Id, Assert.Single(agostoFecho.Itens).Id, new FechoMensalItemUpdateRequest
        {
            StockAtual = 70,
            Concluido = true
        });
        await service.MarcarProntoAsync(agostoFecho.Id);
        await service.EnviarAsync(agostoFecho.Id, new DateTime(2026, 9, 8));

        var setembro = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(setembro.Itens);

        Assert.Equal(70, item.StockAnterior);
        Assert.Equal(70, item.StockAtual);
    }

    [Fact]
    public async Task Create_MediaESugestao_UsamFechosEnviados()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agosto);
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 30, new DateTime(2026, 8, 20), "Ana");

        var service = new FechoMensalService(db.Db);

        var agosto = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 8, IdiomaId = idioma.Id });
        await service.AtualizarItemAsync(agosto.Id, Assert.Single(agosto.Itens).Id, new FechoMensalItemUpdateRequest
        {
            StockAtual = 70,
            Concluido = true
        });
        await service.MarcarProntoAsync(agosto.Id);
        await service.EnviarAsync(agosto.Id, new DateTime(2026, 9, 8));

        var setembro = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        var item = Assert.Single(setembro.Itens);

        Assert.Equal(30, item.MediaMensal);
        Assert.Equal(20, item.Sugestao);
    }

    [Fact]
    public async Task Create_ItemInativoSemStock_NaoEntra_ComStock_Entra()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();
        var (pubComStock, cong) = db.SeedBase();

        var inativaComStock = await db.AdicionarPublicacaoAsync(idioma.Id, "Inativa com stock", ativo: false);
        await db.AdicionarMovimentoAsync(inativaComStock, cong, TipoMovimento.Entrada, 5, Agosto);
        await db.AdicionarPublicacaoAsync(idioma.Id, "Inativa sem stock", ativo: false);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        Assert.DoesNotContain(fecho.Itens, i => i.PublicacaoNome == "Inativa sem stock");
        Assert.Contains(fecho.Itens, i => i.PublicacaoNome == "Inativa com stock");
        Assert.Contains(fecho.Itens, i => i.PublicacaoId == pubComStock);
    }

    [Fact]
    public async Task Create_CalculaSaldoBalcaoEDeposito()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (pub, cong) = db.SeedBase();

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Transferencia, 30,
            new DateTime(2026, 8, 2), origem: OrigemMovimento.Deposito);
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10,
            new DateTime(2026, 8, 3), "Ana", origem: OrigemMovimento.Balcao);

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest
        {
            Ano = 2026,
            Mes = 8,
            IdiomaId = idioma.Id
        });

        var item = Assert.Single(fecho.Itens);
        Assert.Equal(90, item.StockAtual);
        Assert.Equal(20, item.SaldoBalcao);
        Assert.Equal(70, item.SaldoDeposito);
        Assert.Equal(20, fecho.Totais.SaldoBalcao);
        Assert.Equal(70, fecho.Totais.SaldoDeposito);
    }

    [Fact]
    public async Task Cancelar_Rascunho_EliminaECriaNovamente()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        db.SeedBase();

        var service = new FechoMensalService(db.Db);
        var fecho = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        Assert.True(await service.CancelarAsync(fecho.Id, "Criado por engano"));
        Assert.Null(await service.GetAsync(fecho.Id));

        var novo = await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });
        Assert.NotEqual(fecho.Id, novo.Id);
    }

    [Fact]
    public async Task GetResumo_DevolveIdiomasCoordenadosMesmoSemFecho()
    {
        using var db = new TestDb();
        var pt = db.SeedIdioma("pt-PT", "Português (Portugal)");
        db.SeedIdioma("pt-AO", "Português (Angola)");
        db.SeedIdioma("pt-BR", "Português (Brasil)");
        db.SeedBase();

        var service = new FechoMensalService(db.Db);
        await service.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = pt.Id });

        var resumo = await service.GetResumoAsync(2026, 9);

        Assert.Equal(3, resumo.Count);
        Assert.Single(resumo, r => r.Id.HasValue);
        Assert.Equal(2, resumo.Count(r => !r.Id.HasValue));
    }

    [Fact]
    public async Task Create_MesInvalido_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var service = new FechoMensalService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(
            new CriarFechoRequest { Ano = 2026, Mes = 13, IdiomaId = idioma.Id }));
    }
}
