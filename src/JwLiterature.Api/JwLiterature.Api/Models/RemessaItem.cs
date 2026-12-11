using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Models;

public class RemessaItem
{
    public Guid Id { get; set; }
    public Guid RemessaId { get; set; }
    public Guid PublicacaoId { get; set; }
    public int QuantidadeEnviada { get; set; }
    public int QuantidadeRecebida { get; set; }
    public TipoDivergencia Divergencia { get; set; }
    public string? Observacao { get; set; }
    public bool Resolvida { get; set; }
    public DateTime? ResolvidaEm { get; set; }
    public string? ResolvidaNota { get; set; }

    public Remessa Remessa { get; set; } = null!;
    public Publicacao Publicacao { get; set; } = null!;
}
