using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class RemessaService
{
    private readonly JwLiteratureDbContext _db;

    public RemessaService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<RemessaResumoResponse>> GetAllAsync(
        EstadoRemessa? estado,
        DateTime? de,
        DateTime? ate,
        bool incluirCanceladas = true)
    {
        var query = _db.Remessas
            .AsNoTracking()
            .Include(r => r.Congregacao)
            .Include(r => r.Idioma)
            .Include(r => r.Itens)
            .AsQueryable();

        if (!incluirCanceladas)
            query = query.Where(r => r.Estado != EstadoRemessa.Cancelada);

        if (estado.HasValue)
            query = query.Where(r => r.Estado == estado.Value);

        if (de.HasValue)
            query = query.Where(r => (r.DataEnvio ?? r.DataCriacao) >= de.Value.Date);

        if (ate.HasValue)
        {
            var fim = ate.Value.Date.AddDays(1);
            query = query.Where(r => (r.DataEnvio ?? r.DataCriacao) < fim);
        }

        var remessas = await query
            .OrderByDescending(r => r.DataCriacao)
            .ToListAsync();

        return remessas.Select(ToResumo).ToList();
    }

    public async Task<RemessaResponse?> GetAsync(Guid id)
    {
        var remessa = await LoadAsync(id, asNoTracking: true);
        return remessa is null ? null : ToResponse(remessa);
    }

    public async Task<RemessaResponse> CreateAsync(CriarRemessaRequest request)
    {
        var numero = NormalizarNumero(request.Numero);

        var existe = await _db.Remessas.AnyAsync(r => r.Numero == numero);
        if (existe)
            throw new InvalidOperationException($"Ja existe uma remessa com o numero '{numero}'.");

        await ValidarCabecalhoAsync(request.CongregacaoId, request.IdiomaId);

        var id = Guid.NewGuid();
        var itens = await BuildItensAsync(request.Itens, id);

        var remessa = new Remessa
        {
            Id = id,
            Numero = numero,
            DataEnvio = NormalizarData(request.DataEnvio),
            DataCriacao = DateTime.UtcNow,
            CongregacaoId = request.CongregacaoId,
            IdiomaId = request.IdiomaId,
            Estado = EstadoRemessa.EmTransito,
            MensagemBetel = Normalizar(request.MensagemBetel),
            Observacoes = Normalizar(request.Observacoes),
            Itens = itens
        };

        _db.Remessas.Add(remessa);
        await _db.SaveChangesAsync();

        return await GetAsync(remessa.Id) ?? throw new InvalidOperationException("Erro ao criar remessa.");
    }

    public async Task<RemessaResponse?> UpdateAsync(Guid id, CriarRemessaRequest request)
    {
        var remessa = await LoadAsync(id, asNoTracking: false);
        if (remessa is null) return null;

        if (remessa.Estado != EstadoRemessa.EmTransito)
            throw new InvalidOperationException("So e possivel editar uma remessa em transito.");

        var numero = NormalizarNumero(request.Numero);
        var existe = await _db.Remessas.AnyAsync(r => r.Numero == numero && r.Id != id);
        if (existe)
            throw new InvalidOperationException($"Ja existe uma remessa com o numero '{numero}'.");

        await ValidarCabecalhoAsync(request.CongregacaoId, request.IdiomaId);

        var itens = await BuildItensAsync(request.Itens, id);

        remessa.Numero = numero;
        remessa.DataEnvio = NormalizarData(request.DataEnvio);
        remessa.CongregacaoId = request.CongregacaoId;
        remessa.IdiomaId = request.IdiomaId;
        remessa.MensagemBetel = Normalizar(request.MensagemBetel);
        remessa.Observacoes = Normalizar(request.Observacoes);

        // Substitui as linhas. Como ainda não há receção, não existe histórico a preservar.
        await using var transaction = await _db.Database.BeginTransactionAsync();

        var antigos = remessa.Itens.ToList();
        remessa.Itens.Clear();
        foreach (var antigo in antigos)
            _db.Entry(antigo).State = EntityState.Detached;

        await _db.RemessasItens
            .Where(i => i.RemessaId == remessa.Id)
            .ExecuteDeleteAsync();

        foreach (var novo in itens)
        {
            novo.RemessaId = remessa.Id;
            _db.RemessasItens.Add(novo);
        }

        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        return await GetAsync(id);
    }

    public async Task<RemessaResponse?> AtualizarItemAsync(Guid remessaId, Guid itemId, AtualizarRemessaItemRequest request)
    {
        var remessa = await LoadAsync(remessaId, asNoTracking: false);
        if (remessa is null) return null;

        if (remessa.Estado != EstadoRemessa.EmTransito)
            throw new InvalidOperationException("So e possivel conferir uma remessa em transito.");

        var item = remessa.Itens.FirstOrDefault(i => i.Id == itemId);
        if (item is null) return null;

        ValidarConferencia(item.QuantidadeEnviada, request.QuantidadeRecebida, request.Divergencia, request.Observacao);

        item.QuantidadeRecebida = request.QuantidadeRecebida;
        item.Divergencia = request.Divergencia;
        item.Observacao = Normalizar(request.Observacao);

        await _db.SaveChangesAsync();
        return await GetAsync(remessaId);
    }

    public async Task<RemessaResponse?> ReceberAsync(Guid id, DateTime dataRececao)
    {
        var remessa = await LoadAsync(id, asNoTracking: false);
        if (remessa is null) return null;

        if (remessa.Estado != EstadoRemessa.EmTransito)
            throw new InvalidOperationException("Esta remessa ja foi recebida ou cancelada.");

        if (dataRececao == default)
            throw new InvalidOperationException("Data de rececao e obrigatoria.");

        var data = DateTime.SpecifyKind(dataRececao.Date, DateTimeKind.Utc);

        foreach (var item in remessa.Itens)
        {
            if (!EntraNoStock(item.Publicacao) || item.QuantidadeRecebida <= 0)
                continue;

            _db.Movimentos.Add(new Movimento
            {
                Id = Guid.NewGuid(),
                Data = data,
                Tipo = TipoMovimento.Entrada,
                Origem = OrigemMovimento.Remessa,
                PublicacaoId = item.PublicacaoId,
                CongregacaoId = remessa.CongregacaoId,
                Quantidade = item.QuantidadeRecebida,
                Observacoes = $"Remessa {remessa.Numero}"
                    + (item.Divergencia != TipoDivergencia.Nenhuma ? $" — {item.Divergencia}" : string.Empty),
                RemessaId = remessa.Id
            });
        }

        remessa.DataRececao = data;
        remessa.Estado = remessa.Itens.Any(i => i.Divergencia != TipoDivergencia.Nenhuma && !i.Resolvida)
            ? EstadoRemessa.ComDivergencia
            : EstadoRemessa.Recebida;

        await _db.SaveChangesAsync();
        return await GetAsync(id);
    }

    public async Task<RemessaResponse?> CorrigirRececaoAsync(Guid id, string motivo)
    {
        var remessa = await LoadAsync(id, asNoTracking: false);
        if (remessa is null) return null;

        if (remessa.Estado is not (EstadoRemessa.Recebida or EstadoRemessa.ComDivergencia))
            throw new InvalidOperationException("So e possivel corrigir uma remessa recebida.");

        var motivoLimpo = Normalizar(motivo);
        if (motivoLimpo is null || motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo da correcao e obrigatorio.");

        var movimentos = await _db.Movimentos
            .Where(m => m.RemessaId == id && m.CanceladoEm == null)
            .ToListAsync();

        foreach (var movimento in movimentos)
        {
            movimento.CanceladoEm = DateTime.UtcNow;
            movimento.CanceladoMotivo = $"Correcao de rececao: {motivoLimpo}";
        }

        remessa.Estado = EstadoRemessa.EmTransito;
        remessa.DataRececao = null;

        await _db.SaveChangesAsync();
        return await GetAsync(id);
    }

    public async Task<RemessaResponse?> CancelarAsync(Guid id, string motivo)
    {
        var remessa = await LoadAsync(id, asNoTracking: false);
        if (remessa is null) return null;

        if (remessa.Estado != EstadoRemessa.EmTransito)
            throw new InvalidOperationException("So e possivel cancelar uma remessa em transito.");

        var motivoLimpo = Normalizar(motivo);
        if (motivoLimpo is null || motivoLimpo.Length < 3)
            throw new InvalidOperationException("Motivo do cancelamento e obrigatorio.");

        remessa.Estado = EstadoRemessa.Cancelada;
        remessa.CanceladoEm = DateTime.UtcNow;
        remessa.CanceladoMotivo = motivoLimpo;

        await _db.SaveChangesAsync();
        return await GetAsync(id);
    }

    public async Task<List<DivergenciaResponse>> GetDivergenciasAsync()
    {
        var itens = await _db.RemessasItens
            .AsNoTracking()
            .Include(i => i.Remessa)
            .Include(i => i.Publicacao)
            .Where(i => i.Divergencia != TipoDivergencia.Nenhuma
                     && !i.Resolvida
                     && i.Remessa.Estado != EstadoRemessa.Cancelada)
            .ToListAsync();

        var hoje = DateTime.UtcNow.Date;

        return itens
            .Select(i =>
            {
                var referencia = (i.Remessa.DataRececao ?? i.Remessa.DataEnvio ?? i.Remessa.DataCriacao).Date;
                return new DivergenciaResponse
                {
                    RemessaId = i.RemessaId,
                    RemessaNumero = i.Remessa.Numero,
                    DataReferencia = referencia,
                    ItemId = i.Id,
                    PublicacaoId = i.PublicacaoId,
                    PublicacaoNome = i.Publicacao.Nome,
                    Divergencia = i.Divergencia,
                    QuantidadeEnviada = i.QuantidadeEnviada,
                    QuantidadeRecebida = i.QuantidadeRecebida,
                    Observacao = i.Observacao,
                    DiasEmAberto = Math.Max(0, (hoje - referencia).Days)
                };
            })
            .OrderByDescending(d => d.DiasEmAberto)
            .ToList();
    }

    public async Task<RemessaResponse?> ResolverDivergenciaAsync(Guid itemId, string nota)
    {
        var item = await _db.RemessasItens
            .Include(i => i.Remessa)
            .FirstOrDefaultAsync(i => i.Id == itemId);

        if (item is null) return null;

        if (item.Resolvida)
            throw new InvalidOperationException("Esta divergencia ja foi resolvida.");

        var notaLimpa = Normalizar(nota);
        if (notaLimpa is null || notaLimpa.Length < 3)
            throw new InvalidOperationException("Nota de resolucao e obrigatoria.");

        item.Resolvida = true;
        item.ResolvidaEm = DateTime.UtcNow;
        item.ResolvidaNota = notaLimpa;

        // A consulta devolve a instância rastreada já com Resolvida = true.
        var todas = await _db.RemessasItens
            .Where(i => i.RemessaId == item.RemessaId)
            .ToListAsync();

        if (todas.All(i => i.Divergencia == TipoDivergencia.Nenhuma || i.Resolvida)
            && item.Remessa.Estado == EstadoRemessa.ComDivergencia)
        {
            item.Remessa.Estado = EstadoRemessa.Recebida;
        }

        await _db.SaveChangesAsync();
        return await GetAsync(item.RemessaId);
    }

    private async Task<Remessa?> LoadAsync(Guid id, bool asNoTracking)
    {
        var query = _db.Remessas
            .Include(r => r.Congregacao)
            .Include(r => r.Idioma)
            .Include(r => r.Itens)
                .ThenInclude(i => i.Publicacao)
            .AsQueryable();

        if (asNoTracking)
            query = query.AsNoTracking();

        return await query.FirstOrDefaultAsync(r => r.Id == id);
    }

    private async Task ValidarCabecalhoAsync(Guid congregacaoId, Guid? idiomaId)
    {
        var congExists = await _db.Congregacoes.AnyAsync(c => c.Id == congregacaoId);
        if (!congExists)
            throw new InvalidOperationException("Congregacao invalida.");

        if (idiomaId.HasValue)
        {
            var idiomaExists = await _db.Idiomas.AnyAsync(i => i.Id == idiomaId.Value);
            if (!idiomaExists)
                throw new InvalidOperationException("Idioma invalido.");
        }
    }

    private async Task<List<RemessaItem>> BuildItensAsync(List<RemessaItemRequest> requests, Guid remessaId)
    {
        if (requests.Count == 0)
            throw new InvalidOperationException("A remessa tem de ter pelo menos um item.");

        if (requests.GroupBy(r => r.PublicacaoId).Any(g => g.Count() > 1))
            throw new InvalidOperationException("Cada publicacao so pode aparecer uma vez na remessa.");

        var pubIds = requests.Select(r => r.PublicacaoId).ToList();
        var publicacoes = await _db.Publicacoes
            .Where(p => pubIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id);

        var itens = new List<RemessaItem>();

        foreach (var request in requests)
        {
            if (!publicacoes.TryGetValue(request.PublicacaoId, out var pub))
                throw new InvalidOperationException("Publicacao nao encontrada.");

            var recebida = request.QuantidadeRecebida ?? request.QuantidadeEnviada;
            var divergencia = request.Divergencia ?? InferirDivergencia(request.QuantidadeEnviada, recebida);

            ValidarConferencia(request.QuantidadeEnviada, recebida, divergencia, request.Observacao);

            itens.Add(new RemessaItem
            {
                Id = Guid.NewGuid(),
                RemessaId = remessaId,
                PublicacaoId = request.PublicacaoId,
                QuantidadeEnviada = request.QuantidadeEnviada,
                QuantidadeRecebida = recebida,
                Divergencia = divergencia,
                Observacao = Normalizar(request.Observacao)
            });
        }

        return itens;
    }

    private static void ValidarConferencia(
        int enviada,
        int recebida,
        TipoDivergencia divergencia,
        string? observacao)
    {
        if (enviada <= 0)
            throw new InvalidOperationException("Quantidade enviada deve ser maior que zero.");

        if (recebida < 0)
            throw new InvalidOperationException("Quantidade recebida nao pode ser negativa.");

        if (divergencia == TipoDivergencia.Nenhuma && recebida != enviada)
            throw new InvalidOperationException("Quantidade diferente da enviada exige uma divergencia.");

        if (divergencia == TipoDivergencia.Falta && recebida >= enviada)
            throw new InvalidOperationException("Falta exige quantidade recebida inferior a enviada.");

        if (divergencia == TipoDivergencia.QuantidadeAMais && recebida <= enviada)
            throw new InvalidOperationException("Quantidade a mais exige quantidade recebida superior a enviada.");

        if (divergencia == TipoDivergencia.Danificado && string.IsNullOrWhiteSpace(observacao))
            throw new InvalidOperationException("Indique uma observacao para itens danificados.");
    }

    private static TipoDivergencia InferirDivergencia(int enviada, int recebida)
    {
        if (recebida == enviada) return TipoDivergencia.Nenhuma;
        return recebida < enviada ? TipoDivergencia.Falta : TipoDivergencia.QuantidadeAMais;
    }

    private static bool EntraNoStock(Publicacao pub)
        => !pub.EhPedidoEspecial
        && (pub.LocalArmazenamento == LocalArmazenamento.EstoqueCongregacao
         || pub.LocalArmazenamento == LocalArmazenamento.EstoqueCompartilhado);

    private static RemessaResumoResponse ToResumo(Remessa r)
    {
        var referencia = (r.DataEnvio ?? r.DataCriacao).Date;
        var dias = r.Estado == EstadoRemessa.EmTransito
            ? Math.Max(0, (DateTime.UtcNow.Date - referencia).Days)
            : 0;

        return new RemessaResumoResponse
        {
            Id = r.Id,
            Numero = r.Numero,
            DataEnvio = r.DataEnvio,
            DataRececao = r.DataRececao,
            DataCriacao = r.DataCriacao,
            CongregacaoId = r.CongregacaoId,
            CongregacaoNome = r.Congregacao?.Nome ?? string.Empty,
            IdiomaId = r.IdiomaId,
            IdiomaNome = r.Idioma?.Nome,
            Estado = r.Estado,
            TotalItens = r.Itens.Count,
            TotalEnviado = r.Itens.Sum(i => i.QuantidadeEnviada),
            TotalRecebido = r.Itens.Sum(i => i.QuantidadeRecebida),
            DivergenciasAbertas = r.Itens.Count(i => i.Divergencia != TipoDivergencia.Nenhuma && !i.Resolvida),
            DiasEmTransito = dias
        };
    }

    private static RemessaResponse ToResponse(Remessa r)
    {
        var referencia = (r.DataEnvio ?? r.DataCriacao).Date;
        var dias = r.Estado == EstadoRemessa.EmTransito
            ? Math.Max(0, (DateTime.UtcNow.Date - referencia).Days)
            : 0;

        return new RemessaResponse
        {
            Id = r.Id,
            Numero = r.Numero,
            DataEnvio = r.DataEnvio,
            DataRececao = r.DataRececao,
            DataCriacao = r.DataCriacao,
            CongregacaoId = r.CongregacaoId,
            CongregacaoNome = r.Congregacao?.Nome ?? string.Empty,
            IdiomaId = r.IdiomaId,
            IdiomaNome = r.Idioma?.Nome,
            Estado = r.Estado,
            MensagemBetel = r.MensagemBetel,
            Observacoes = r.Observacoes,
            CanceladoEm = r.CanceladoEm,
            CanceladoMotivo = r.CanceladoMotivo,
            TotalItens = r.Itens.Count,
            TotalEnviado = r.Itens.Sum(i => i.QuantidadeEnviada),
            TotalRecebido = r.Itens.Sum(i => i.QuantidadeRecebida),
            DivergenciasAbertas = r.Itens.Count(i => i.Divergencia != TipoDivergencia.Nenhuma && !i.Resolvida),
            DiasEmTransito = dias,
            Itens = r.Itens
                .OrderBy(i => i.Publicacao.Nome)
                .Select(i => new RemessaItemResponse
                {
                    Id = i.Id,
                    PublicacaoId = i.PublicacaoId,
                    PublicacaoNome = i.Publicacao.Nome,
                    Codigo = i.Publicacao.Codigo,
                    LocalArmazenamento = i.Publicacao.LocalArmazenamento,
                    EhPedidoEspecial = i.Publicacao.EhPedidoEspecial,
                    QuantidadeEnviada = i.QuantidadeEnviada,
                    QuantidadeRecebida = i.QuantidadeRecebida,
                    Divergencia = i.Divergencia,
                    Observacao = i.Observacao,
                    Resolvida = i.Resolvida,
                    ResolvidaEm = i.ResolvidaEm,
                    ResolvidaNota = i.ResolvidaNota,
                    EntraNoStock = EntraNoStock(i.Publicacao)
                })
                .ToList()
        };
    }

    private static string NormalizarNumero(string numero)
    {
        var limpo = numero?.Trim() ?? string.Empty;
        if (limpo.Length == 0)
            throw new InvalidOperationException("Numero da remessa e obrigatorio.");

        if (limpo.Length > 50)
            throw new InvalidOperationException("Numero da remessa demasiado longo.");

        return limpo;
    }

    private static DateTime? NormalizarData(DateTime? data)
        => data.HasValue ? DateTime.SpecifyKind(data.Value.Date, DateTimeKind.Utc) : null;

    private static string? Normalizar(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
