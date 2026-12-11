namespace JwLiterature.Api.Dtos;

public enum SeveridadePainel
{
    Ok = 0,
    Info = 1,
    Alerta = 2,
    Critico = 3
}

public class PainelItem
{
    public string Titulo { get; set; } = string.Empty;
    public string? Detalhe { get; set; }
    public SeveridadePainel Severidade { get; set; }
    public string? Link { get; set; }
}

public class PainelBloco
{
    public string Chave { get; set; } = string.Empty;
    public string Titulo { get; set; } = string.Empty;
    public SeveridadePainel Severidade { get; set; }
    public int Contagem { get; set; }
    public string? Link { get; set; }
    public List<PainelItem> Itens { get; set; } = new();
}

public class PainelResumo
{
    public int Criticos { get; set; }
    public int Alertas { get; set; }
    public int Informacoes { get; set; }
    public int Ok { get; set; }
}

public class PainelResponse
{
    public DateTime GeradoEm { get; set; }
    public PainelResumo Resumo { get; set; } = new();
    public List<PainelBloco> Blocos { get; set; } = new();
}
