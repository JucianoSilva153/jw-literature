namespace JwLiterature.Api.Dtos;

public class RelatorioMensalResponse
{
    public int Ano { get; set; }
    public int Mes { get; set; }
    public List<RelatorioMensalItem> Itens { get; set; } = new();
    public int TotalStockInicial { get; set; }
    public int TotalEntradas { get; set; }
    public int TotalAjustes { get; set; }
    public int TotalSaidasPublicador { get; set; }
    public int TotalSaidasUsoGeral { get; set; }
    public int TotalCedencia { get; set; }
    public int TotalSaidasTotal { get; set; }
    public int TotalSaldoBalcao { get; set; }
    public int TotalSaldoDeposito { get; set; }
    public int TotalStockFinal { get; set; }
}