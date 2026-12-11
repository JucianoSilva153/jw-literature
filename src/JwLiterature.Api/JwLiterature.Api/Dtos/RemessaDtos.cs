using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class RemessaItemRequest
{
    public Guid PublicacaoId { get; set; }
    public int QuantidadeEnviada { get; set; }
    public int? QuantidadeRecebida { get; set; }
    public TipoDivergencia? Divergencia { get; set; }
    public string? Observacao { get; set; }
}

public class CriarRemessaRequest
{
    public string Numero { get; set; } = string.Empty;
    public DateTime? DataEnvio { get; set; }
    public Guid CongregacaoId { get; set; }
    public Guid? IdiomaId { get; set; }
    public string? MensagemBetel { get; set; }
    public string? Observacoes { get; set; }
    public List<RemessaItemRequest> Itens { get; set; } = new();
}

public class ReceberRemessaRequest
{
    public DateTime DataRececao { get; set; }
}

public class CorrigirRececaoRequest
{
    public string Motivo { get; set; } = string.Empty;
}

public class AtualizarRemessaItemRequest
{
    public int QuantidadeRecebida { get; set; }
    public TipoDivergencia Divergencia { get; set; }
    public string? Observacao { get; set; }
}

public class ResolverDivergenciaRequest
{
    public string Nota { get; set; } = string.Empty;
}

public class RemessaItemResponse
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public LocalArmazenamento LocalArmazenamento { get; set; }
    public bool EhPedidoEspecial { get; set; }
    public int QuantidadeEnviada { get; set; }
    public int QuantidadeRecebida { get; set; }
    public TipoDivergencia Divergencia { get; set; }
    public string? Observacao { get; set; }
    public bool Resolvida { get; set; }
    public DateTime? ResolvidaEm { get; set; }
    public string? ResolvidaNota { get; set; }
    public bool EntraNoStock { get; set; }
}

public class RemessaResumoResponse
{
    public Guid Id { get; set; }
    public string Numero { get; set; } = string.Empty;
    public DateTime? DataEnvio { get; set; }
    public DateTime? DataRececao { get; set; }
    public DateTime DataCriacao { get; set; }
    public Guid CongregacaoId { get; set; }
    public string CongregacaoNome { get; set; } = string.Empty;
    public Guid? IdiomaId { get; set; }
    public string? IdiomaNome { get; set; }
    public EstadoRemessa Estado { get; set; }
    public int TotalItens { get; set; }
    public int TotalEnviado { get; set; }
    public int TotalRecebido { get; set; }
    public int DivergenciasAbertas { get; set; }
    public int DiasEmTransito { get; set; }
}

public class RemessaResponse
{
    public Guid Id { get; set; }
    public string Numero { get; set; } = string.Empty;
    public DateTime? DataEnvio { get; set; }
    public DateTime? DataRececao { get; set; }
    public DateTime DataCriacao { get; set; }
    public Guid CongregacaoId { get; set; }
    public string CongregacaoNome { get; set; } = string.Empty;
    public Guid? IdiomaId { get; set; }
    public string? IdiomaNome { get; set; }
    public EstadoRemessa Estado { get; set; }
    public string? MensagemBetel { get; set; }
    public string? Observacoes { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }
    public int TotalItens { get; set; }
    public int TotalEnviado { get; set; }
    public int TotalRecebido { get; set; }
    public int DivergenciasAbertas { get; set; }
    public int DiasEmTransito { get; set; }
    public List<RemessaItemResponse> Itens { get; set; } = new();
}

public class DivergenciaResponse
{
    public Guid RemessaId { get; set; }
    public string RemessaNumero { get; set; } = string.Empty;
    public DateTime DataReferencia { get; set; }
    public Guid ItemId { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public TipoDivergencia Divergencia { get; set; }
    public int QuantidadeEnviada { get; set; }
    public int QuantidadeRecebida { get; set; }
    public string? Observacao { get; set; }
    public int DiasEmAberto { get; set; }
}
