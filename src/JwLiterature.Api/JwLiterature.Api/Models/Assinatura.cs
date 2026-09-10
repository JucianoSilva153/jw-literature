namespace JwLiterature.Api.Models;

public class Assinatura
{
    public int Id { get; set; }
    public int PublicacaoId { get; set; }
    public string Publicador { get; set; } = string.Empty;
    public int Quantidade { get; set; }
    public DateTime DataAdesao { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
}
