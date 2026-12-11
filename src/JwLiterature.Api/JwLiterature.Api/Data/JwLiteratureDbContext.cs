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
    public DbSet<Pedido> Pedidos => Set<Pedido>();
    public DbSet<PedidoRecorrente> PedidosRecorrentes => Set<PedidoRecorrente>();
    public DbSet<ContagemFisica> ContagensFisicas => Set<ContagemFisica>();
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<Idioma> Idiomas => Set<Idioma>();
    public DbSet<FechoMensal> FechosMensais => Set<FechoMensal>();
    public DbSet<FechoMensalItem> FechosMensaisItens => Set<FechoMensalItem>();
    public DbSet<Remessa> Remessas => Set<Remessa>();
    public DbSet<RemessaItem> RemessasItens => Set<RemessaItem>();
    public DbSet<Entrega> Entregas => Set<Entrega>();
    public DbSet<EntregaItem> EntregasItens => Set<EntregaItem>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Categoria>(e =>
        {
            e.HasIndex(c => c.Nome).IsUnique();
            e.Property(c => c.Nome).IsRequired().HasMaxLength(100);
        });

        modelBuilder.Entity<Idioma>(e =>
        {
            e.HasIndex(i => i.Codigo).IsUnique();
            e.Property(i => i.Codigo).IsRequired().HasMaxLength(20);
            e.Property(i => i.Nome).IsRequired().HasMaxLength(100);
        });

        modelBuilder.Entity<Publicacao>(e =>
        {
            e.HasIndex(p => p.Codigo).IsUnique().HasFilter("\"Codigo\" IS NOT NULL");
            e.HasIndex(p => new { p.IdiomaId, p.Ativo });
            e.Property(p => p.Nome).IsRequired().HasMaxLength(200);
            e.Property(p => p.Idioma).IsRequired().HasMaxLength(50);
            e.Property(p => p.Codigo).HasMaxLength(50);
            e.Property(p => p.Simbolo).HasMaxLength(50);
            e.Property(p => p.Edicao).HasMaxLength(50);

            e.HasOne(p => p.IdiomaRef)
             .WithMany()
             .HasForeignKey(p => p.IdiomaId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(p => p.Categoria)
             .WithMany()
             .HasForeignKey(p => p.CategoriaId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Congregacao>(e =>
        {
            e.Property(c => c.Nome).IsRequired().HasMaxLength(200);
            e.Property(c => c.Contacto).HasMaxLength(200);
            e.Property(c => c.EnderecoEntrega).HasMaxLength(500);
            e.Property(c => c.Observacoes).HasMaxLength(500);
            e.HasIndex(c => c.Ativa);
        });

        modelBuilder.Entity<Movimento>(e =>
        {
            e.Property(m => m.Quantidade).IsRequired();
            e.Property(m => m.Publicador).HasMaxLength(200);
            e.Property(m => m.Observacoes).HasMaxLength(500);
            e.Property(m => m.CanceladoMotivo).HasMaxLength(500);
            e.Property(m => m.CriadoPor).HasMaxLength(50);

            e.HasIndex(m => new { m.PublicacaoId, m.Data });
            e.HasIndex(m => new { m.CongregacaoId, m.Data });
            e.HasIndex(m => m.CanceladoEm);
            e.HasIndex(m => m.RemessaId);
            e.HasIndex(m => m.EntregaId);

            e.HasOne(m => m.Remessa)
             .WithMany()
             .HasForeignKey(m => m.RemessaId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(m => m.Entrega)
             .WithMany()
             .HasForeignKey(m => m.EntregaId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(m => m.Publicacao)
             .WithMany(p => p.Movimentos)
             .HasForeignKey(m => m.PublicacaoId);

            e.HasOne(m => m.Congregacao)
             .WithMany(c => c.Movimentos)
             .HasForeignKey(m => m.CongregacaoId);
        });

        modelBuilder.Entity<Pedido>(e =>
        {
            e.Property(p => p.DescricaoLivre).HasMaxLength(500);
            e.Property(p => p.Solicitante).HasMaxLength(200);
            e.Property(p => p.Observacoes).HasMaxLength(500);
            e.Property(p => p.CriadoPor).HasMaxLength(50);
            e.Property(p => p.CanceladoMotivo).HasMaxLength(500);

            e.HasIndex(p => new { p.Estado, p.Data });
            e.HasIndex(p => new { p.PublicacaoId, p.Data });
            e.HasIndex(p => p.RecorrenteId);
            e.HasIndex(p => p.CanceladoEm);

            e.HasOne(p => p.Publicacao)
             .WithMany()
             .HasForeignKey(p => p.PublicacaoId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(p => p.Idioma)
             .WithMany()
             .HasForeignKey(p => p.IdiomaId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne(p => p.Recorrente)
             .WithMany()
             .HasForeignKey(p => p.RecorrenteId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<PedidoRecorrente>(e =>
        {
            e.Property(p => p.Edicao).HasMaxLength(50);
            e.Property(p => p.Observacoes).HasMaxLength(500);

            e.HasIndex(p => new { p.PublicacaoId, p.IdiomaId, p.Formato }).IsUnique();
            e.HasIndex(p => new { p.Ativo, p.ProximoPedido });

            e.HasOne(p => p.Publicacao)
             .WithMany()
             .HasForeignKey(p => p.PublicacaoId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(p => p.Idioma)
             .WithMany()
             .HasForeignKey(p => p.IdiomaId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ContagemFisica>(e =>
        {
            e.HasOne(cf => cf.Publicacao)
             .WithMany(p => p.ContagensFisicas)
             .HasForeignKey(cf => cf.PublicacaoId);
        });

        modelBuilder.Entity<FechoMensal>(e =>
        {
            e.HasIndex(f => new { f.Ano, f.Mes, f.IdiomaId }).IsUnique();
            e.Property(f => f.Observacoes).HasMaxLength(1000);
            e.Property(f => f.CriadoPor).HasMaxLength(50);
            e.Property(f => f.CanceladoMotivo).HasMaxLength(500);

            e.HasOne(f => f.Idioma)
             .WithMany()
             .HasForeignKey(f => f.IdiomaId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasMany(f => f.Itens)
             .WithOne(i => i.FechoMensal)
             .HasForeignKey(i => i.FechoMensalId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<FechoMensalItem>(e =>
        {
            e.HasIndex(i => new { i.FechoMensalId, i.PublicacaoId }).IsUnique();
            e.Property(i => i.Observacoes).HasMaxLength(500);

            e.HasOne(i => i.Publicacao)
             .WithMany()
             .HasForeignKey(i => i.PublicacaoId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Remessa>(e =>
        {
            e.HasIndex(r => r.Numero).IsUnique();
            e.Property(r => r.Numero).IsRequired().HasMaxLength(50);
            e.Property(r => r.MensagemBetel).HasMaxLength(1000);
            e.Property(r => r.Observacoes).HasMaxLength(1000);
            e.Property(r => r.CriadoPor).HasMaxLength(50);
            e.Property(r => r.CanceladoMotivo).HasMaxLength(500);
            e.HasIndex(r => new { r.Estado, r.DataEnvio });

            e.HasOne(r => r.Congregacao)
             .WithMany()
             .HasForeignKey(r => r.CongregacaoId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(r => r.Idioma)
             .WithMany()
             .HasForeignKey(r => r.IdiomaId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasMany(r => r.Itens)
             .WithOne(i => i.Remessa)
             .HasForeignKey(i => i.RemessaId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RemessaItem>(e =>
        {
            e.HasIndex(i => new { i.RemessaId, i.PublicacaoId }).IsUnique();
            e.Property(i => i.Observacao).HasMaxLength(500);
            e.Property(i => i.ResolvidaNota).HasMaxLength(500);

            e.HasOne(i => i.Publicacao)
             .WithMany()
             .HasForeignKey(i => i.PublicacaoId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Entrega>(e =>
        {
            e.Property(e2 => e2.EntreguePor).HasMaxLength(200);
            e.Property(e2 => e2.Observacoes).HasMaxLength(500);
            e.Property(e2 => e2.CriadoPor).HasMaxLength(50);
            e.Property(e2 => e2.CanceladoMotivo).HasMaxLength(500);
            e.HasIndex(e2 => new { e2.CongregacaoId, e2.Data });
            e.HasIndex(e2 => e2.CanceladoEm);

            e.HasOne(e2 => e2.Congregacao)
             .WithMany()
             .HasForeignKey(e2 => e2.CongregacaoId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasMany(e2 => e2.Itens)
             .WithOne(i => i.Entrega)
             .HasForeignKey(i => i.EntregaId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<EntregaItem>(e =>
        {
            e.HasIndex(i => new { i.EntregaId, i.PublicacaoId }).IsUnique();

            e.HasOne(i => i.Publicacao)
             .WithMany()
             .HasForeignKey(i => i.PublicacaoId)
             .OnDelete(DeleteBehavior.Restrict);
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
