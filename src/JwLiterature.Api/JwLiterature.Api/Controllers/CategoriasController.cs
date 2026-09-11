using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CategoriasController : ControllerBase
{
    private readonly CategoriaService _service;

    public CategoriasController(CategoriaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<CategoriaResponse>>> GetAll()
        => Ok(await _service.GetAllAsync());

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<CategoriaResponse>> GetById(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        return result is null ? NotFound() : Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<CategoriaResponse>> Create([FromBody] CategoriaRequest request)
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
    public async Task<ActionResult<CategoriaResponse>> Update(Guid id, [FromBody] CategoriaRequest request)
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
    public async Task<IActionResult> Delete(Guid id, [FromQuery] bool confirm = false)
    {
        var (deleted, publicationCount, nome) = await _service.DeleteAsync(id, confirm);

        if (!deleted && publicationCount == 0 && string.IsNullOrEmpty(nome))
            return NotFound();

        if (!deleted && publicationCount > 0)
            return Ok(new
            {
                nome,
                publicationCount,
                message = $"Ha {publicationCount} publicacao(oes) associada(s). Ao apagar, ficarao sem categoria."
            });

        return Ok(new
        {
            nome,
            publicationCount,
            message = $"Categoria '{nome}' apagada{(publicationCount > 0 ? $". {publicationCount} publicacao(oes) ficaram sem categoria." : ".")}"
        });
    }
}
