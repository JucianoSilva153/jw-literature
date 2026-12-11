using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class MovimentosController : ControllerBase
{
    private readonly MovimentoService _service;

    public MovimentosController(MovimentoService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<MovimentoResponse>>> GetAll(
        [FromQuery] Guid? publicacaoId,
        [FromQuery] TipoMovimento? tipo,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate,
        [FromQuery] bool incluirCancelados = true)
        => Ok(await _service.GetAllAsync(publicacaoId, tipo, de, ate, incluirCancelados));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<MovimentoResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<MovimentoResponse>> Create([FromBody] MovimentoRequest request)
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
    public async Task<ActionResult<MovimentoResponse>> Cancelar(Guid id, [FromBody] CancelarRequest request)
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

    /// <summary>Mantido apenas para devolver 405 a clientes antigos; o histórico não é apagado.</summary>
    [HttpDelete("{id:guid}")]
    public IActionResult Delete(Guid id)
        => StatusCode(StatusCodes.Status405MethodNotAllowed, new
        {
            error = "Movimentos nao podem ser eliminados. Use POST /api/Movimentos/{id}/cancelar."
        });
}
