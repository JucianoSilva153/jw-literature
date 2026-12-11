using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class PublicacaoRequest
{
    public string? Codigo { get; set; }
    public string? Simbolo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Idioma { get; set; } = string.Empty;
    public Guid? IdiomaId { get; set; }
    public Guid? CategoriaId { get; set; }
    public TipoItem TipoItem { get; set; } = TipoItem.Outro;
    public Formato Formato { get; set; } = Formato.Regular;
    public string? Edicao { get; set; }
    public LocalArmazenamento LocalArmazenamento { get; set; } = LocalArmazenamento.EstoqueCongregacao;
    public int AlvoMeses { get; set; } = 3;
    public bool EhPeriodico { get; set; }
    public bool EhPedidoEspecial { get; set; }
    public bool Ativo { get; set; } = true;
}
