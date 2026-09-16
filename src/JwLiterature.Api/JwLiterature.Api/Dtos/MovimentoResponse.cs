using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class MovimentoResponse
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public TipoMovimento Tipo { get; set; }
    public Guid PublicacaoId { get; set; }
    public string? PublicacaoNome { get; set; }
    public Guid CongregacaoId { get; set; }
    public string? CongregacaoNome { get; set; }
    public string? Publicador { get; set; }
    public int Quantidade { get; set; }
    public string? Observacoes { get; set; }
    public OrigemMovimento? Origem { get; set; }

    public string OrigemLabel => Origem switch
    {
        OrigemMovimento.Deposito => "Depósito",
        OrigemMovimento.Balcao => "Balcão",
        _ => string.Empty
    };
}
