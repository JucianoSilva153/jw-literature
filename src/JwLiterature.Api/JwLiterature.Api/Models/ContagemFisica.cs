namespace JwLiterature.Api.Models;

public class ContagemFisica
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public Guid PublicacaoId { get; set; }
    public int QuantidadeContada { get; set; }
    public int QuantidadeCalculadaNoMomento { get; set; }
    public int Diferenca { get; set; }
    public string? Observacoes { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
    public Congregacao Congregacao { get; set; } = null!;
}
