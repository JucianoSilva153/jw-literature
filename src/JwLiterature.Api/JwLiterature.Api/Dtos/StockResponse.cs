namespace JwLiterature.Api.Dtos;

public class StockResponse
{
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public int StockAtual { get; set; }
    public int SaldoBalcao { get; set; }
    public int SaldoDeposito { get; set; }
    public double MediaMensalSaidas { get; set; }
    public double? CoberturaEmMeses { get; set; }
    public string? Alerta { get; set; }
    public bool Periodico { get; set; }
    public int? QuantidadeSugerida { get; set; }
}