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
    public int QuantidadeBalcao { get; set; }
    public int QuantidadeDeposito { get; set; }
    public int QuantidadeCalculadaNoMomento { get; set; }
    public int SaldoBalcaoCalculado { get; set; }
    public int SaldoDepositoCalculado { get; set; }
    public int Diferenca { get; set; }
    public int DiferencaBalcao { get; set; }
    public int DiferencaDeposito { get; set; }
    public string? Observacoes { get; set; }
}
