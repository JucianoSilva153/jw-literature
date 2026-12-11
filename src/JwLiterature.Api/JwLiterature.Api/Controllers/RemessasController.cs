using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RemessasController : ControllerBase
{
    private readonly RemessaService _service;

    public RemessasController(RemessaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<RemessaResumoResponse>>> GetAll(
        [FromQuery] EstadoRemessa? estado,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate,
        [FromQuery] bool incluirCanceladas = true)
        => Ok(await _service.GetAllAsync(estado, de, ate, incluirCanceladas));

    [HttpGet("divergencias")]
    [AllowAnonymous]
    public async Task<ActionResult<List<DivergenciaResponse>>> GetDivergencias()
        => Ok(await _service.GetDivergenciasAsync());

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<RemessaResponse>> GetById(Guid id)
    {
        var result = await _service.GetAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<RemessaResponse>> Create([FromBody] CriarRemessaRequest request)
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
    public async Task<ActionResult<RemessaResponse>> Update(Guid id, [FromBody] CriarRemessaRequest request)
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

    [HttpPut("{id:guid}/itens/{itemId:guid}")]
    public async Task<ActionResult<RemessaResponse>> AtualizarItem(
        Guid id,
        Guid itemId,
        [FromBody] AtualizarRemessaItemRequest request)
    {
        try
        {
            var result = await _service.AtualizarItemAsync(id, itemId, request);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/receber")]
    public async Task<ActionResult<RemessaResponse>> Receber(Guid id, [FromBody] ReceberRemessaRequest request)
    {
        try
        {
            var result = await _service.ReceberAsync(id, request.DataRececao);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/corrigir-rececao")]
    public async Task<ActionResult<RemessaResponse>> CorrigirRececao(Guid id, [FromBody] CorrigirRececaoRequest request)
    {
        try
        {
            var result = await _service.CorrigirRececaoAsync(id, request.Motivo);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/cancelar")]
    public async Task<ActionResult<RemessaResponse>> Cancelar(Guid id, [FromBody] CancelarRequest request)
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

    [HttpPost("divergencias/{itemId:guid}/resolver")]
    public async Task<ActionResult<RemessaResponse>> ResolverDivergencia(
        Guid itemId,
        [FromBody] ResolverDivergenciaRequest request)
    {
        try
        {
            var result = await _service.ResolverDivergenciaAsync(itemId, request.Nota);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }
}
