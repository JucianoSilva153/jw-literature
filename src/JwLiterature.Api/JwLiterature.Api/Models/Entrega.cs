using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Entrega
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public SentidoEntrega Sentido { get; set; }
    public string? EntreguePor { get; set; }
    public string? Observacoes { get; set; }
    public string? CriadoPor { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }

    public Congregacao Congregacao { get; set; } = null!;
    public ICollection<EntregaItem> Itens { get; set; } = new List<EntregaItem>();
}
