using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PedidosController : ControllerBase
{
    private readonly PedidoService _service;

    public PedidosController(PedidoService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<PedidoResponse>>> GetAll(
        [FromQuery] EstadoPedido? estado,
        [FromQuery] Guid? idiomaId,
        [FromQuery] TipoPedido? tipo,
        [FromQuery] string? texto,
        [FromQuery] bool incluirCancelados = true)
        => Ok(await _service.GetAllAsync(estado, idiomaId, tipo, texto, incluirCancelados));

    [HttpGet("sugestoes")]
    [AllowAnonymous]
    public async Task<ActionResult<List<SugestaoPedidoResponse>>> GetSugestoes([FromQuery] Guid idiomaId)
    {
        try
        {
            return Ok(await _service.GetSugestoesAsync(idiomaId));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<PedidoResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<PedidoResponse>> Create([FromBody] PedidoRequest request)
    {
        try
        {
            var result = await _service.CreateAsync(request);
            return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<PedidoResponse>> Update(Guid id, [FromBody] PedidoRequest request)
    {
        try
        {
            var result = await _service.UpdateAsync(id, request);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/enviado")]
    public async Task<ActionResult<PedidoResponse>> MarcarEnviado(Guid id, [FromBody] EnviarPedidoRequest request)
    {
        try
        {
            var result = await _service.MarcarEnviadoAsync(id, request.DataEnvioJW);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/receber")]
    public async Task<ActionResult<PedidoResponse>> Receber(Guid id, [FromBody] ReceberPedidoRequest request)
    {
        try
        {
            var result = await _service.ReceberAsync(id, request.QuantidadeRecebida, request.DataRececao);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/cancelar")]
    public async Task<ActionResult<PedidoResponse>> Cancelar(Guid id, [FromBody] CancelarRequest request)
    {
        try
        {
            var result = await _service.CancelarAsync(id, request.Motivo);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }
}
