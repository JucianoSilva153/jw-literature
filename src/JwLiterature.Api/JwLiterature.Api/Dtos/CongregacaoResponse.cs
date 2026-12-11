using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class CongregacaoResponse
{
    public Guid Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public TipoCongregacao Tipo { get; set; }
    public bool Ativa { get; set; }
    public string? Contacto { get; set; }
    public string? EnderecoEntrega { get; set; }
    public string? Observacoes { get; set; }
}
