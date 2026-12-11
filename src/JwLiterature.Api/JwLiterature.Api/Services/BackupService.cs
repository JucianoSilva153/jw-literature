using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace JwLiterature.Api.Services;

public class BackupService
{
    public const string SchemaVersion = "2.0";

    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    private readonly JwLiteratureDbContext _db;
    private readonly BackupOptions _options;
    private readonly IConfiguration _config;
    private readonly ILogger<BackupService> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles,
        WriteIndented = true
    };

    public BackupService(JwLiteratureDbContext db, IOptions<BackupOptions> options, IConfiguration config, ILogger<BackupService> logger)
    {
        _db = db;
        _options = options.Value;
        _config = config;
        _logger = logger;
    }

    private string BackupDirectory
    {
        get
        {
            var dir = Path.GetFullPath(_options.Directory);
            Directory.CreateDirectory(dir);
            return dir;
        }
    }

    // ── Operações de dados ─────────────────────────────────────────────

    private async Task<BackupDocument> BuildDocumentAsync()
    {
        return new BackupDocument
        {
            SchemaVersion = SchemaVersion,
            CreatedAt = DateTime.UtcNow,
            Categorias = await _db.Categorias.AsNoTracking().OrderBy(c => c.Nome).ToListAsync(),
            Idiomas = await _db.Idiomas.AsNoTracking().OrderBy(i => i.Ordem).ToListAsync(),
            Publicacoes = await _db.Publicacoes.AsNoTracking().OrderBy(p => p.Nome).ToListAsync(),
            Congregacoes = await _db.Congregacoes.AsNoTracking().OrderBy(c => c.Nome).ToListAsync(),
            PedidosRecorrentes = await _db.PedidosRecorrentes.AsNoTracking().OrderBy(p => p.PublicacaoId).ToListAsync(),
            Pedidos = await _db.Pedidos.AsNoTracking().OrderBy(p => p.Data).ToListAsync(),
            Movimentos = await _db.Movimentos.AsNoTracking().OrderBy(m => m.Data).ToListAsync(),
            ContagensFisicas = await _db.ContagensFisicas.AsNoTracking().OrderBy(c => c.Data).ToListAsync(),
            Remessas = await _db.Remessas.AsNoTracking()
                .Include(r => r.Itens)
                .OrderBy(r => r.DataCriacao)
                .ToListAsync(),
            Entregas = await _db.Entregas.AsNoTracking()
                .Include(e => e.Itens)
                .OrderBy(e => e.Data)
                .ToListAsync(),
            FechosMensais = await _db.FechosMensais.AsNoTracking()
                .Include(f => f.Itens)
                .OrderBy(f => f.Ano)
                .ThenBy(f => f.Mes)
                .ToListAsync(),
            Users = await _db.Users.AsNoTracking().OrderBy(u => u.Username).ToListAsync()
        };
    }

    // ── Criar backup ───────────────────────────────────────────────────

    public async Task<BackupItemDto> CreateBackupAsync(string kind = "manual")
    {
        var document = await BuildDocumentAsync();
        var json = JsonSerializer.Serialize(document, JsonOptions);

        var baseName = $"backup_{document.CreatedAt:yyyyMMdd-HHmmssfff}_{kind}";
        var jsonPath = Path.Combine(BackupDirectory, $"{baseName}.json");

        await File.WriteAllTextAsync(jsonPath, json, Utf8NoBom);

        bool hasPhysical = false;
        if (_options.IncludePhysicalSnapshot)
        {
            try
            {
                var dbPath = Path.Combine(BackupDirectory, $"{baseName}.db");
                if (File.Exists(dbPath))
                    File.Delete(dbPath);

                // VACUUM INTO produz uma cópia consistente da base sem parar o serviço.
                var safePath = dbPath.Replace("'", "''");
#pragma warning disable EF1002 // o caminho é sanitizado (aspas escapadas); SQLite não permite parametrizar VACUUM INTO
                await _db.Database.ExecuteSqlRawAsync($"VACUUM INTO '{safePath}'");
#pragma warning restore EF1002
                hasPhysical = true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Falha ao gerar snapshot físico do backup {Base}", baseName);
            }
        }

        await ApplyRetentionAsync();

        return Describe(baseName, hasPhysical);
    }

    // ── Listar / descrever ─────────────────────────────────────────────

    private BackupItemDto Describe(string baseName, bool hasPhysicalSnapshot)
    {
        var jsonPath = Path.Combine(BackupDirectory, $"{baseName}.json");
        var info = new FileInfo(jsonPath);

        var parts = baseName.Split('_');
        var timestampPart = string.Join('_', parts.Skip(1).Take(1));
        var kind = parts.Length >= 3 ? parts[2] : "manual";

        DateTime.TryParseExact(timestampPart, "yyyyMMdd-HHmmssfff", null,
            System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal,
            out var createdAt);

        string sha256 = "";
        try
        {
            using var stream = File.OpenRead(jsonPath);
            using var hash = SHA256.Create();
            sha256 = Convert.ToHexString(hash.ComputeHash(stream)).ToLowerInvariant();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Falha ao calcular hash de {Base}", baseName);
        }

        return new BackupItemDto
        {
            Id = baseName,
            CreatedAt = createdAt,
            Kind = kind,
            FileName = info.Name,
            SizeBytes = info.Exists ? info.Length : 0,
            Sha256 = sha256,
            HasPhysicalSnapshot = hasPhysicalSnapshot || File.Exists(Path.Combine(BackupDirectory, $"{baseName}.db"))
        };
    }

    public async Task<List<BackupItemDto>> ListBackupsAsync()
    {
        var dir = BackupDirectory;
        if (!Directory.Exists(dir))
            return new List<BackupItemDto>();

        var items = new List<BackupItemDto>();
        foreach (var jsonFile in Directory.GetFiles(dir, "backup_*.json"))
        {
            var baseName = Path.GetFileNameWithoutExtension(jsonFile);
            items.Add(Describe(baseName, false));
        }

        return items.OrderByDescending(i => i.CreatedAt).ToList();
    }

    public string? ResolveJsonPath(string id) => ResolvePath(id, ".json");
    public string? ResolvePhysicalPath(string id) => ResolvePath(id, ".db");

    public string? ResolvePath(string id, string extension)
    {
        // id pode ser o nome base ou o ficheiro de origem (sem .json).
        var cleanId = id.EndsWith(".json", StringComparison.OrdinalIgnoreCase)
            ? Path.GetFileNameWithoutExtension(id)
            : Path.GetFileName(id);

        var path = Path.Combine(BackupDirectory, $"{cleanId}{extension}");
        return File.Exists(path) ? path : null;
    }

    public async Task<bool> DeleteAsync(string id)
    {
        var jsonPath = ResolveJsonPath(id);
        if (jsonPath is null)
            return false;

        File.Delete(jsonPath);

        var physical = ResolvePhysicalPath(id);
        if (physical is not null)
            File.Delete(physical);

        return true;
    }

    public byte[]? ReadFile(string id, bool physical = false)
    {
        var path = physical ? ResolvePhysicalPath(id) : ResolveJsonPath(id);
        if (path is null)
            return null;
        return File.ReadAllBytes(path);
    }

    // ── Retenção ───────────────────────────────────────────────────────

    public async Task ApplyRetentionAsync()
    {
        var all = await ListBackupsAsync();
        if (all.Count <= _options.KeepCount)
            return;

        foreach (var stale in all.Skip(_options.KeepCount))
            await DeleteAsync(stale.Id);
    }

    // ── Export ─────────────────────────────────────────────────────────

    public async Task<byte[]> ExportJsonAsync()
    {
        var document = await BuildDocumentAsync();
        var json = JsonSerializer.Serialize(document, JsonOptions);
        return Encoding.UTF8.GetBytes(json);
    }

    // ── Restauro ───────────────────────────────────────────────────────

    public BackupDocument Parse(byte[] json)
    {
        try
        {
            var jsonBytes = json.AsSpan().StartsWith(Encoding.UTF8.Preamble) ? json[Encoding.UTF8.Preamble.Length..] : json;
            return JsonSerializer.Deserialize<BackupDocument>(jsonBytes) ?? throw new InvalidOperationException("Ficheiro de backup inválido.");
        }
        catch (JsonException ex)
        {
            throw new InvalidOperationException($"Ficheiro de backup inválido (JSON corrompido): {ex.Message}");
        }
    }

    public void Validate(BackupDocument document)
    {
        if (string.IsNullOrEmpty(document.SchemaVersion))
            throw new InvalidOperationException("Backup sem versão de esquema.");

        if (document.SchemaVersion != SchemaVersion)
            throw new InvalidOperationException(
                $"Versão do backup ({document.SchemaVersion}) não é suportada. Versão atual: {SchemaVersion}.");

        // FKs devem existir dentro do próprio backup.
        var publicacaoIds = document.Publicacoes.Select(p => p.Id).ToHashSet();
        var congregacaoIds = document.Congregacoes.Select(c => c.Id).ToHashSet();
        var categoriaIds = document.Categorias.Select(c => c.Id).ToHashSet();
        var idiomaIds = document.Idiomas.Select(i => i.Id).ToHashSet();

        if (document.Movimentos.Any(m => !publicacaoIds.Contains(m.PublicacaoId)))
            throw new InvalidOperationException("Backup contém movimentos de publicações inexistentes.");
        if (document.Movimentos.Any(m => !congregacaoIds.Contains(m.CongregacaoId)))
            throw new InvalidOperationException("Backup contém movimentos de congregações inexistentes.");
        if (document.PedidosRecorrentes.Any(p => !publicacaoIds.Contains(p.PublicacaoId)))
            throw new InvalidOperationException("Backup contém pedidos recorrentes de publicações inexistentes.");
        if (document.PedidosRecorrentes.Any(p => !idiomaIds.Contains(p.IdiomaId)))
            throw new InvalidOperationException("Backup contém pedidos recorrentes de idiomas inexistentes.");
        if (document.Pedidos.Any(p => p.PublicacaoId.HasValue && !publicacaoIds.Contains(p.PublicacaoId.Value)))
            throw new InvalidOperationException("Backup contém pedidos de publicações inexistentes.");
        if (document.Pedidos.Any(p => p.IdiomaId.HasValue && !idiomaIds.Contains(p.IdiomaId.Value)))
            throw new InvalidOperationException("Backup contém pedidos de idiomas inexistentes.");

        var recorrenteIds = document.PedidosRecorrentes.Select(p => p.Id).ToHashSet();
        if (document.Pedidos.Any(p => p.RecorrenteId.HasValue && !recorrenteIds.Contains(p.RecorrenteId.Value)))
            throw new InvalidOperationException("Backup contém pedidos de recorrências inexistentes.");
        if (document.ContagensFisicas.Any(c => !publicacaoIds.Contains(c.PublicacaoId)))
            throw new InvalidOperationException("Backup contém contagens de publicações inexistentes.");
        if (document.Publicacoes.Any(p => p.CategoriaId.HasValue && !categoriaIds.Contains(p.CategoriaId.Value)))
            throw new InvalidOperationException("Backup contém publicações de categorias inexistentes.");
        if (document.Publicacoes.Any(p => p.IdiomaId.HasValue && !idiomaIds.Contains(p.IdiomaId.Value)))
            throw new InvalidOperationException("Backup contém publicações de idiomas inexistentes.");
        if (document.FechosMensais.Any(f => !idiomaIds.Contains(f.IdiomaId)))
            throw new InvalidOperationException("Backup contém fechos de idiomas inexistentes.");
        if (document.FechosMensais.SelectMany(f => f.Itens).Any(i => !publicacaoIds.Contains(i.PublicacaoId)))
            throw new InvalidOperationException("Backup contém fechos com publicações inexistentes.");
        if (document.Remessas.Any(r => !congregacaoIds.Contains(r.CongregacaoId)))
            throw new InvalidOperationException("Backup contém remessas de congregações inexistentes.");
        if (document.Remessas.Any(r => r.IdiomaId.HasValue && !idiomaIds.Contains(r.IdiomaId.Value)))
            throw new InvalidOperationException("Backup contém remessas de idiomas inexistentes.");
        if (document.Remessas.SelectMany(r => r.Itens).Any(i => !publicacaoIds.Contains(i.PublicacaoId)))
            throw new InvalidOperationException("Backup contém remessas com publicações inexistentes.");

        var remessaIds = document.Remessas.Select(r => r.Id).ToHashSet();
        if (document.Movimentos.Any(m => m.RemessaId.HasValue && !remessaIds.Contains(m.RemessaId.Value)))
            throw new InvalidOperationException("Backup contém movimentos de remessas inexistentes.");

        if (document.Entregas.Any(e => !congregacaoIds.Contains(e.CongregacaoId)))
            throw new InvalidOperationException("Backup contém entregas de congregações inexistentes.");
        if (document.Entregas.SelectMany(e => e.Itens).Any(i => !publicacaoIds.Contains(i.PublicacaoId)))
            throw new InvalidOperationException("Backup contém entregas com publicações inexistentes.");

        var entregaIds = document.Entregas.Select(e => e.Id).ToHashSet();
        if (document.Movimentos.Any(m => m.EntregaId.HasValue && !entregaIds.Contains(m.EntregaId.Value)))
            throw new InvalidOperationException("Backup contém movimentos de entregas inexistentes.");
    }

    public static Dictionary<string, int> Counts(BackupDocument document) => new()
    {
        ["Categorias"] = document.Categorias.Count,
        ["Idiomas"] = document.Idiomas.Count,
        ["Publicações"] = document.Publicacoes.Count,
        ["Congregações"] = document.Congregacoes.Count,
        ["Pedidos recorrentes"] = document.PedidosRecorrentes.Count,
        ["Pedidos"] = document.Pedidos.Count,
        ["Movimentos"] = document.Movimentos.Count,
        ["Contagens Físicas"] = document.ContagensFisicas.Count,
        ["Remessas"] = document.Remessas.Count,
        ["Entregas"] = document.Entregas.Count,
        ["Fechos Mensais"] = document.FechosMensais.Count,
        ["Utilizadores"] = document.Users.Count
    };

    public async Task<RestorePreviewDto> PreviewAsync(byte[] json)
    {
        var document = Parse(json);
        Validate(document);

        return new RestorePreviewDto
        {
            SchemaVersion = document.SchemaVersion,
            CreatedAt = document.CreatedAt,
            BackupCounts = Counts(document),
            CurrentCounts = new Dictionary<string, int>
            {
                ["Categorias"] = await _db.Categorias.CountAsync(),
                ["Idiomas"] = await _db.Idiomas.CountAsync(),
                ["Publicações"] = await _db.Publicacoes.CountAsync(),
                ["Congregações"] = await _db.Congregacoes.CountAsync(),
                ["Pedidos recorrentes"] = await _db.PedidosRecorrentes.CountAsync(),
                ["Pedidos"] = await _db.Pedidos.CountAsync(),
                ["Movimentos"] = await _db.Movimentos.CountAsync(),
                ["Contagens Físicas"] = await _db.ContagensFisicas.CountAsync(),
                ["Remessas"] = await _db.Remessas.CountAsync(),
                ["Entregas"] = await _db.Entregas.CountAsync(),
                ["Fechos Mensais"] = await _db.FechosMensais.CountAsync(),
                ["Utilizadores"] = await _db.Users.CountAsync()
            }
        };
    }

    public async Task<RestoreResultDto> RestoreAsync(byte[] json)
    {
        var document = Parse(json);
        Validate(document);

        await using var transaction = await _db.Database.BeginTransactionAsync();

        // Apagar na ordem inversa das dependências (filhos primeiro).
        await _db.ContagensFisicas.ExecuteDeleteAsync();
        await _db.Pedidos.ExecuteDeleteAsync();
        await _db.Movimentos.ExecuteDeleteAsync();
        await _db.FechosMensais.ExecuteDeleteAsync();
        await _db.Remessas.ExecuteDeleteAsync();
        await _db.Entregas.ExecuteDeleteAsync();
        await _db.PedidosRecorrentes.ExecuteDeleteAsync();
        await _db.Congregacoes.ExecuteDeleteAsync();
        await _db.Publicacoes.ExecuteDeleteAsync();
        await _db.Categorias.ExecuteDeleteAsync();
        await _db.Idiomas.ExecuteDeleteAsync();
        await _db.Users.ExecuteDeleteAsync();

        // Inserir respeitando a ordem das FKs.
        if (document.Idiomas.Count == 0)
            DbInitializer.SeedIdiomas(_db);
        else
        {
            _db.Idiomas.AddRange(document.Idiomas);
            await _db.SaveChangesAsync();
        }

        _db.Categorias.AddRange(document.Categorias);
        await _db.SaveChangesAsync();

        _db.Publicacoes.AddRange(document.Publicacoes);
        await _db.SaveChangesAsync();

        _db.Congregacoes.AddRange(document.Congregacoes);
        await _db.SaveChangesAsync();

        _db.PedidosRecorrentes.AddRange(document.PedidosRecorrentes);
        await _db.SaveChangesAsync();

        _db.Pedidos.AddRange(document.Pedidos);
        await _db.SaveChangesAsync();

        _db.Remessas.AddRange(document.Remessas);
        await _db.SaveChangesAsync();

        _db.Entregas.AddRange(document.Entregas);
        await _db.SaveChangesAsync();

        _db.Movimentos.AddRange(document.Movimentos);
        await _db.SaveChangesAsync();

        _db.ContagensFisicas.AddRange(document.ContagensFisicas);
        await _db.SaveChangesAsync();

        _db.FechosMensais.AddRange(document.FechosMensais);
        await _db.SaveChangesAsync();

        var reSeeded = false;
        if (document.Users.Count == 0)
        {
            DbInitializer.SeedRawAdmin(_db, _config);
            reSeeded = true;
        }
        else
        {
            _db.Users.AddRange(document.Users);
        }
        await _db.SaveChangesAsync();

        await transaction.CommitAsync();

        return new RestoreResultDto
        {
            RestoredCounts = Counts(document),
            ReSeededAdmin = reSeeded,
            Message = reSeeded
                ? "Restauro concluído. Utilizadores do backup não continham dados; a conta administrador foi recriada."
                : "Restauro concluído com sucesso."
        };
    }
}