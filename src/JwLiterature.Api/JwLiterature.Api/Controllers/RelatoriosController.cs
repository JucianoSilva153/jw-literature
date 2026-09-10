using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RelatoriosController : ControllerBase
{
    private readonly RelatorioMensalService _service;

    public RelatoriosController(RelatorioMensalService service) => _service = service;

    [HttpGet("mensal")]
    [AllowAnonymous]
    public async Task<ActionResult<RelatorioMensalResponse>> GetMensal([FromQuery] int ano, [FromQuery] int mes)
    {
        if (mes < 1 || mes > 12)
            return BadRequest(new { error = "Mes deve estar entre 1 e 12." });

        return Ok(await _service.GetAsync(ano, mes));
    }
}