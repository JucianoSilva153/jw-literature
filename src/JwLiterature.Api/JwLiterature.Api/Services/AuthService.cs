using System.Security.Cryptography;

namespace JwLiterature.Api.Services;

public class AuthService
{
    public const int HashIterations = 100000;
    private readonly string _username;
    private readonly string _passwordHash;

    public AuthService(IConfiguration config)
    {
        _username = config["Auth:Username"] ?? "admin";
        _passwordHash = config["Auth:PasswordHash"] ?? string.Empty;
    }

    public bool Validate(string? username, string? password)
    {
        if (string.IsNullOrEmpty(_passwordHash))
            return false;

        if (!string.Equals(username, _username, StringComparison.Ordinal))
            return false;

        if (string.IsNullOrEmpty(password))
            return false;

        return VerifyHash(password, _passwordHash);
    }

    public static string HashPassword(string password, string? storedHash = null)
    {
        var parts = storedHash is null ? null : storedHash.Split('.');
        byte[] salt;

        if (parts is { Length: 3 } && !string.IsNullOrWhiteSpace(parts[1]))
        {
            var existingSalt = Convert.FromBase64String(parts[1]);
            salt = existingSalt;
        }
        else
        {
            salt = new byte[16];
            RandomNumberGenerator.Fill(salt);
        }

        var hash = Rfc2898DeriveBytes.Pbkdf2(
            password, salt, HashIterations, HashAlgorithmName.SHA256, 32);

        return $"{HashIterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    private static bool VerifyHash(string password, string storedHash)
    {
        var parts = storedHash.Split('.');
        if (parts.Length != 3)
            return false;

        if (!int.TryParse(parts[0], out var iterations))
            return false;

        byte[] salt, expected;
        try
        {
            salt = Convert.FromBase64String(parts[1]);
            expected = Convert.FromBase64String(parts[2]);
        }
        catch (FormatException)
        {
            return false;
        }

        var actual = Rfc2898DeriveBytes.Pbkdf2(
            password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);

        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }
}