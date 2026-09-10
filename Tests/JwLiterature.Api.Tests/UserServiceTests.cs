using JwLiterature.Api.Dtos;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class UserServiceTests
{
    [Fact]
    public async Task Auth_ValidaCredenciaisCorretas_EContraAsErradas()
    {
        using var db = new TestDb();
        var userService = new UserService(db.Db);
        var authService = new AuthService(db.Db);

        await userService.CreateAsync(new CreateUserRequest { Username = "joana", Password = "segredo123" });

        var user = await authService.FindByCredentialsAsync("joana", "segredo123");
        Assert.NotNull(user);
        Assert.Equal("joana", user.Username);

        Assert.Null(await authService.FindByCredentialsAsync("joana", "errada"));
        Assert.Null(await authService.FindByCredentialsAsync("naoexiste", "segredo123"));
    }

    [Fact]
    public async Task Create_UsernameDuplicado_Throws()
    {
        using var db = new TestDb();
        var service = new UserService(db.Db);

        await service.CreateAsync(new CreateUserRequest { Username = "joana", Password = "segredo123" });

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new CreateUserRequest { Username = "joana", Password = "outra123" }));
    }

    [Fact]
    public async Task Create_SenhaCurta_Throws()
    {
        using var db = new TestDb();
        var service = new UserService(db.Db);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CreateAsync(new CreateUserRequest { Username = "joana", Password = "123" }));
    }

    [Fact]
    public async Task Delete_UltimoUtilizador_Throws()
    {
        using var db = new TestDb();
        var service = new UserService(db.Db);

        var user = await service.CreateAsync(new CreateUserRequest { Username = "joana", Password = "segredo123" });

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DeleteAsync(user.Id, user.Id));
    }
}