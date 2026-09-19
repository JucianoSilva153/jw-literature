using JwLiterature.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace JwLiterature.Api.Data;

public class JwLiteratureDbContext : DbContext
{
    public JwLiteratureDbContext(DbContextOptions<JwLiteratureDbContext> options)
        : base(options)
    {
    }

    public DbSet<Publicacao> Publicacoes => Set<Publicacao>();
    public DbSet<Congregacao> Congregacoes => Set<Congregacao>();
    public DbSet<Movimento> Movimentos => Set<Movimento>();
    public DbSet<PedidoEspecial> PedidosEspeciais => Set<PedidoEspecial>();
    public DbSet<Assinatura> Assinaturas => Set<Assinatura>();
    public DbSet<ContagemFisica> ContagensFisicas => Set<ContagemFisica>();
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Categoria>(e =>
        {
            e.HasIndex(c => c.Nome).IsUnique();
            e.Property(c => c.Nome).IsRequired().HasMaxLength(100);
        });

        modelBuilder.Entity<Publicacao>(e =>
        {
            e.HasIndex(p => p.Codigo).IsUnique().HasFilter("\"Codigo\" IS NOT NULL");
            e.Property(p => p.Nome).IsRequired().HasMaxLength(200);
            e.Property(p => p.Idioma).IsRequired().HasMaxLength(50);
            e.Property(p => p.Codigo).HasMaxLength(50);

            e.HasOne(p => p.Categoria)
             .WithMany()
             .HasForeignKey(p => p.CategoriaId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Congregacao>(e =>
        {
            e.Property(c => c.Nome).IsRequired().HasMaxLength(200);
        });

        modelBuilder.Entity<Movimento>(e =>
        {
            e.Property(m => m.Quantidade).IsRequired();
            e.Property(m => m.Publicador).HasMaxLength(200);
            e.Property(m => m.Observacoes).HasMaxLength(500);

            e.HasOne(m => m.Publicacao)
             .WithMany(p => p.Movimentos)
             .HasForeignKey(m => m.PublicacaoId);

            e.HasOne(m => m.Congregacao)
             .WithMany(c => c.Movimentos)
             .HasForeignKey(m => m.CongregacaoId);
        });

        modelBuilder.Entity<PedidoEspecial>(e =>
        {
            e.Property(pe => pe.Publicador).IsRequired().HasMaxLength(200);
            e.Property(pe => pe.DescricaoLivre).HasMaxLength(500);

            e.HasOne(pe => pe.Publicacao)
             .WithMany(p => p.PedidosEspeciais)
             .HasForeignKey(pe => pe.PublicacaoId);
        });

        modelBuilder.Entity<Assinatura>(e =>
        {
            e.Property(a => a.Quantidade).IsRequired();
            e.HasIndex(a => a.PublicacaoId).IsUnique();

            e.HasOne(a => a.Publicacao)
             .WithMany(p => p.Assinaturas)
             .HasForeignKey(a => a.PublicacaoId);
        });

        modelBuilder.Entity<ContagemFisica>(e =>
        {
            e.HasOne(cf => cf.Publicacao)
             .WithMany(p => p.ContagensFisicas)
             .HasForeignKey(cf => cf.PublicacaoId);
        });

        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(u => u.Username).IsUnique();
            e.Property(u => u.Username).IsRequired().HasMaxLength(50);
            e.Property(u => u.PasswordHash).IsRequired();
        });

        // O Postgres usa "timestamp with time zone", que exige DateTime com Kind=Utc.
        // As datas vindas do UI sao "date-only" (Kind=Unspecified), por isso normalizamos
        // todos os DateTime para UTC (tratando Unspecified como UTC).
        var utcDateTime = new ValueConverter<DateTime, DateTime>(
            v => v.Kind == DateTimeKind.Utc ? v : DateTime.SpecifyKind(v, DateTimeKind.Utc),
            v => v.Kind == DateTimeKind.Utc ? v : DateTime.SpecifyKind(v, DateTimeKind.Utc));

        var utcNullableDateTime = new ValueConverter<DateTime?, DateTime?>(
            v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v,
            v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);

        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entityType.GetProperties())
            {
                if (property.ClrType == typeof(DateTime))
                    property.SetValueConverter(utcDateTime);
                else if (property.ClrType == typeof(DateTime?))
                    property.SetValueConverter(utcNullableDateTime);
            }
        }
    }
}
