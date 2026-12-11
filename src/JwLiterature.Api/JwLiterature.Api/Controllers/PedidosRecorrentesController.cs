using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PedidosRecorrentesController : ControllerBase
{
    private readonly PedidoRecorrenteService _service;

    public PedidosRecorrentesController(PedidoRecorrenteService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<PedidoRecorrenteResponse>>> GetAll([FromQuery] bool incluirInativos = true)
        => Ok(await _service.GetAllAsync(incluirInativos));

    [HttpGet("devidos")]
    [AllowAnonymous]
    public async Task<ActionResult<List<PedidoRecorrenteResponse>>> GetDevidos()
        => Ok(await _service.GetDevidosAsync());

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<PedidoRecorrenteResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<PedidoRecorrenteResponse>> Create([FromBody] PedidoRecorrenteRequest request)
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
    public async Task<ActionResult<PedidoRecorrenteResponse>> Update(Guid id, [FromBody] PedidoRecorrenteRequest request)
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

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        try
        {
            var deleted = await _service.DeleteAsync(id);
            return deleted ? NoContent() : NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("{id:guid}/gerar")]
    public async Task<ActionResult<PedidoResponse>> Gerar(Guid id)
    {
        try
        {
            var result = await _service.GerarPedidoAsync(id);
            return result is null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }
}
