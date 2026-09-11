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

    public (Guid PublicacaoId, Guid CongregacaoId) SeedBase(bool ehPeriodico = false)
    {
        var n = ++_seedContador;
        var pub = new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = $"TQ{n}",
            Nome = "Traquejos de Proclamacao",
            Idioma = "Portugues",
            EhPeriodico = ehPeriodico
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

    public async Task AdicionarAssinaturaAsync(Guid publicacaoId, int quantidade)
    {
        Db.Assinaturas.Add(new Assinatura
        {
            Id = Guid.NewGuid(),
            PublicacaoId = publicacaoId,
            Quantidade = quantidade
        });
        await Db.SaveChangesAsync();
    }

    public async Task AdicionarMovimentoAsync(Guid publicacaoId, Guid congregacaoId,
        TipoMovimento tipo, int quantidade, DateTime data, string? publicador = null)
    {
        Db.Movimentos.Add(new Movimento
        {
            Id = Guid.NewGuid(),
            Data = data,
            Tipo = tipo,
            PublicacaoId = publicacaoId,
            CongregacaoId = congregacaoId,
            Publicador = publicador,
            Quantidade = quantidade
        });
        await Db.SaveChangesAsync();
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}