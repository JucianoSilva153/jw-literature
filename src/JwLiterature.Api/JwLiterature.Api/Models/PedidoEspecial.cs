using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class PedidoEspecial
{
    public int Id { get; set; }
    public int? PublicacaoId { get; set; }
    public string? DescricaoLivre { get; set; }
    public string Publicador { get; set; } = string.Empty;
    public EstadoPedido Estado { get; set; }
    public DateTime DataPedido { get; set; }
    public DateTime DataAtualizacaoEstado { get; set; }

    public Publicacao? Publicacao { get; set; }
}
