namespace JwLiterature.Api.Services;

public class BackupOptions
{
    public string Directory { get; set; } = "backups";
    public bool AutoBackupEnabled { get; set; } = true;
    public double AutoBackupIntervalHours { get; set; } = 24;
    public int KeepCount { get; set; } = 14;
    public bool IncludePhysicalSnapshot { get; set; } = true;
}