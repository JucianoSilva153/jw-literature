using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class IdiomasController : ControllerBase
{
    private readonly IdiomaService _service;

    public IdiomasController(IdiomaService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<IdiomaResponse>>> GetAll()
        => Ok(await _service.GetAllAsync());
}
