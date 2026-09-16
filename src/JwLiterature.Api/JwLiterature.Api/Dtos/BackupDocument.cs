namespace JwLiterature.Api.Dtos;

public class BackupDocument
{
    public string SchemaVersion { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public List<Models.Categoria> Categorias { get; set; } = new();
    public List<Models.Publicacao> Publicacoes { get; set; } = new();
    public List<Models.Congregacao> Congregacoes { get; set; } = new();
    public List<Models.Assinatura> Assinaturas { get; set; } = new();
    public List<Models.Movimento> Movimentos { get; set; } = new();
    public List<Models.PedidoEspecial> PedidosEspeciais { get; set; } = new();
    public List<Models.ContagemFisica> ContagensFisicas { get; set; } = new();
    public List<Models.User> Users { get; set; } = new();
}