namespace JwLiterature.Api.Models;

public class FechoMensalItem
{
    public Guid Id { get; set; }
    public Guid FechoMensalId { get; set; }
    public Guid PublicacaoId { get; set; }

    public int StockAnterior { get; set; }
    public int Recebido { get; set; }
    public int Ajustes { get; set; }
    public int StockAtual { get; set; }
    public int SaldoBalcao { get; set; }
    public bool StockAtualEditado { get; set; }
    public int SaidasRegistadas { get; set; }
    public int SaidasOficiais { get; set; }
    public int Divergencia { get; set; }
    public bool Concluido { get; set; }
    public string? Observacoes { get; set; }

    public FechoMensal FechoMensal { get; set; } = null!;
    public Publicacao Publicacao { get; set; } = null!;
}
