using JwLiterature.Api.Data;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class AuthService
{
    private readonly JwLiteratureDbContext _db;

    public AuthService(JwLiteratureDbContext db) => _db = db;

    public async Task<User?> FindByCredentialsAsync(string? username, string? password)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
            return null;

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username == username);
        if (user is null)
            return null;

        return PasswordHasher.Verify(password, user.PasswordHash) ? user : null;
    }
}