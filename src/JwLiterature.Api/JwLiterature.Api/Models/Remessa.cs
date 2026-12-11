using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Remessa
{
    public Guid Id { get; set; }
    public string Numero { get; set; } = string.Empty;
    public DateTime? DataEnvio { get; set; }
    public DateTime? DataRececao { get; set; }
    public DateTime DataCriacao { get; set; }
    public Guid CongregacaoId { get; set; }
    public Guid? IdiomaId { get; set; }
    public EstadoRemessa Estado { get; set; }
    public string? MensagemBetel { get; set; }
    public string? Observacoes { get; set; }
    public string? CriadoPor { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }

    public Congregacao Congregacao { get; set; } = null!;
    public Idioma? Idioma { get; set; }
    public ICollection<RemessaItem> Itens { get; set; } = new List<RemessaItem>();
}
