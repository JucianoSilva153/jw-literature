using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class PedidoEspecialRequest
{
    public Guid? PublicacaoId { get; set; }
    public string? DescricaoLivre { get; set; }
    public string Publicador { get; set; } = string.Empty;
    public DateTime DataPedido { get; set; }
}