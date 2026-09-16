namespace JwLiterature.Api.Dtos;

public class BackupItemDto
{
    public string Id { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string Sha256 { get; set; } = string.Empty;
    public bool HasPhysicalSnapshot { get; set; }
}

public class RestorePreviewDto
{
    public string SchemaVersion { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public Dictionary<string, int> BackupCounts { get; set; } = new();
    public Dictionary<string, int> CurrentCounts { get; set; } = new();
}

public class RestoreResultDto
{
    public Dictionary<string, int> RestoredCounts { get; set; } = new();
    public bool ReSeededAdmin { get; set; }
    public string Message { get; set; } = string.Empty;
}