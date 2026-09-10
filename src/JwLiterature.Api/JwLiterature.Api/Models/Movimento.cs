using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Movimento
{
    public int Id { get; set; }
    public DateTime Data { get; set; }
    public TipoMovimento Tipo { get; set; }
    public int PublicacaoId { get; set; }
    public int CongregacaoId { get; set; }
    public string? Publicador { get; set; }
    public int Quantidade { get; set; }
    public string? Observacoes { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
    public Congregacao Congregacao { get; set; } = null!;
}
