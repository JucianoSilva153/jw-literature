using JwLiterature.Api.Data;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Tests;

public sealed class TestDb : IDisposable
{
    private readonly SqliteConnection _connection;
    public JwLiteratureDbContext Db { get; }

    public TestDb()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<JwLiteratureDbContext>()
            .UseSqlite(_connection)
            .Options;

        Db = new JwLiteratureDbContext(options);
        Db.Database.EnsureCreated();
    }

    private static int _seedContador;

    public Idioma SeedIdioma(string codigo = "pt-PT", string nome = "Português (Portugal)")
    {
        var idioma = Db.Idiomas.FirstOrDefault(i => i.Codigo == codigo);
        if (idioma is not null)
            return idioma;

        idioma = new Idioma
        {
            Id = Guid.NewGuid(),
            Codigo = codigo,
            Nome = nome,
            Coordenado = true,
            Ordem = 1
        };
        Db.Idiomas.Add(idioma);
        Db.SaveChanges();
        return idioma;
    }

    public (Guid PublicacaoId, Guid CongregacaoId) SeedBase(bool ehPeriodico = false)
    {
        var n = ++_seedContador;
        var idioma = SeedIdioma();

        var pub = new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = $"TQ{n}",
            Nome = "Traquejos de Proclamacao",
            Idioma = idioma.Nome,
            IdiomaId = idioma.Id,
            EhPeriodico = ehPeriodico,
            TipoItem = ehPeriodico ? TipoItem.Periodico : TipoItem.Livro
        };
        var cong = new Congregacao
        {
            Id = Guid.NewGuid(),
            Nome = "Congregacao Teste"
        };

        Db.AddRange(pub, cong);
        Db.SaveChanges();

        return (pub.Id, cong.Id);
    }

    public async Task<Guid> AdicionarPublicacaoAsync(Guid idiomaId, string nome, bool ehPeriodico = false,
        LocalArmazenamento local = LocalArmazenamento.EstoqueCongregacao,
        bool ehPedidoEspecial = false, bool ativo = true)
    {
        var idioma = await Db.Idiomas.FindAsync(idiomaId)
            ?? throw new InvalidOperationException("Idioma inexistente no teste.");

        var pub = new Publicacao
        {
            Id = Guid.NewGuid(),
            Nome = nome,
            Idioma = idioma.Nome,
            IdiomaId = idioma.Id,
            EhPeriodico = ehPeriodico,
            TipoItem = ehPeriodico ? TipoItem.Periodico : TipoItem.Livro,
            LocalArmazenamento = local,
            EhPedidoEspecial = ehPedidoEspecial,
            Ativo = ativo
        };

        Db.Publicacoes.Add(pub);
        await Db.SaveChangesAsync();
        return pub.Id;
    }

    public async Task AdicionarPedidoRecorrenteAsync(Guid publicacaoId, int quantidade)
    {
        var pub = await Db.Publicacoes.FindAsync(publicacaoId)
            ?? throw new InvalidOperationException("Publicacao inexistente no teste.");
        var idiomaId = pub.IdiomaId ?? SeedIdioma().Id;

        Db.PedidosRecorrentes.Add(new PedidoRecorrente
        {
            Id = Guid.NewGuid(),
            PublicacaoId = publicacaoId,
            IdiomaId = idiomaId,
            Formato = pub.Formato,
            Quantidade = quantidade,
            Periodicidade = Periodicidade.Mensal,
            Ativo = true
        });
        await Db.SaveChangesAsync();
    }

    public async Task AdicionarMovimentoAsync(Guid publicacaoId, Guid congregacaoId,
        TipoMovimento tipo, int quantidade, DateTime data, string? publicador = null,
        bool cancelado = false, OrigemMovimento? origem = null)
    {
        Db.Movimentos.Add(new Movimento
        {
            Id = Guid.NewGuid(),
            Data = data,
            Tipo = tipo,
            PublicacaoId = publicacaoId,
            CongregacaoId = congregacaoId,
            Publicador = publicador,
            Quantidade = quantidade,
            Origem = origem,
            CanceladoEm = cancelado ? DateTime.UtcNow : null,
            CanceladoMotivo = cancelado ? "Teste" : null
        });
        await Db.SaveChangesAsync();
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}
