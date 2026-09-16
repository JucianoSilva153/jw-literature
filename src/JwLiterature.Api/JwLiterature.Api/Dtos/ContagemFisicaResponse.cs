namespace JwLiterature.Api.Dtos;

public class ContagemFisicaResponse
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public string CongregacaoNome { get; set; } = string.Empty;
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public int QuantidadeContada { get; set; }
    public int QuantidadeCalculadaNoMomento { get; set; }
    public int Diferenca { get; set; }
    public string? Observacoes { get; set; }
}