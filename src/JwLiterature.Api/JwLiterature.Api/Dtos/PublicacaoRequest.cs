namespace JwLiterature.Api.Dtos;

public class PublicacaoRequest
{
    public string? Codigo { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Idioma { get; set; } = string.Empty;
    public Guid? CategoriaId { get; set; }
    public bool EhPeriodico { get; set; }
}
