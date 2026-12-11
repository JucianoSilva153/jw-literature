using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class FechoMensalService
{
    private readonly JwLiteratureDbContext _db;

    public FechoMensalService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<FechoMensalResumoResponse>> GetResumoAsync(int ano, int mes)
    {
        ValidarPeriodo(ano, mes);

        var idiomas = await _db.Idiomas
            .AsNoTracking()
            .Where(i => i.Coordenado)
            .OrderBy(i => i.Ordem)
            .ThenBy(i => i.Nome)
            .ToListAsync();

        var fechos = await _db.FechosMensais
            .AsNoTracking()
            .Include(f => f.Itens)
            .Where(f => f.Ano == ano && f.Mes == mes && f.CanceladoEm == null)
            .ToListAsync();

        var prazo = CalcularPrazo(ano, mes);
        var hoje = DateTime.UtcNow.Date;

        return idiomas.Select(idioma =>
        {
            var fecho = fechos.FirstOrDefault(f => f.IdiomaId == idioma.Id);

            return new FechoMensalResumoResponse
            {
                Id = fecho?.Id,
                Ano = ano,
                Mes = mes,
                IdiomaId = idioma.Id,
                IdiomaNome = idioma.Nome,
                Estado = fecho?.Estado,
                DataPronto = fecho?.DataPronto,
                DataEnvio = fecho?.DataEnvio,
                TotalItens = fecho?.Itens.Count ?? 0,
                ItensConcluidos = fecho?.Itens.Count(i => i.Concluido) ?? 0,
                TotalStock = fecho?.Itens.Sum(i => i.StockAtual) ?? 0,
                TotalDivergencia = fecho?.Itens.Sum(i => i.Divergencia) ?? 0,
                Prazo = prazo,
                DiasAtePrazo = (prazo.Date - hoje).Days
            };
        }).ToList();
    }

    public async Task<FechoMensalResponse?> GetAsync(Guid id)
    {
        var fecho = await _db.FechosMensais
            .AsNoTracking()
            .Include(f => f.Idioma)
            .Include(f => f.Itens)
                .ThenInclude(i => i.Publicacao)
                    .ThenInclude(p => p.Categoria)
            .FirstOrDefaultAsync(f => f.Id == id);

        return fecho is null ? null : await MapAsync(fecho, incluirMedias: true);
    }

    public async Task<FechoMensalResponse> CreateAsync(CriarFechoRequest request)
    {
        ValidarPeriodo(request.Ano, request.Mes);

        var idioma = await _db.Idiomas.FindAsync(request.IdiomaId)
            ?? throw new InvalidOperationException("Idioma invalido.");

        if (!idioma.Coordenado)
            throw new InvalidOperationException("O idioma nao e coordenado por esta congregacao.");

        var existente = await _db.FechosMensais
            .Include(f => f.Itens)
            .FirstOrDefaultAsync(f => f.Ano == request.Ano
                                   && f.Mes == request.Mes
                                   && f.IdiomaId == request.IdiomaId);

        if (existente is not null && existente.Estado != EstadoFecho.Cancelado)
            return await GetAsync(existente.Id) ?? throw new InvalidOperationException("Erro ao obter o fecho.");

        if (existente is not null)
        {
            // Um fecho cancelado nao tem valor historico: remove e cria de novo.
            _db.FechosMensais.Remove(existente);
            await _db.SaveChangesAsync();
            existente = null;
        }

        existente = new FechoMensal
        {
            Id = Guid.NewGuid(),
            Ano = request.Ano,
            Mes = request.Mes,
            IdiomaId = request.IdiomaId,
            Estado = EstadoFecho.EmPreparacao,
            DataCriacao = DateTime.UtcNow
        };
        _db.FechosMensais.Add(existente);

        var itens = await BuildItensAsync(request.Ano, request.Mes, idioma);
        existente.Itens = itens;

        await _db.SaveChangesAsync();

        return await GetAsync(existente.Id) ?? throw new InvalidOperationException("Erro ao criar o fecho.");
    }

    public async Task<FechoMensalResponse?> RecalcularAsync(Guid id)
    {
        var fecho = await _db.FechosMensais
            .Include(f => f.Idioma)
            .Include(f => f.Itens)
            .FirstOrDefaultAsync(f => f.Id == id);

        if (fecho is null) return null;
        if (fecho.Estado != EstadoFecho.EmPreparacao)
            throw new InvalidOperationException("So e possivel recalcular um fecho em preparacao.");

        var novos = await BuildItensAsync(fecho.Ano, fecho.Mes, fecho.Idioma);
        var existentes = fecho.Itens.ToDictionary(i => i.PublicacaoId);

        foreach (var novo in novos)
        {
            if (existentes.TryGetValue(novo.PublicacaoId, out var atual))
            {
                atual.StockAnterior = novo.StockAnterior;
                atual.Recebido = novo.Recebido;
                atual.Ajustes = novo.Ajustes;
                atual.SaldoBalcao = novo.SaldoBalcao;
                atual.SaidasRegistadas = novo.SaidasRegistadas;

                // Se o utilizador não editou o stock, acompanha o valor recalculado.
                if (!atual.StockAtualEditado)
                    atual.StockAtual = novo.StockAtual;

                RecalcularLinha(atual);
                existentes.Remove(novo.PublicacaoId);
            }
            else
            {
                novo.FechoMensalId = fecho.Id;
                fecho.Itens.Add(novo);
            }
        }

        // Remove itens que deixaram de se aplicar (ex.: passaram a especiais).
        foreach (var sobra in existentes.Values)
            _db.FechosMensaisItens.Remove(sobra);

        await _db.SaveChangesAsync();
        return await GetAsync(fecho.Id);
    }

    public async Task<FechoMensalResponse?> AtualizarItemAsync(Guid fechoId, Guid itemId, FechoMensalItemUpdateRequest request)
    {
        var fecho = await _db.FechosMensais
            .Include(f => f.Itens)
            .FirstOrDefaultAsync(f => f.Id == fechoId);

        if (fecho is null) return null;
        if (fecho.Estado != EstadoFecho.EmPreparacao)
            throw new InvalidOperationException("O fecho ja nao esta em preparacao.");

        var item = fecho.Itens.FirstOrDefault(i => i.Id == itemId);
        if (item is null) return null;

        if (request.StockAtual < 0)
            throw new InvalidOperationException("Stock atual nao pode ser negativo.");

        var stockCalculado = item.StockAnterior + item.Recebido + item.Ajustes - item.SaidasRegistadas;
        item.StockAtual = request.StockAtual;
        item.StockAtualEditado = request.StockAtual != stockCalculado;
        item.Concluido = request.Concluido;
        item.Observacoes = string.IsNullOrWhiteSpace(request.Observacoes)
            ? null
            : request.Observacoes.Trim();

        RecalcularLinha(item);

        if (item.Concluido && item.Divergencia != 0 && string.IsNullOrWhiteSpace(item.Observacoes))
            throw new InvalidOperationException("Existe uma divergencia. Indique uma observacao para concluir o item.");

        await _db.SaveChangesAsync();
        return await GetAsync(fecho.Id);
    }

    public async Task<FechoMensalResponse?> MarcarProntoAsync(Guid id)
    {
        var fecho = await _db.FechosMensais
            .Include(f => f.Itens)
            .FirstOrDefaultAsync(f => f.Id == id);

        if (fecho is null) return null;
        if (fecho.Estado != EstadoFecho.EmPreparacao)
            throw new InvalidOperationException("So e possivel marcar como pronto um fecho em preparacao.");

        if (fecho.Itens.Count == 0)
            throw new InvalidOperationException("O fecho nao tem itens.");

        if (fecho.Itens.Any(i => i.StockAtual < 0))
            throw new InvalidOperationException("Existem itens com stock negativo.");

        var pendentes = fecho.Itens.Count(i => !i.Concluido);
        if (pendentes > 0)
            throw new InvalidOperationException($"Ainda existem {pendentes} itens por concluir.");

        fecho.Estado = EstadoFecho.Pronto;
        fecho.DataPronto = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await GetAsync(fecho.Id);
    }

    public async Task<FechoMensalResponse?> EnviarAsync(Guid id, DateTime dataEnvio)
    {
        var fecho = await _db.FechosMensais.FindAsync(id);
        if (fecho is null) return null;
        if (fecho.Estado != EstadoFecho.Pronto)
            throw new InvalidOperationException("So e possivel enviar um fecho marcado como pronto.");

        if (dataEnvio == default)
            throw new InvalidOperationException("Data de envio e obrigatoria.");

        fecho.Estado = EstadoFecho.Enviado;
        fecho.DataEnvio = DateTime.SpecifyKind(dataEnvio.Date, DateTimeKind.Utc);

        await _db.SaveChangesAsync();
        return await GetAsync(fecho.Id);
    }

    public async Task<FechoMensalResponse?> ReabrirAsync(Guid id, string? motivo)
    {
        var fecho = await _db.FechosMensais.FindAsync(id);
        if (fecho is null) return null;

        if (fecho.Estado is not (EstadoFecho.Pronto or EstadoFecho.Enviado))
            throw new InvalidOperationException("So e possivel reabrir um fecho pronto ou enviado.");

        var motivoLimpo = motivo?.Trim() ?? string.Empty;
        if (fecho.Estado == EstadoFecho.Enviado && motivoLimpo.Length < 3)
            throw new InvalidOperationException("Indique o motivo para reabrir um fecho enviado.");

        if (fecho.Estado == EstadoFecho.Enviado)
        {
            var nota = $"Reaberto em {DateTime.UtcNow:yyyy-MM-dd}: {motivoLimpo}";
            fecho.Observacoes = string.IsNullOrWhiteSpace(fecho.Observacoes)
                ? nota
                : $"{fecho.Observacoes}{Environment.NewLine}{nota}";
        }

        fecho.Estado = EstadoFecho.EmPreparacao;
        fecho.DataPronto = null;
        fecho.DataEnvio = null;

        await _db.SaveChangesAsync();
        return await GetAsync(fecho.Id);
    }

    public async Task<bool> CancelarAsync(Guid id, string motivo)
    {
        var fecho = await _db.FechosMensais
            .Include(f => f.Itens)
            .FirstOrDefaultAsync(f => f.Id == id);

        if (fecho is null) return false;

        if (fecho.Estado == EstadoFecho.Enviado)
            throw new InvalidOperationException("Um fecho enviado nao pode ser cancelado. Reabra primeiro.");

        var motivoLimpo = motivo?.Trim() ?? string.Empty;
        if (motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo do cancelamento e obrigatorio.");

        _db.FechosMensais.Remove(fecho);
        await _db.SaveChangesAsync();
        return true;
    }

    /// <summary>Reabre e recalcula todos os itens (usado pela UI depois de alterar movimentos).</summary>
    public async Task<FechoMensalResponse?> RecalcularTudoAsync(Guid id)
    {
        var fecho = await _db.FechosMensais.FindAsync(id);
        if (fecho is null) return null;

        if (fecho.Estado == EstadoFecho.EmPreparacao)
            return await RecalcularAsync(id);

        return await GetAsync(id);
    }

    private async Task<List<FechoMensalItem>> BuildItensAsync(int ano, int mes, Idioma idioma)
    {
        var mesInicio = new DateTime(ano, mes, 1);
        var mesFim = mesInicio.AddMonths(1);

        var publicacoes = await _db.Publicacoes
            .AsNoTracking()
            .Where(p => !p.EhPedidoEspecial
                     && (p.LocalArmazenamento == LocalArmazenamento.EstoqueCongregacao
                      || p.LocalArmazenamento == LocalArmazenamento.EstoqueCompartilhado)
                     && (p.IdiomaId == idioma.Id || (p.IdiomaId == null && p.Idioma == idioma.Nome)))
            .OrderBy(p => p.Nome)
            .ToListAsync();

        var publicacaoIds = publicacoes.Select(p => p.Id).ToList();

        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => publicacaoIds.Contains(m.PublicacaoId)
                     && m.CanceladoEm == null
                     && m.Data < mesFim)
            .ToListAsync();

        var porPublicacao = movimentos.ToLookup(m => m.PublicacaoId);

        var anterior = await _db.FechosMensais
            .AsNoTracking()
            .Include(f => f.Itens)
            .Where(f => f.IdiomaId == idioma.Id
                     && f.Estado == EstadoFecho.Enviado
                     && (f.Ano < ano || (f.Ano == ano && f.Mes < mes)))
            .OrderByDescending(f => f.Ano)
            .ThenByDescending(f => f.Mes)
            .FirstOrDefaultAsync();

        var usarAnterior = anterior is not null
            && MesAnterior(ano, mes) == (anterior.Ano, anterior.Mes);

        var itens = new List<FechoMensalItem>();

        foreach (var pub in publicacoes)
        {
            var todos = porPublicacao[pub.Id].ToList();
            var noMes = todos.Where(m => m.Data >= mesInicio && m.Data < mesFim).ToList();

            var stockAnterior = usarAnterior
                ? anterior!.Itens.FirstOrDefault(i => i.PublicacaoId == pub.Id)?.StockAtual
                    ?? StockCalculator.CalcularPeriodo(todos, DateTime.MinValue, mesInicio).StockFinal
                : StockCalculator.CalcularPeriodo(todos, DateTime.MinValue, mesInicio).StockFinal;

            var recebido = noMes
                .Where(m => m.Tipo == TipoMovimento.Entrada || m.Tipo == TipoMovimento.Devolucao)
                .Sum(m => m.Quantidade);

            var ajustes = noMes
                .Where(m => m.Tipo == TipoMovimento.Ajuste)
                .Sum(m => m.Quantidade);

            var saidasRegistadas = noMes
                .Where(m => m.Tipo == TipoMovimento.SaidaPublicador || m.Tipo == TipoMovimento.Cedencia)
                .Sum(m => m.Quantidade);

            var stockAtual = stockAnterior + recebido + ajustes - saidasRegistadas;
            var saldoBalcao = StockCalculator.CalcularSaldoBalcao(todos);

            var deveEntrar = pub.Ativo
                || stockAnterior != 0
                || recebido != 0
                || ajustes != 0
                || saidasRegistadas != 0
                || stockAtual != 0;

            if (!deveEntrar)
                continue;

            itens.Add(new FechoMensalItem
            {
                Id = Guid.NewGuid(),
                PublicacaoId = pub.Id,
                StockAnterior = stockAnterior,
                Recebido = recebido,
                Ajustes = ajustes,
                StockAtual = stockAtual,
                SaldoBalcao = saldoBalcao,
                SaidasRegistadas = saidasRegistadas,
                SaidasOficiais = stockAnterior + recebido + ajustes - stockAtual,
                Divergencia = 0,
                Concluido = false
            });
        }

        return itens;
    }

    private static void RecalcularLinha(FechoMensalItem item)
    {
        item.SaidasOficiais = item.StockAnterior + item.Recebido + item.Ajustes - item.StockAtual;
        item.Divergencia = item.SaidasOficiais - item.SaidasRegistadas;
    }

    private async Task<FechoMensalResponse> MapAsync(FechoMensal fecho, bool incluirMedias)
    {
        var medias = incluirMedias
            ? await CalcularMediasAsync(fecho)
            : new Dictionary<Guid, double>();

        var itens = fecho.Itens
            .OrderBy(i => i.Publicacao.Categoria?.Nome ?? "zzz")
            .ThenBy(i => i.Publicacao.Nome)
            .Select(item =>
            {
                medias.TryGetValue(item.PublicacaoId, out var media);

                return new FechoMensalItemResponse
                {
                    Id = item.Id,
                    PublicacaoId = item.PublicacaoId,
                    PublicacaoNome = item.Publicacao.Nome,
                    Codigo = item.Publicacao.Codigo,
                    Simbolo = item.Publicacao.Simbolo,
                    CategoriaNome = item.Publicacao.Categoria?.Nome,
                    Formato = item.Publicacao.Formato.ToString(),
                    StockAnterior = item.StockAnterior,
                    Recebido = item.Recebido,
                    Ajustes = item.Ajustes,
                    StockAtual = item.StockAtual,
                    SaldoBalcao = item.SaldoBalcao,
                    SaldoDeposito = item.StockAtual - item.SaldoBalcao,
                    StockAtualEditado = item.StockAtualEditado,
                    SaidasRegistadas = item.SaidasRegistadas,
                    SaidasOficiais = item.SaidasOficiais,
                    Divergencia = item.Divergencia,
                    Concluido = item.Concluido,
                    Observacoes = item.Observacoes,
                    MediaMensal = Math.Round(media, 2),
                    Sugestao = StockCalculator.SugerirQuantidade(item.StockAtual, media, item.Publicacao.AlvoMeses)
                };
            })
            .ToList();

        var prazo = CalcularPrazo(fecho.Ano, fecho.Mes);

        return new FechoMensalResponse
        {
            Id = fecho.Id,
            Ano = fecho.Ano,
            Mes = fecho.Mes,
            IdiomaId = fecho.IdiomaId,
            IdiomaNome = fecho.Idioma?.Nome ?? string.Empty,
            Estado = fecho.Estado,
            DataCriacao = fecho.DataCriacao,
            DataPronto = fecho.DataPronto,
            DataEnvio = fecho.DataEnvio,
            Prazo = prazo,
            DiasAtePrazo = (prazo.Date - DateTime.UtcNow.Date).Days,
            Observacoes = fecho.Observacoes,
            Totais = new FechoTotaisResponse
            {
                StockAnterior = itens.Sum(i => i.StockAnterior),
                Recebido = itens.Sum(i => i.Recebido),
                Ajustes = itens.Sum(i => i.Ajustes),
                StockAtual = itens.Sum(i => i.StockAtual),
                SaldoBalcao = itens.Sum(i => i.SaldoBalcao),
                SaldoDeposito = itens.Sum(i => i.SaldoDeposito),
                SaidasRegistadas = itens.Sum(i => i.SaidasRegistadas),
                SaidasOficiais = itens.Sum(i => i.SaidasOficiais),
                Divergencia = itens.Sum(i => i.Divergencia)
            },
            Itens = itens
        };
    }

    private Task<Dictionary<Guid, double>> CalcularMediasAsync(FechoMensal fecho)
        => CalcularMediasPorPublicacaoAsync(
            fecho.IdiomaId,
            fecho.Ano,
            fecho.Mes,
            fecho.Itens.Select(i => i.PublicacaoId).ToList());

    public async Task<Dictionary<Guid, double>> CalcularMediasPorPublicacaoAsync(
        Guid idiomaId,
        int ano,
        int mes,
        IReadOnlyCollection<Guid> pubIds)
    {
        var resultado = new Dictionary<Guid, double>();
        if (pubIds.Count == 0)
            return resultado;

        var mesInicio = new DateTime(ano, mes, 1);

        var enviados = await _db.FechosMensais
            .AsNoTracking()
            .Include(f => f.Itens)
            .Where(f => f.IdiomaId == idiomaId
                     && f.Estado == EstadoFecho.Enviado
                     && (f.Ano < ano || (f.Ano == ano && f.Mes < mes)))
            .OrderByDescending(f => f.Ano)
            .ThenByDescending(f => f.Mes)
            .Take(3)
            .ToListAsync();

        if (enviados.Count > 0)
        {
            foreach (var pubId in pubIds)
            {
                var saidas = enviados
                    .AsEnumerable()
                    .Reverse()
                    .Select(f => f.Itens.FirstOrDefault(i => i.PublicacaoId == pubId)?.SaidasOficiais ?? 0)
                    .ToList();

                resultado[pubId] = StockCalculator.MediaMensal(saidas);
            }

            return resultado;
        }

        // Fallback: média dos movimentos dos 3 meses anteriores.
        var inicio = mesInicio.AddMonths(-3);
        var movimentos = await _db.Movimentos
            .AsNoTracking()
            .Where(m => pubIds.Contains(m.PublicacaoId)
                     && m.CanceladoEm == null
                     && m.Data >= inicio
                     && m.Data < mesInicio
                     && (m.Tipo == TipoMovimento.SaidaPublicador || m.Tipo == TipoMovimento.Cedencia))
            .ToListAsync();

        foreach (var pubId in pubIds)
        {
            var porMes = movimentos
                .Where(m => m.PublicacaoId == pubId)
                .GroupBy(m => m.Data.Year * 12 + m.Data.Month)
                .ToDictionary(g => g.Key, g => g.Sum(m => m.Quantidade));

            var valores = new List<int>();
            for (var i = 0; i < 3; i++)
            {
                var chave = (inicio.Year * 12 + inicio.Month) + i;
                valores.Add(porMes.TryGetValue(chave, out var valor) ? valor : 0);
            }

            resultado[pubId] = StockCalculator.MediaMensal(valores);
        }

        return resultado;
    }

    private static DateTime CalcularPrazo(int ano, int mes)
    {
        var seguinte = new DateTime(ano, mes, 1).AddMonths(1);
        return new DateTime(seguinte.Year, seguinte.Month, 10);
    }

    private static (int Ano, int Mes) MesAnterior(int ano, int mes)
    {
        var data = new DateTime(ano, mes, 1).AddMonths(-1);
        return (data.Year, data.Month);
    }

    private static void ValidarPeriodo(int ano, int mes)
    {
        if (ano is < 2000 or > 2100)
            throw new InvalidOperationException("Ano invalido.");

        if (mes is < 1 or > 12)
            throw new InvalidOperationException("Mes deve estar entre 1 e 12.");
    }
}
