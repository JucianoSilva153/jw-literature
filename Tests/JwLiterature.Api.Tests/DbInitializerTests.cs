using JwLiterature.Api.Data;
using Microsoft.Extensions.Configuration;

namespace JwLiterature.Api.Tests;

public class DbInitializerTests
{
    [Fact]
    public void Seed_sem_senha_configurada_falha()
    {
        using var t = new TestDb();
        var config = new ConfigurationBuilder().Build();

        Assert.Throws<InvalidOperationException>(() => DbInitializer.Seed(config, t.Db));
        Assert.Empty(t.Db.Users);
    }

    [Fact]
    public void Seed_cria_admin_com_a_senha_configurada()
    {
        using var t = new TestDb();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Auth:Password"] = "senha-de-teste" })
            .Build();

        DbInitializer.Seed(config, t.Db);

        var user = Assert.Single(t.Db.Users);
        Assert.True(Services.PasswordHasher.Verify("senha-de-teste", user.PasswordHash));
    }
}
