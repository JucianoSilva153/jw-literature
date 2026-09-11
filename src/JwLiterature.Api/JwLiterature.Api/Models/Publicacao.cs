namespace JwLiterature.Api.Models;

public class Publicacao
{
    public Guid Id { get; set; }
    public string? Codigo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Idioma { get; set; } = string.Empty;
    public Guid? CategoriaId { get; set; }
    public Categoria? Categoria { get; set; }
    public bool EhPeriodico { get; set; }

    public ICollection<Movimento> Movimentos { get; set; } = new List<Movimento>();
    public ICollection<PedidoEspecial> PedidosEspeciais { get; set; } = new List<PedidoEspecial>();
    public ICollection<Assinatura> Assinaturas { get; set; } = new List<Assinatura>();
    public ICollection<ContagemFisica> ContagensFisicas { get; set; } = new List<ContagemFisica>();
}
