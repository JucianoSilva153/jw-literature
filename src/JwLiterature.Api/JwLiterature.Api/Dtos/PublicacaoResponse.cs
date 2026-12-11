using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class PublicacaoResponse
{
    public Guid Id { get; set; }
    public string? Codigo { get; set; }
    public string? Simbolo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Idioma { get; set; } = string.Empty;
    public Guid? IdiomaId { get; set; }
    public Guid? CategoriaId { get; set; }
    public string? CategoriaNome { get; set; }
    public TipoItem TipoItem { get; set; }
    public Formato Formato { get; set; }
    public string? Edicao { get; set; }
    public LocalArmazenamento LocalArmazenamento { get; set; }
    public int AlvoMeses { get; set; }
    public bool EhPeriodico { get; set; }
    public bool EhPedidoEspecial { get; set; }
    public bool Ativo { get; set; }
}
