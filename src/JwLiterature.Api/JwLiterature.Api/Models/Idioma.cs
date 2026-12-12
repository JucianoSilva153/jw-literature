namespace JwLiterature.Api.Models;

public class Idioma
{
    public Guid Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Nome { get; set; } = string.Empty;
    public bool Coordenado { get; set; } = true;
    public int Ordem { get; set; }
}
