using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using JwLiterature.Api.Data;
using JwLiterature.Api.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var connectionString = BuildConnectionString(builder.Configuration);

// Fora de desenvolvimento nao ha senha por omissao: sem ela a API recusa-se a iniciar.
if (!builder.Environment.IsDevelopment())
    DbInitializer.RequireAdminPassword(builder.Configuration);

builder.Services.AddDbContext<JwLiteratureDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "jw-literature";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorization();

// Trava quem tenta adivinhar a senha: 10 tentativas por minuto e por endereco.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

// Guardar as chaves das sessoes evita que cada deploy obrigue todos a entrar de novo.
var keysDirectory = builder.Configuration["DataProtection:Directory"];
if (!string.IsNullOrWhiteSpace(keysDirectory))
    builder.Services.AddDataProtection()
        .SetApplicationName("jw-literature")
        .PersistKeysToFileSystem(new DirectoryInfo(keysDirectory));

builder.Services.AddScoped<PublicacaoService>();
builder.Services.AddScoped<CongregacaoService>();
builder.Services.AddScoped<MovimentoService>();
builder.Services.AddScoped<StockService>();
builder.Services.AddScoped<PedidoService>();
builder.Services.AddScoped<PedidoRecorrenteService>();
builder.Services.AddScoped<PainelService>();
builder.Services.AddScoped<ContagemFisicaService>();
builder.Services.AddScoped<RelatorioMensalService>();
builder.Services.AddScoped<CategoriaService>();
builder.Services.AddScoped<IdiomaService>();
builder.Services.AddScoped<FechoMensalService>();
builder.Services.AddScoped<RemessaService>();
builder.Services.AddScoped<EntregaService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<UserService>();
builder.Services.AddScoped<BackupService>();

var backupSection = builder.Configuration.GetSection("Backup");
builder.Services.Configure<BackupOptions>(backupSection);
builder.Services.AddHostedService<BackupHostedService>();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseCors(policy =>
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Usado pelo Docker e pelo deploy: so responde 200 se a base de dados estiver acessivel.
app.MapGet("/health", async (JwLiteratureDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));

app.MapFallback("/api/{**path}", () => Results.NotFound());
app.MapFallbackToFile("index.html");

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<JwLiteratureDbContext>();
    db.Database.MigrateAsync().GetAwaiter().GetResult();
    DbInitializer.Seed(app.Configuration, db);
}

app.Run();

static string BuildConnectionString(IConfiguration config)
{
    var cs = config.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(cs))
        cs = Environment.GetEnvironmentVariable("DATABASE_URL");

    if (string.IsNullOrWhiteSpace(cs))
        throw new InvalidOperationException(
            "Connection string 'DefaultConnection' (ou a variavel de ambiente DATABASE_URL) nao esta configurada.");

    if (cs.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
        cs.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
    {
        var uri = new Uri(cs);
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
            Database = uri.AbsolutePath.TrimStart('/'),
            SslMode = SslMode.Require
        };
        return builder.ConnectionString;
    }

    return cs;
}
