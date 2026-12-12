using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class FechoMensal
{
    public Guid Id { get; set; }
    public int Ano { get; set; }
    public int Mes { get; set; }
    public Guid IdiomaId { get; set; }
    public EstadoFecho Estado { get; set; }
    public DateTime DataCriacao { get; set; }
    public DateTime? DataPronto { get; set; }
    public DateTime? DataEnvio { get; set; }
    public string? Observacoes { get; set; }
    public string? CriadoPor { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }

    public Idioma Idioma { get; set; } = null!;
    public ICollection<FechoMensalItem> Itens { get; set; } = new List<FechoMensalItem>();
}
