using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class FechosController : ControllerBase
{
    private readonly FechoMensalService _service;

    public FechosController(FechoMensalService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<FechoMensalResumoResponse>>> GetResumo(
        [FromQuery] int ano,
        [FromQuery] int mes)
    {
        try
        {
            return Ok(await _service.GetResumoAsync(ano, mes));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<FechoMensalResponse>> GetById(Guid id)
    {
        var result = await _service.GetAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<FechoMensalResponse>> Create([FromBody] CriarFechoRequest request)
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

    [HttpPost("{id:guid}/recalcular")]
    public async Task<ActionResult<FechoMensalResponse>> Recalcular(Guid id)
    {
        try
        {
            var result = await _service.RecalcularAsync(id);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPut("{id:guid}/itens/{itemId:guid}")]
    public async Task<ActionResult<FechoMensalResponse>> AtualizarItem(
        Guid id,
        Guid itemId,
        [FromBody] FechoMensalItemUpdateRequest request)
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

    [HttpPost("{id:guid}/pronto")]
    public async Task<ActionResult<FechoMensalResponse>> MarcarPronto(Guid id)
    {
        try
        {
            var result = await _service.MarcarProntoAsync(id);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/enviar")]
    public async Task<ActionResult<FechoMensalResponse>> Enviar(Guid id, [FromBody] EnviarFechoRequest request)
    {
        try
        {
            var result = await _service.EnviarAsync(id, request.DataEnvio);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/reabrir")]
    public async Task<ActionResult<FechoMensalResponse>> Reabrir(Guid id, [FromBody] ReabrirFechoRequest request)
    {
        try
        {
            var result = await _service.ReabrirAsync(id, request.Motivo);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Cancelar(Guid id, [FromBody] CancelarRequest request)
    {
        try
        {
            var deleted = await _service.CancelarAsync(id, request.Motivo);
            return deleted ? NoContent() : NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }
}
