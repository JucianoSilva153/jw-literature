using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class CongregacaoRequest
{
    public string Nome { get; set; } = string.Empty;
    public TipoCongregacao Tipo { get; set; } = TipoCongregacao.Congregacao;
    public bool Ativa { get; set; } = true;
    public string? Contacto { get; set; }
    public string? EnderecoEntrega { get; set; }
    public string? Observacoes { get; set; }
}
