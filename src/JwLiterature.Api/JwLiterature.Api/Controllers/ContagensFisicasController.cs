using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ContagensFisicasController : ControllerBase
{
    private readonly ContagemFisicaService _service;

    public ContagensFisicasController(ContagemFisicaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<ContagemFisicaResponse>>> GetAll(
        [FromQuery] Guid? congregacaoId,
        [FromQuery] Guid? publicacaoId,
        [FromQuery] DateTime? de,
        [FromQuery] DateTime? ate)
        => Ok(await _service.GetAllAsync(congregacaoId, publicacaoId, de, ate));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ContagemFisicaResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ContagemFisicaResponse>> Create([FromBody] ContagemFisicaRequest request)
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

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var deleted = await _service.DeleteAsync(id);
        return deleted ? NoContent() : NotFound();
    }
}