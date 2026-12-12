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

    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }
    public string? CriadoPor { get; set; }
    public Guid? RemessaId { get; set; }
    public Guid? EntregaId { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
    public Congregacao Congregacao { get; set; } = null!;
    public Remessa? Remessa { get; set; }
    public Entrega? Entrega { get; set; }
}
