using System.Text.Json.Serialization;
using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class Publicacao
{
    public Guid Id { get; set; }
    public string? Codigo { get; set; }
    public string? Simbolo { get; set; }
    public string Nome { get; set; } = string.Empty;

    // Nome do idioma (mantido para compatibilidade com dados e backups antigos).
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

    [JsonIgnore]
    public Idioma? IdiomaRef { get; set; }
    public Categoria? Categoria { get; set; }

    public ICollection<Movimento> Movimentos { get; set; } = new List<Movimento>();
    public ICollection<ContagemFisica> ContagensFisicas { get; set; } = new List<ContagemFisica>();
}
