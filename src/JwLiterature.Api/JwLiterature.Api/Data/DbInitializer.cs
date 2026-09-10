namespace JwLiterature.Api.Data;

public static class DbInitializer
{
    public static void Seed(IConfiguration config, JwLiteratureDbContext db)
    {
        if (db.Users.Any())
            return;

        var passwordHash = config["Auth:PasswordHash"];
        if (string.IsNullOrWhiteSpace(passwordHash))
            passwordHash = Services.PasswordHasher.Hash(config["Auth:Password"] ?? "admin");

        db.Users.Add(new Models.User
        {
            Id = Guid.NewGuid(),
            Username = config["Auth:Username"] ?? "admin",
            PasswordHash = passwordHash,
            CreatedAt = DateTime.UtcNow
        });

        db.SaveChanges();
    }
}