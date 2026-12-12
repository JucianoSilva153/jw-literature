using JwLiterature.Api.Models;

namespace JwLiterature.Api.Data;

public static class DbInitializer
{
    // IDs fixos para os idiomas coordenados. Também usados na migration Fase0_Higiene.
    public static readonly Guid IdiomaAngolaId = Guid.Parse("11111111-1111-4111-8111-111111111101");
    public static readonly Guid IdiomaBrasilId = Guid.Parse("11111111-1111-4111-8111-111111111102");
    public static readonly Guid IdiomaPortugalId = Guid.Parse("11111111-1111-4111-8111-111111111103");

    public static void Seed(IConfiguration config, JwLiteratureDbContext db)
    {
        SeedIdiomas(db);

        if (db.Users.Any())
            return;

        db.Users.Add(BuildAdmin(config));
        db.SaveChanges();
    }

    public static void SeedRawAdmin(JwLiteratureDbContext db, IConfiguration config)
    {
        SeedIdiomas(db);

        if (db.Users.Any())
            return;

        db.Users.Add(BuildAdmin(config));
    }

    public static void SeedIdiomas(JwLiteratureDbContext db)
    {
        var existentes = db.Idiomas.Select(i => i.Codigo).ToHashSet(StringComparer.OrdinalIgnoreCase);

        var idiomas = new[]
        {
            new Idioma { Id = IdiomaAngolaId, Codigo = "pt-AO", Nome = "Português (Angola)", Coordenado = true, Ordem = 1 },
            new Idioma { Id = IdiomaBrasilId, Codigo = "pt-BR", Nome = "Português (Brasil)", Coordenado = true, Ordem = 2 },
            new Idioma { Id = IdiomaPortugalId, Codigo = "pt-PT", Nome = "Português (Portugal)", Coordenado = true, Ordem = 3 }
        };

        foreach (var idioma in idiomas)
        {
            if (!existentes.Contains(idioma.Codigo))
                db.Idiomas.Add(idioma);
        }

        db.SaveChanges();
    }

    public static void RequireAdminPassword(IConfiguration config)
    {
        if (string.IsNullOrWhiteSpace(config["Auth:PasswordHash"]) && string.IsNullOrWhiteSpace(config["Auth:Password"]))
            throw new InvalidOperationException("Define Auth__Password (ou Auth__PasswordHash) para o administrador inicial.");
    }

    private static Models.User BuildAdmin(IConfiguration config)
    {
        RequireAdminPassword(config);

        var passwordHash = config["Auth:PasswordHash"];
        if (string.IsNullOrWhiteSpace(passwordHash))
            passwordHash = Services.PasswordHasher.Hash(config["Auth:Password"]!);

        return new Models.User
        {
            Id = Guid.NewGuid(),
            Username = config["Auth:Username"] ?? "admin",
            PasswordHash = passwordHash,
            CreatedAt = DateTime.UtcNow
        };
    }
}
