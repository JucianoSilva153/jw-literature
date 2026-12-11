using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class EntregasController : ControllerBase
{
    private readonly EntregaService _service;

    public EntregasController(EntregaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<EntregaResumoResponse>>> GetAll(
        [FromQuery] Guid? congregacaoId,
        [FromQuery] SentidoEntrega? sentido,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate,
        [FromQuery] bool incluirCanceladas = true)
        => Ok(await _service.GetAllAsync(congregacaoId, sentido, de, ate, incluirCanceladas));

    [HttpGet("resumo")]
    [AllowAnonymous]
    public async Task<ActionResult<ResumoEntregaResponse>> GetResumo(
        [FromQuery] Guid congregacaoId,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate)
    {
        var result = await _service.GetResumoAsync(congregacaoId, de, ate);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<EntregaResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<EntregaResponse>> Create([FromBody] CriarEntregaRequest request)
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

    [HttpPost("{id:guid}/cancelar")]
    public async Task<ActionResult<EntregaResponse>> Cancelar(Guid id, [FromBody] CancelarRequest request)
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
