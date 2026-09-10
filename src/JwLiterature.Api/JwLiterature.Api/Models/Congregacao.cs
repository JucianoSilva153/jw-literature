namespace JwLiterature.Api.Models;

public class Congregacao
{
    public Guid Id { get; set; }
    public string Nome { get; set; } = string.Empty;

    public ICollection<Movimento> Movimentos { get; set; } = new List<Movimento>();
}
