namespace JwLiterature.Api.Dtos;

public class BackupDocument
{
    public string SchemaVersion { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public List<Models.Categoria> Categorias { get; set; } = new();
    public List<Models.Idioma> Idiomas { get; set; } = new();
    public List<Models.Publicacao> Publicacoes { get; set; } = new();
    public List<Models.Congregacao> Congregacoes { get; set; } = new();
    public List<Models.PedidoRecorrente> PedidosRecorrentes { get; set; } = new();
    public List<Models.Pedido> Pedidos { get; set; } = new();
    public List<Models.Movimento> Movimentos { get; set; } = new();
    public List<Models.ContagemFisica> ContagensFisicas { get; set; } = new();
    public List<Models.Remessa> Remessas { get; set; } = new();
    public List<Models.Entrega> Entregas { get; set; } = new();
    public List<Models.FechoMensal> FechosMensais { get; set; } = new();
    public List<Models.User> Users { get; set; } = new();
}
