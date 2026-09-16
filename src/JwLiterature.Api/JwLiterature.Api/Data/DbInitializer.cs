namespace JwLiterature.Api.Data;

public static class DbInitializer
{
    public static void Seed(IConfiguration config, JwLiteratureDbContext db)
    {
        if (db.Users.Any())
            return;

        db.Users.Add(BuildAdmin(config));
        db.SaveChanges();
    }

    public static void SeedRawAdmin(JwLiteratureDbContext db, IConfiguration config)
    {
        if (db.Users.Any())
            return;

        db.Users.Add(BuildAdmin(config));
    }

    private static Models.User BuildAdmin(IConfiguration config)
    {
        var passwordHash = config["Auth:PasswordHash"];
        if (string.IsNullOrWhiteSpace(passwordHash))
            passwordHash = Services.PasswordHasher.Hash(config["Auth:Password"] ?? "admin");

        return new Models.User
        {
            Id = Guid.NewGuid(),
            Username = config["Auth:Username"] ?? "admin",
            PasswordHash = passwordHash,
            CreatedAt = DateTime.UtcNow
        };
    }
}