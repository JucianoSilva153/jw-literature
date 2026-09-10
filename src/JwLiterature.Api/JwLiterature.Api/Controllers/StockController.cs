using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StockController : ControllerBase
{
    private readonly StockService _service;

    public StockController(StockService service) => _service = service;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<StockResponse>>> GetAll()
        => Ok(await _service.GetAllStockAsync());

    [HttpGet("{publicacaoId:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<StockResponse>> GetByPublicacao(Guid publicacaoId)
    {
        var result = await _service.GetStockAsync(publicacaoId);
        return result is null ? NotFound() : Ok(result);
    }
}
