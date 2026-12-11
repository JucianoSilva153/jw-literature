using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PainelController : ControllerBase
{
    private readonly PainelService _service;

    public PainelController(PainelService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<PainelResponse>> Get()
        => Ok(await _service.GetAsync());
}
