using Microsoft.Extensions.Options;

namespace JwLiterature.Api.Services;

public class BackupHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly BackupOptions _options;
    private readonly ILogger<BackupHostedService> _logger;

    public BackupHostedService(IServiceScopeFactory scopeFactory, IOptions<BackupOptions> options,
        ILogger<BackupHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.AutoBackupEnabled)
        {
            _logger.LogInformation("Backups automáticos desativados.");
            return;
        }

        var interval = TimeSpan.FromHours(Math.Max(0.1, _options.AutoBackupIntervalHours));

        while (!stoppingToken.IsCancellationRequested)
        {
            await Task.Delay(interval, stoppingToken);
            await RunBackupAsync(stoppingToken);
        }
    }

    private async Task RunBackupAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var service = scope.ServiceProvider.GetRequiredService<BackupService>();
            await service.CreateBackupAsync("auto");
            await service.ApplyRetentionAsync();
            _logger.LogInformation("Backup automático criado com sucesso.");
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Shutdown.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Falha ao executar backup automático.");
        }
    }
}