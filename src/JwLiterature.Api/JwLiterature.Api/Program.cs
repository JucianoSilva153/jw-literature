using JwLiterature.Api.Data;
using JwLiterature.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<JwLiteratureDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddScoped<PublicacaoService>();
builder.Services.AddScoped<CongregacaoService>();
builder.Services.AddScoped<MovimentoService>();
builder.Services.AddScoped<StockService>();
builder.Services.AddScoped<PedidoEspecialService>();
builder.Services.AddScoped<AssinaturaService>();
builder.Services.AddScoped<ContagemFisicaService>();
builder.Services.AddScoped<RelatorioMensalService>();

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseCors(policy =>
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod());
}

app.MapControllers();

app.Run();
