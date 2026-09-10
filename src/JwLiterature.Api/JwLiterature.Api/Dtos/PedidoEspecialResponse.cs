using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class PedidoEspecialResponse
{
    public Guid Id { get; set; }
    public Guid? PublicacaoId { get; set; }
    public string? PublicacaoNome { get; set; }
    public string? DescricaoLivre { get; set; }
    public string Publicador { get; set; } = string.Empty;
    public EstadoPedido Estado { get; set; }
    public DateTime DataPedido { get; set; }
    public DateTime DataAtualizacaoEstado { get; set; }
}