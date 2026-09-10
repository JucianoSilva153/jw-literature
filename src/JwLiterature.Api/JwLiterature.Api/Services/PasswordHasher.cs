using System.Security.Cryptography;

namespace JwLiterature.Api.Services;

public static class PasswordHasher
{
    public const int HashIterations = 100000;

    public static string Hash(string password, string? storedHash = null)
    {
        var parts = storedHash is null ? null : storedHash.Split('.');

        byte[] salt;
        if (parts is { Length: 3 } && !string.IsNullOrWhiteSpace(parts[1]))
            salt = Convert.FromBase64String(parts[1]);
        else
        {
            salt = new byte[16];
            RandomNumberGenerator.Fill(salt);
        }

        var hash = Rfc2898DeriveBytes.Pbkdf2(
            password, salt, HashIterations, HashAlgorithmName.SHA256, 32);

        return $"{HashIterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    public static bool Verify(string password, string storedHash)
    {
        var parts = storedHash.Split('.');
        if (parts.Length != 3 || !int.TryParse(parts[0], out var iterations))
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