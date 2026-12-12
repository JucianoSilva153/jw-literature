using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class EntregaItemRequest
{
    public Guid PublicacaoId { get; set; }
    public int Quantidade { get; set; }
}

public class CriarEntregaRequest
{
    public DateTime? Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public SentidoEntrega Sentido { get; set; } = SentidoEntrega.Cedencia;
    public string? EntreguePor { get; set; }
    public string? Observacoes { get; set; }
    public List<EntregaItemRequest> Itens { get; set; } = new();
}

public class EntregaItemResponse
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public int Quantidade { get; set; }
}

public class EntregaResumoResponse
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid CongregacaoId { get; set; }
    public string CongregacaoNome { get; set; } = string.Empty;
    public SentidoEntrega Sentido { get; set; }
    public string? EntreguePor { get; set; }
    public int TotalItens { get; set; }
    public int TotalVolumes { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }
    public bool Cancelada => CanceladoEm.HasValue;
}

public class EntregaResponse : EntregaResumoResponse
{
    public string? Observacoes { get; set; }
    public List<EntregaItemResponse> Itens { get; set; } = new();
}

public class ResumoEntregaItemResponse
{
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public string? IdiomaNome { get; set; }
    public int Cedido { get; set; }
    public int Devolvido { get; set; }
    public int EmPosse { get; set; }
}

public class ResumoEntregaResponse
{
    public Guid CongregacaoId { get; set; }
    public string CongregacaoNome { get; set; } = string.Empty;
    public DateTime? De { get; set; }
    public DateTime? Ate { get; set; }
    public List<ResumoEntregaItemResponse> Itens { get; set; } = new();
}
