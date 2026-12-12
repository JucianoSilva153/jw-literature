using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Dtos;

public class CriarFechoRequest
{
    public int Ano { get; set; }
    public int Mes { get; set; }
    public Guid IdiomaId { get; set; }
}

public class FechoMensalItemUpdateRequest
{
    public int StockAtual { get; set; }
    public bool Concluido { get; set; }
    public string? Observacoes { get; set; }
}

public class EnviarFechoRequest
{
    public DateTime DataEnvio { get; set; }
}

public class ReabrirFechoRequest
{
    public string? Motivo { get; set; }
}

public class FechoTotaisResponse
{
    public int StockAnterior { get; set; }
    public int Recebido { get; set; }
    public int Ajustes { get; set; }
    public int StockAtual { get; set; }
    public int SaldoBalcao { get; set; }
    public int SaldoDeposito { get; set; }
    public int SaidasRegistadas { get; set; }
    public int SaidasOficiais { get; set; }
    public int Divergencia { get; set; }
}

public class FechoMensalResumoResponse
{
    public Guid? Id { get; set; }
    public int Ano { get; set; }
    public int Mes { get; set; }
    public Guid IdiomaId { get; set; }
    public string IdiomaNome { get; set; } = string.Empty;
    public EstadoFecho? Estado { get; set; }
    public DateTime? DataPronto { get; set; }
    public DateTime? DataEnvio { get; set; }
    public int TotalItens { get; set; }
    public int ItensConcluidos { get; set; }
    public int TotalStock { get; set; }
    public int TotalDivergencia { get; set; }
    public DateTime Prazo { get; set; }
    public int DiasAtePrazo { get; set; }
}

public class FechoMensalItemResponse
{
    public Guid Id { get; set; }
    public Guid PublicacaoId { get; set; }
    public string PublicacaoNome { get; set; } = string.Empty;
    public string? Codigo { get; set; }
    public string? Simbolo { get; set; }
    public string? CategoriaNome { get; set; }
    public string Formato { get; set; } = string.Empty;
    public int StockAnterior { get; set; }
    public int Recebido { get; set; }
    public int Ajustes { get; set; }
    public int StockAtual { get; set; }
    public int SaldoBalcao { get; set; }
    public int SaldoDeposito { get; set; }
    public bool StockAtualEditado { get; set; }
    public int SaidasRegistadas { get; set; }
    public int SaidasOficiais { get; set; }
    public int Divergencia { get; set; }
    public bool Concluido { get; set; }
    public string? Observacoes { get; set; }
    public double MediaMensal { get; set; }
    public int? Sugestao { get; set; }
}

public class FechoMensalResponse
{
    public Guid Id { get; set; }
    public int Ano { get; set; }
    public int Mes { get; set; }
    public Guid IdiomaId { get; set; }
    public string IdiomaNome { get; set; } = string.Empty;
    public EstadoFecho Estado { get; set; }
    public DateTime DataCriacao { get; set; }
    public DateTime? DataPronto { get; set; }
    public DateTime? DataEnvio { get; set; }
    public DateTime Prazo { get; set; }
    public int DiasAtePrazo { get; set; }
    public string? Observacoes { get; set; }
    public FechoTotaisResponse Totais { get; set; } = new();
    public List<FechoMensalItemResponse> Itens { get; set; } = new();
}
