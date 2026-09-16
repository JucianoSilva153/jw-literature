namespace JwLiterature.Api.Dtos;

public class RelatorioMensalItem
{
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public int StockInicial { get; set; }
    public int Entradas { get; set; }
    public int Ajustes { get; set; }
    public int SaidasPublicador { get; set; }
    public int SaidasUsoGeral { get; set; }
    public int Cedencia { get; set; }
    public int SaidasTotal { get; set; }
    public int SaldoBalcao { get; set; }
    public int SaldoDeposito { get; set; }
    public int StockFinal { get; set; }
}