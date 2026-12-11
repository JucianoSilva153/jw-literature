namespace JwLiterature.Api.Dtos;

public class IdiomaResponse
{
    public Guid Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Nome { get; set; } = string.Empty;
    public bool Coordenado { get; set; }
    public int Ordem { get; set; }
}
