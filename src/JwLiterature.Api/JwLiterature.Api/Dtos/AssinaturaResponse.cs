namespace JwLiterature.Api.Dtos;

public class AssinaturaResponse
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string Publicador { get; set; } = string.Empty;
    public int Quantidade { get; set; }
    public DateTime DataAdesao { get; set; }
}