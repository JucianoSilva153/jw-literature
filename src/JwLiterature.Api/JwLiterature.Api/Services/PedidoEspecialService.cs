using JwLiterature.Api.Data;
using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace JwLiterature.Api.Services;

public class PedidoEspecialService
{
    private readonly JwLiteratureDbContext _db;

    public PedidoEspecialService(JwLiteratureDbContext db) => _db = db;

    public async Task<List<PedidoEspecialResponse>> GetAllAsync(EstadoPedido? estado, Guid? publicacaoId)
    {
        var query = _db.PedidosEspeciais
            .Include(p => p.Publicacao)
            .AsQueryable();

        if (estado.HasValue)
            query = query.Where(p => p.Estado == estado.Value);

        if (publicacaoId.HasValue)
            query = query.Where(p => p.PublicacaoId == publicacaoId.Value);

        return await query
            .OrderByDescending(p => p.DataPedido)
            .Select(p => ToResponse(p))
            .ToListAsync();
    }

    public async Task<PedidoEspecialResponse?> GetByIdAsync(Guid id)
    {
        var pedido = await _db.PedidosEspeciais
            .Include(p => p.Publicacao)
            .FirstOrDefaultAsync(p => p.Id == id);

        return pedido is null ? null : ToResponse(pedido);
    }

    public async Task<PedidoEspecialResponse> CreateAsync(PedidoEspecialRequest request)
    {
        var temDescricao = !string.IsNullOrWhiteSpace(request.DescricaoLivre);
        if (!request.PublicacaoId.HasValue && !temDescricao)
            throw new InvalidOperationException("E necessario indicar a Publicacao ou uma DescricaoLivre.");

        if (request.PublicacaoId.HasValue)
        {
            var pubExists = await _db.Publicacoes.AnyAsync(p => p.Id == request.PublicacaoId.Value);
            if (!pubExists)
                throw new InvalidOperationException("Publicacao nao encontrada.");
        }

        if (string.IsNullOrWhiteSpace(request.Publicador))
            throw new InvalidOperationException("Publicador e obrigatorio.");

        var agora = DateTime.UtcNow;
        var entity = new PedidoEspecial
        {
            Id = Guid.NewGuid(),
            PublicacaoId = request.PublicacaoId,
            DescricaoLivre = temDescricao ? request.DescricaoLivre!.Trim() : null,
            Publicador = request.Publicador.Trim(),
            Estado = EstadoPedido.Pendente,
            DataPedido = request.DataPedido == default ? agora.Date : request.DataPedido,
            DataAtualizacaoEstado = agora
        };

        _db.PedidosEspeciais.Add(entity);
        await _db.SaveChangesAsync();

        return await GetByIdAsync(entity.Id) ?? throw new InvalidOperationException("Erro ao criar pedido.");
    }

    public async Task<PedidoEspecialResponse?> UpdateEstadoAsync(Guid id, EstadoPedido novoEstado)
    {
        var entity = await _db.PedidosEspeciais.FindAsync(id);
        if (entity is null) return null;

        if (novoEstado < entity.Estado)
            throw new InvalidOperationException("Nao e possivel retroceder o estado do pedido.");

        entity.Estado = novoEstado;
        entity.DataAtualizacaoEstado = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await GetByIdAsync(id);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _db.PedidosEspeciais.FindAsync(id);
        if (entity is null) return false;

        _db.PedidosEspeciais.Remove(entity);
        await _db.SaveChangesAsync();
        return true;
    }

    private static PedidoEspecialResponse ToResponse(PedidoEspecial p) => new()
    {
        Id = p.Id,
        PublicacaoId = p.PublicacaoId,
        PublicacaoNome = p.Publicacao?.Nome,
        DescricaoLivre = p.DescricaoLivre,
        Publicador = p.Publicador,
        Estado = p.Estado,
        DataPedido = p.DataPedido,
        DataAtualizacaoEstado = p.DataAtualizacaoEstado
    };
}