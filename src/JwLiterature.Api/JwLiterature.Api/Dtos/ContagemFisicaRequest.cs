namespace JwLiterature.Api.Dtos;

public class ContagemFisicaRequest
{
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public Guid PublicacaoId { get; set; }
    public int QuantidadeContada { get; set; }
    public int? QuantidadeBalcao { get; set; }
    public int? QuantidadeDeposito { get; set; }
    public string? Observacoes { get; set; }
}
