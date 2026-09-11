using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AssinaturasController : ControllerBase
{
    private readonly AssinaturaService _service;

    public AssinaturasController(AssinaturaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<AssinaturaResponse>>> GetAll([FromQuery] Guid? publicacaoId)
        => Ok(await _service.GetAllAsync(publicacaoId));

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<AssinaturaResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<AssinaturaResponse>> Create([FromBody] AssinaturaRequest request)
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
    public async Task<ActionResult<AssinaturaResponse>> Update(Guid id, [FromBody] AssinaturaRequest request)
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
        var deleted = await _service.DeleteAsync(id);
        return deleted ? NoContent() : NotFound();
    }
}