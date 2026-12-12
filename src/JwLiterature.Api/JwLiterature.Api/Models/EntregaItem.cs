namespace JwLiterature.Api.Models;

public class EntregaItem
{
    public Guid Id { get; set; }
    public Guid EntregaId { get; set; }
    public Guid PublicacaoId { get; set; }
    public int Quantidade { get; set; }

    public Entrega Entrega { get; set; } = null!;
    public Publicacao Publicacao { get; set; } = null!;
}
