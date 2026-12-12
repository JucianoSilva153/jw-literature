using System.Text.Json;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace JwLiterature.Api.Tests;

public class BackupServiceTests : IDisposable
{
    private readonly string _backupDir;
    private readonly TestDb _source;
    private readonly BackupService _service;

    public BackupServiceTests()
    {
        _backupDir = Path.Combine(Path.GetTempPath(), $"jwlit-backup-{Guid.NewGuid():N}");
        _source = new TestDb();
        _service = CreateService(_source.Db, _backupDir);
    }

    public void Dispose()
    {
        _source.Dispose();
        if (Directory.Exists(_backupDir))
            Directory.Delete(_backupDir, recursive: true);
    }

    private static BackupService CreateService(JwLiterature.Api.Data.JwLiteratureDbContext db, string dir)
    {
        var options = Options.Create(new BackupOptions
        {
            Directory = dir,
            IncludePhysicalSnapshot = false
        });
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Auth:Username"] = "admin",
            ["Auth:Password"] = "admin"
        }).Build();
        return new BackupService(db, options, config, NullLogger<BackupService>.Instance);
    }

    [Fact]
    public async Task Cria_Backup_Com_Estrutura_Completa()
    {
        var (pubId, congId) = _source.SeedBase(ehPeriodico: true);
        await _source.AdicionarMovimentoAsync(pubId, congId, TipoMovimento.Entrada, 5, new DateTime(2025, 1, 1));
        await _source.AdicionarPedidoRecorrenteAsync(pubId, 3);
        await new CategoriaService(_source.Db).CreateAsync(new CategoriaRequest { Nome = "Revista" });

        var item = await _service.CreateBackupAsync("manual");

        Assert.NotNull(item);
        var file = Assert.Single(Directory.GetFiles(_backupDir, "*.json"));
        var json = await File.ReadAllTextAsync(file);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);

        Assert.Equal(BackupService.SchemaVersion, doc!.SchemaVersion);
        Assert.Single(doc.Categorias);
        Assert.Single(doc.Publicacoes);
        Assert.Single(doc.Congregacoes);
        Assert.Single(doc.Movimentos);
        Assert.Single(doc.PedidosRecorrentes);
    }

    [Fact]
    public async Task Restaura_Em_Base_Vazia_Repoe_Tudo()
    {
        var (pubId, congId) = _source.SeedBase();
        await _source.AdicionarMovimentoAsync(pubId, congId, TipoMovimento.SaidaPublicador, 2, new DateTime(2025, 2, 1));
        await _source.AdicionarPedidoRecorrenteAsync(pubId, 1);

        var backup = await _service.CreateBackupAsync("manual");
        var bytes = _service.ReadFile(backup.Id, physical: false)!;

        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-restore-{Guid.NewGuid():N}"));

        var preview = await targetService.PreviewAsync(bytes);
        var totalBackup = preview.BackupCounts.Values.Sum();
        Assert.Equal(5, totalBackup);

        var result = await targetService.RestoreAsync(bytes);

        Assert.StartsWith("Restauro concluído", result.Message);
        Assert.True(result.ReSeededAdmin);
        Assert.Single(target.Db.Publicacoes);
        Assert.Single(target.Db.Congregacoes);
        Assert.Single(target.Db.Movimentos);
        Assert.Single(target.Db.PedidosRecorrentes);
    }

    [Fact]
    public async Task Backup_Inclui_E_Restaura_FechosMensais()
    {
        var idioma = _source.SeedIdioma();
        _source.SeedBase();
        var fechos = new FechoMensalService(_source.Db);
        await fechos.CreateAsync(new CriarFechoRequest { Ano = 2026, Mes = 9, IdiomaId = idioma.Id });

        var backup = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(backup.Id)!);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);

        Assert.Single(doc!.FechosMensais);
        Assert.Single(doc.FechosMensais[0].Itens);

        var bytes = _service.ReadFile(backup.Id, physical: false)!;
        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-fecho-{Guid.NewGuid():N}"));

        await targetService.RestoreAsync(bytes);

        Assert.Single(target.Db.FechosMensais);
        Assert.Single(target.Db.FechosMensaisItens);
    }

    [Fact]
    public async Task Backup_Inclui_E_Restaura_Remessas()
    {
        var (pub, cong) = _source.SeedBase();
        var remessas = new RemessaService(_source.Db);
        var remessa = await remessas.CreateAsync(new CriarRemessaRequest
        {
            Numero = "R-2026-001",
            CongregacaoId = cong,
            Itens = new List<RemessaItemRequest>
            {
                new() { PublicacaoId = pub, QuantidadeEnviada = 5 }
            }
        });
        await remessas.ReceberAsync(remessa.Id, new DateTime(2026, 9, 10));

        var backup = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(backup.Id)!);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);

        Assert.Single(doc!.Remessas);
        Assert.Single(doc.Remessas[0].Itens);
        Assert.Single(doc.Movimentos, m => m.RemessaId == remessa.Id);

        var bytes = _service.ReadFile(backup.Id, physical: false)!;
        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-remessa-{Guid.NewGuid():N}"));

        await targetService.RestoreAsync(bytes);

        Assert.Single(target.Db.Remessas);
        Assert.Single(target.Db.RemessasItens);
        Assert.Single(target.Db.Movimentos, m => m.RemessaId == remessa.Id);
    }

    [Fact]
    public async Task Backup_Inclui_E_Restaura_Pedidos()
    {
        var idioma = _source.SeedIdioma();
        var (pub, _) = _source.SeedBase();
        var pedidos = new PedidoService(_source.Db, new FechoMensalService(_source.Db));

        await pedidos.CreateAsync(new PedidoRequest { PublicacaoId = pub, Quantidade = 3 });
        var recorrentes = new PedidoRecorrenteService(_source.Db, pedidos);
        await recorrentes.CreateAsync(new PedidoRecorrenteRequest
        {
            PublicacaoId = pub,
            IdiomaId = idioma.Id,
            Formato = Formato.Regular,
            Quantidade = 5
        });

        var backup = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(backup.Id)!);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);

        Assert.Single(doc!.Pedidos);
        Assert.Single(doc.PedidosRecorrentes);

        var bytes = _service.ReadFile(backup.Id, physical: false)!;
        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-pedidos-{Guid.NewGuid():N}"));

        await targetService.RestoreAsync(bytes);

        Assert.Single(target.Db.Pedidos);
        Assert.Single(target.Db.PedidosRecorrentes);
    }

    [Fact]
    public async Task DryRun_Nao_Escreve_Nada()
    {
        var (pubId, congId) = _source.SeedBase();
        await _source.AdicionarMovimentoAsync(pubId, congId, TipoMovimento.Entrada, 1, DateTime.Today);

        var backup = await _service.CreateBackupAsync("manual");
        var bytes = _service.ReadFile(backup.Id, physical: false)!;

        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-preview-{Guid.NewGuid():N}"));
        await targetService.PreviewAsync(bytes);

        Assert.Empty(target.Db.Publicacoes);
        Assert.Empty(target.Db.Movimentos);
    }

    [Fact]
    public async Task Restauro_Transacional_Falha_Nao_Deixa_Parciais()
    {
        var (pubId, congId) = _source.SeedBase();
        await _source.AdicionarMovimentoAsync(pubId, congId, TipoMovimento.Entrada, 1, DateTime.Today);

        var backup = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(backup.Id)!);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);
        doc!.Movimentos[0].PublicacaoId = Guid.NewGuid();
        var bytes = System.Text.Encoding.UTF8.GetBytes(JsonSerializer.Serialize(doc));

        using var target = new TestDb();
        var targetDb = target.Db;
        targetDb.Publicacoes.Add(new Publicacao
        {
            Id = Guid.NewGuid(),
            Codigo = "EXIST",
            Nome = "Existente",
            Idioma = "PT"
        });
        await targetDb.SaveChangesAsync();

        var targetService = CreateService(targetDb, Path.Combine(Path.GetTempPath(), $"jwlit-transac-{Guid.NewGuid():N}"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => targetService.RestoreAsync(bytes));

        Assert.NotEmpty(targetDb.Publicacoes);
    }

    [Fact]
    public async Task SchemaVersao_Diferente_ECorrompida_Rejeitadas()
    {
        var a = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(a.Id)!);
        var bytesVazios = System.Text.Encoding.UTF8.GetBytes("");

        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-schema-{Guid.NewGuid():N}"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => targetService.PreviewAsync(bytesVazios));
        await Assert.ThrowsAsync<InvalidOperationException>(() => targetService.RestoreAsync(System.Text.Encoding.UTF8.GetBytes(json.Replace(
            BackupService.SchemaVersion, "9.9", StringComparison.Ordinal))));
    }

    [Fact]
    public async Task Restauro_Sem_Users_ReCriaAdmin()
    {
        await _source.Db.Users.AddAsync(new User
        {
            Id = Guid.NewGuid(),
            Username = "operador",
            PasswordHash = "hash",
            CreatedAt = DateTime.UtcNow
        });
        await _source.Db.SaveChangesAsync();

        var backup = await _service.CreateBackupAsync("manual");
        var json = await File.ReadAllTextAsync(_service.ResolveJsonPath(backup.Id)!);
        var doc = JsonSerializer.Deserialize<BackupDocument>(json);
        doc!.Users.Clear();
        var bytes = System.Text.Encoding.UTF8.GetBytes(JsonSerializer.Serialize(doc));

        using var target = new TestDb();
        var targetService = CreateService(target.Db, Path.Combine(Path.GetTempPath(), $"jwlit-reseed-{Guid.NewGuid():N}"));
        var result = await targetService.RestoreAsync(bytes);

        Assert.True(result.ReSeededAdmin);
        var admin = Assert.Single(target.Db.Users);
        Assert.Equal("admin", admin.Username);
    }

    [Fact]
    public async Task Retencao_Aplica_KeepCount()
    {
        var options = Options.Create(new BackupOptions
        {
            Directory = _backupDir,
            IncludePhysicalSnapshot = false,
            KeepCount = 3
        });
        var service = new BackupService(_source.Db, options,
            new ConfigurationBuilder().Build(), NullLogger<BackupService>.Instance);

        for (var i = 0; i < 5; i++)
            await service.CreateBackupAsync("auto");

        var after = await service.ListBackupsAsync();
        await service.ApplyRetentionAsync();

        Assert.Equal(3, after.Count);
    }

    [Fact]
    public async Task Export_Json_Contem_Dados()
    {
        _source.SeedBase();
        var bytes = await _service.ExportJsonAsync();
        var doc = JsonSerializer.Deserialize<BackupDocument>(bytes);

        Assert.Equal(BackupService.SchemaVersion, doc!.SchemaVersion);
        Assert.NotNull(doc.Publicacoes);
    }
}