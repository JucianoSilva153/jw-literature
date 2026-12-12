namespace JwLiterature.Api.Models;

public class ContagemFisica
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public Guid PublicacaoId { get; set; }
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

    public Publicacao Publicacao { get; set; } = null!;
    public Congregacao Congregacao { get; set; } = null!;
}
