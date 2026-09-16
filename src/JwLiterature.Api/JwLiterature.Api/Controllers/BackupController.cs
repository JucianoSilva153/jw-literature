using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class BackupController : ControllerBase
{
    private readonly BackupService _service;

    public BackupController(BackupService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<List<BackupItemDto>>> GetAll()
        => Ok(await _service.ListBackupsAsync());

    [HttpPost]
    public async Task<ActionResult<BackupItemDto>> Create()
        => Ok(await _service.CreateBackupAsync("manual"));

    [HttpGet("{id}/download")]
    public ActionResult Download(string id, [FromQuery] bool physical = false)
    {
        var bytes = _service.ReadFile(id, physical);
        if (bytes is null)
            return NotFound();

        var filename = physical
            ? (Path.GetFileName(_service.ResolvePhysicalPath(id)) ?? $"{id}.db")
            : (Path.GetFileName(_service.ResolveJsonPath(id)) ?? $"{id}.json");
        var contentType = physical ? "application/vnd.sqlite3" : "application/json";
        return File(bytes, contentType, filename);
    }

    [HttpGet("export")]
    public async Task<ActionResult> Export()
    {
        var bytes = await _service.ExportJsonAsync();
        var filename = $"export_{DateTime.UtcNow:yyyyMMdd-HHmmss}.json";
        return File(bytes, "application/json", filename);
    }

    [HttpPost("restore/preview")]
    public async Task<ActionResult<RestorePreviewDto>> Preview([FromBody] RawBackupRequest body)
    {
        try
        {
            var bytes = Convert.FromBase64String(body.Data ?? "");
            return Ok(await _service.PreviewAsync(bytes));
        }
        catch (FormatException)
        {
            return BadRequest(new { error = "Backup em formato inválido (esperava-se base64)." });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("restore")]
    public async Task<ActionResult<RestoreResultDto>> Restore([FromBody] RawBackupRequest body)
    {
        try
        {
            var bytes = Convert.FromBase64String(body.Data ?? "");
            return Ok(await _service.RestoreAsync(bytes));
        }
        catch (FormatException)
        {
            return BadRequest(new { error = "Backup em formato inválido (esperava-se base64)." });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id)
        => await _service.DeleteAsync(id) ? NoContent() : NotFound();
}

public class RawBackupRequest
{
    public string? Data { get; set; }
}