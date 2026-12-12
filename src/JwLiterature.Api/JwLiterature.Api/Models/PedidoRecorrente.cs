using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class PedidoRecorrente
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public Guid IdiomaId { get; set; }
    public Formato Formato { get; set; }
    public string? Edicao { get; set; }
    public int Quantidade { get; set; }
    public Periodicidade Periodicidade { get; set; }
    public bool Ativo { get; set; } = true;
    public DateTime? ProximoPedido { get; set; }
    public DateTime? UltimoPedido { get; set; }
    public string? Observacoes { get; set; }

    public Publicacao Publicacao { get; set; } = null!;
    public Idioma Idioma { get; set; } = null!;
}
