using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PedidosEspeciaisController : ControllerBase
{
    private readonly PedidoEspecialService _service;

    public PedidosEspeciaisController(PedidoEspecialService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<PedidoEspecialResponse>>> GetAll(
        [FromQuery] EstadoPedido? estado,
        [FromQuery] Guid? publicacaoId)
        => Ok(await _service.GetAllAsync(estado, publicacaoId));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<PedidoEspecialResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<PedidoEspecialResponse>> Create([FromBody] PedidoEspecialRequest request)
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

    [HttpPut("{id:guid}/estado")]
    public async Task<ActionResult<PedidoEspecialResponse>> UpdateEstado(Guid id, [FromBody] EstadoPedido estado)
    {
        try
        {
            var result = await _service.UpdateEstadoAsync(id, estado);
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
        var deleted = await _service.DeleteAsync(id);
        return deleted ? NoContent() : NotFound();
    }
}