namespace JwLiterature.Api.Dtos;

public class AssinaturaRequest
{
    public Guid PublicacaoId { get; set; }
    public string Publicador { get; set; } = string.Empty;
    public int Quantidade { get; set; }
    public DateTime DataAdesao { get; set; }
}