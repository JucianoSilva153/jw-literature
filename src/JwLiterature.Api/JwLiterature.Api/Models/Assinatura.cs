namespace JwLiterature.Api.Models;

public class Assinatura
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public int Quantidade { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
}