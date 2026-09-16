using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Movimento
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public TipoMovimento Tipo { get; set; }
    public Guid PublicacaoId { get; set; }
    public Guid CongregacaoId { get; set; }
    public string? Publicador { get; set; }
    public int Quantidade { get; set; }
    public string? Observacoes { get; set; }
    public OrigemMovimento? Origem { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
    public Congregacao Congregacao { get; set; } = null!;
}
