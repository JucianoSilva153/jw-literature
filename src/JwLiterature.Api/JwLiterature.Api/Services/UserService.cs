using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class UserService
{
    private readonly JwLiteratureDbContext _db;

    public UserService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<UserResponse>> GetAllAsync()
        => await _db.Users
            .OrderBy(u => u.Username)
            .Select(u => new UserResponse { Id = u.Id, Username = u.Username, CreatedAt = u.CreatedAt })
            .ToListAsync();

    public async Task<UserResponse> CreateAsync(CreateUserRequest request)
    {
        var username = RequireUsername(request.Username);
        var password = RequirePassword(request.Password);

        if (await _db.Users.AnyAsync(u => u.Username == username))
            throw new InvalidOperationException($"O utilizador '{username}' ja existe.");

        var user = new User
        {
            Id = Guid.NewGuid(),
            Username = username,
            PasswordHash = PasswordHasher.Hash(password),
            CreatedAt = DateTime.UtcNow
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        return ToResponse(user);
    }

    public async Task<UserResponse?> UpdateAsync(Guid id, Guid currentUserId, UpdateUserRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user is null)
            return null;

        if (!string.IsNullOrWhiteSpace(request.Username))
        {
            var username = request.Username.Trim();
            if (username != user.Username)
            {
                ValidateUsername(username);
                if (await _db.Users.AnyAsync(u => u.Username == username && u.Id != id))
                    throw new InvalidOperationException($"O utilizador '{username}' ja existe.");
                user.Username = username;
            }
        }

        if (!string.IsNullOrEmpty(request.Password))
        {
            var password = RequirePassword(request.Password);
            user.PasswordHash = PasswordHasher.Hash(password);
        }

        await _db.SaveChangesAsync();

        return ToResponse(user);
    }

    public async Task<bool> DeleteAsync(Guid id, Guid currentUserId)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user is null)
            return false;

        if (user.Id == currentUserId)
            throw new InvalidOperationException("Nao pode eliminar o utilizador com a sessao ativa.");

        if (await _db.Users.CountAsync() <= 1)
            throw new InvalidOperationException("Nao e possivel eliminar o unico utilizador.");

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();

        return true;
    }

    private static void ValidateUsername(string? username)
    {
        if (string.IsNullOrWhiteSpace(username) || username.Trim().Length < 3)
            throw new InvalidOperationException("O nome de utilizador deve ter pelo menos 3 caracteres.");
    }

    private static string RequireUsername(string? username)
    {
        ValidateUsername(username);
        return username!.Trim();
    }

    private static string RequirePassword(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 6)
            throw new InvalidOperationException("A palavra-passe deve ter pelo menos 6 caracteres.");
        return password;
    }

    private static UserResponse ToResponse(User user)
        => new() { Id = user.Id, Username = user.Username, CreatedAt = user.CreatedAt };
}