using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Pedido
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid? PublicacaoId { get; set; }
    public string? DescricaoLivre { get; set; }
    public Guid? IdiomaId { get; set; }
    public int Quantidade { get; set; }
    public int QuantidadeRecebida { get; set; }
    public TipoPedido Tipo { get; set; }
    public EstadoPedido Estado { get; set; }
    public string? Solicitante { get; set; }
    public DateTime? DataEnvioJW { get; set; }
    public DateTime? DataRececao { get; set; }
    public string? Observacoes { get; set; }
    public Guid? RecorrenteId { get; set; }
    public string? CriadoPor { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }

    public Publicacao? Publicacao { get; set; }
    public Idioma? Idioma { get; set; }
    public PedidoRecorrente? Recorrente { get; set; }
}
