using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class EntregaServiceTests
{
    private static CriarEntregaRequest Request(Guid congregacaoId, SentidoEntrega sentido, params (Guid PublicacaoId, int Quantidade)[] itens)
        => new()
        {
            Data = new DateTime(2026, 9, 10),
            CongregacaoId = congregacaoId,
            Sentido = sentido,
            EntreguePor = "Irmão Silva",
            Itens = itens.Select(i => new EntregaItemRequest
            {
                PublicacaoId = i.PublicacaoId,
                Quantidade = i.Quantidade
            }).ToList()
        };

    [Fact]
    public async Task Create_Cedencia_GeraMovimentoSaida()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        var entrega = await service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 5)));

        var movimento = Assert.Single(db.Db.Movimentos);
        Assert.Equal(TipoMovimento.Cedencia, movimento.Tipo);
        Assert.Equal(OrigemMovimento.Entrega, movimento.Origem);
        Assert.Equal(entrega.Id, movimento.EntregaId);
        Assert.Equal(5, movimento.Quantidade);
        Assert.Equal("Irmão Silva", movimento.Publicador);
    }

    [Fact]
    public async Task Create_Devolucao_GeraMovimentoEntrada()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Cedencia, 10, new DateTime(2026, 8, 1));
        var service = new EntregaService(db.Db);

        await service.CreateAsync(Request(cong, SentidoEntrega.Devolucao, (pub, 3)));

        var movimento = db.Db.Movimentos.OrderByDescending(m => m.Data).First();
        Assert.Equal(TipoMovimento.Devolucao, movimento.Tipo);
        Assert.Equal(3, movimento.Quantidade);
    }

    [Fact]
    public async Task Create_ItemEspecial_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (_, cong) = db.SeedBase();
        var especial = await db.AdicionarPublicacaoAsync(idioma.Id, "Especial", ehPedidoEspecial: true);
        var service = new EntregaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (especial, 1))));
    }

    [Fact]
    public async Task Create_ItemGrupoTestemunho_Throws()
    {
        using var db = new TestDb();
        var idioma = db.SeedIdioma();
        var (_, cong) = db.SeedBase();
        var grupo = await db.AdicionarPublicacaoAsync(idioma.Id, "Grupo", local: LocalArmazenamento.GrupoTestemunho);
        var service = new EntregaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (grupo, 1))));
    }

    [Fact]
    public async Task Create_PublicacaoDuplicada_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 1), (pub, 2))));
    }

    [Fact]
    public async Task Create_CongregacaoInativa_Throws()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var entity = await db.Db.Congregacoes.FindAsync(cong);
        entity!.Ativa = false;
        await db.Db.SaveChangesAsync();

        var service = new EntregaService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 1))));
    }

    [Fact]
    public async Task Cancelar_CancelaMovimentos()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        var entrega = await service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 5)));
        var cancelada = await service.CancelarAsync(entrega.Id, "Entrega errada");

        Assert.True(cancelada!.Cancelada);
        var movimento = Assert.Single(db.Db.Movimentos);
        Assert.NotNull(movimento.CanceladoEm);
        Assert.Contains("Entrega errada", movimento.CanceladoMotivo);
    }

    [Fact]
    public async Task Resumo_CalculaCedidoDevolvidoEmPosse()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        await service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 10)));
        await service.CreateAsync(Request(cong, SentidoEntrega.Devolucao, (pub, 3)));

        var resumo = await service.GetResumoAsync(cong, null, null);

        var item = Assert.Single(resumo!.Itens);
        Assert.Equal(10, item.Cedido);
        Assert.Equal(3, item.Devolvido);
        Assert.Equal(7, item.EmPosse);
    }

    [Fact]
    public async Task Resumo_SemMovimentos_ListaVazia()
    {
        using var db = new TestDb();
        var (_, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        var resumo = await service.GetResumoAsync(cong, null, null);

        Assert.NotNull(resumo);
        Assert.Empty(resumo!.Itens);
    }

    [Fact]
    public async Task Resumo_DevolucaoMaiorQueCedido_Negativo()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        await service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 2)));
        await service.CreateAsync(Request(cong, SentidoEntrega.Devolucao, (pub, 5)));

        var resumo = await service.GetResumoAsync(cong, null, null);

        var item = Assert.Single(resumo!.Itens);
        Assert.Equal(-3, item.EmPosse);
    }

    [Fact]
    public async Task GetAll_FiltraPorSentido()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new EntregaService(db.Db);

        await service.CreateAsync(Request(cong, SentidoEntrega.Cedencia, (pub, 1)));
        await service.CreateAsync(Request(cong, SentidoEntrega.Devolucao, (pub, 1)));

        var cedências = await service.GetAllAsync(cong, SentidoEntrega.Cedencia, null, null);
        var devolucoes = await service.GetAllAsync(cong, SentidoEntrega.Devolucao, null, null);

        Assert.Single(cedências);
        Assert.Single(devolucoes);
    }
}
