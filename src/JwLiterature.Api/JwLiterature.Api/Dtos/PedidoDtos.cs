using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class PedidoRequest
{
    public DateTime? Data { get; set; }
    public Guid? PublicacaoId { get; set; }
    public string? DescricaoLivre { get; set; }
    public Guid? IdiomaId { get; set; }
    public int Quantidade { get; set; }
    public TipoPedido Tipo { get; set; } = TipoPedido.Unico;
    public string? Solicitante { get; set; }
    public string? Observacoes { get; set; }
}

public class EnviarPedidoRequest
{
    public DateTime DataEnvioJW { get; set; }
}

public class ReceberPedidoRequest
{
    public int QuantidadeRecebida { get; set; }
    public DateTime DataRececao { get; set; }
}

public class PedidoResponse
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public Guid? PublicacaoId { get; set; }
    public string? PublicacaoNome { get; set; }
    public string? DescricaoLivre { get; set; }
    public Guid? IdiomaId { get; set; }
    public string? IdiomaNome { get; set; }
    public int Quantidade { get; set; }
    public int QuantidadeRecebida { get; set; }
    public TipoPedido Tipo { get; set; }
    public EstadoPedido Estado { get; set; }
    public string? Solicitante { get; set; }
    public DateTime? DataEnvioJW { get; set; }
    public DateTime? DataRececao { get; set; }
    public string? Observacoes { get; set; }
    public Guid? RecorrenteId { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }
    public bool Cancelado => CanceladoEm.HasValue;
}

public class PedidoRecorrenteRequest
{
    public Guid PublicacaoId { get; set; }
    public Guid IdiomaId { get; set; }
    public Formato Formato { get; set; } = Formato.Regular;
    public string? Edicao { get; set; }
    public int Quantidade { get; set; }
    public Periodicidade Periodicidade { get; set; } = Periodicidade.Mensal;
    public bool Ativo { get; set; } = true;
    public DateTime? ProximoPedido { get; set; }
    public string? Observacoes { get; set; }
}

public class PedidoRecorrenteResponse
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public Guid IdiomaId { get; set; }
    public string IdiomaNome { get; set; } = string.Empty;
    public Formato Formato { get; set; }
    public string? Edicao { get; set; }
    public int Quantidade { get; set; }
    public Periodicidade Periodicidade { get; set; }
    public bool Ativo { get; set; }
    public DateTime? ProximoPedido { get; set; }
    public DateTime? UltimoPedido { get; set; }
    public string? Observacoes { get; set; }
    public bool Devido { get; set; }
}

public class SugestaoPedidoResponse
{
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public Guid IdiomaId { get; set; }
    public string IdiomaNome { get; set; } = string.Empty;
    public int StockAtual { get; set; }
    public double MediaMensal { get; set; }
    public int AlvoMeses { get; set; }
    public int? Sugestao { get; set; }
}
