using System.Reflection;
using JwLiterature.Api.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace JwLiterature.Api.Tests;

public class AutorizacaoTests
{
    [Fact]
    public void So_o_login_pode_ser_usado_sem_sessao()
    {
        var controllers = typeof(AuthController).Assembly.GetTypes()
            .Where(t => typeof(ControllerBase).IsAssignableFrom(t) && t != typeof(AuthController))
            .ToList();

        Assert.NotEmpty(controllers);
        Assert.All(controllers, c => Assert.NotNull(c.GetCustomAttribute<AuthorizeAttribute>()));

        var abertos = controllers
            .SelectMany(c => c.GetMethods())
            .Where(m => m.GetCustomAttribute<AllowAnonymousAttribute>() is not null)
            .Select(m => $"{m.DeclaringType!.Name}.{m.Name}");
        Assert.Empty(abertos);
    }
}
