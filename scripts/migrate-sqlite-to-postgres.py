#!/usr/bin/env python3
"""
Migra os dados de uma base SQLite (EF Core) para um Postgres (Neon/Render/etc.).

Uso:
  DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" \
  SQLITE_PATH="/source/jwliterature.db" \
  python migrate-sqlite-to-postgres.py

Requisitos:
  - O schema no Postgres ja deve existir (correr as migrations EF antes).
  - pip install psycopg2-binary

O script:
  - le cada tabela do SQLite (na ordem das FKs);
  - converte Guid(TEXT)->uuid, DateTime(TEXT)->timestamptz, bool(INTEGER)->boolean;
  - insere no Postgres com ON CONFLICT DO NOTHING (idempotente);
  - no fim, compara as contagens origem/destino por tabela.
"""

import datetime
import os
import re
import sqlite3
import sys

import psycopg2

SQLITE_PATH = os.environ.get("SQLITE_PATH", "/source/jwliterature.db")
DATABASE_URL = os.environ.get("DATABASE_URL")
RESET_TARGET = os.environ.get("RESET_TARGET", "").strip().lower() in ("1", "true", "yes", "sim")

# Ordem de insercao que respeita as foreign keys.
TABLES = [
    "Categorias",
    "Publicacoes",
    "Congregacoes",
    "Users",
    "Assinaturas",
    "Movimentos",
    "PedidosEspeciais",
    "ContagensFisicas",
]

DATETIME_RE = re.compile(
    r"^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?$"
)
DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})$")


def parse_datetime(value):
    if value is None:
        return None
    if isinstance(value, datetime.datetime):
        return value.replace(tzinfo=datetime.timezone.utc)

    text = str(value).strip()

    match = DATETIME_RE.match(text)
    if match:
        date_part, time_part, fraction = match.groups()
        # O SQLite guarda ate 7 digitos (ticks); o Python aceita no maximo 6.
        fraction = (fraction or "0")[:6].ljust(6, "0")
        parsed = datetime.datetime.strptime(
            f"{date_part} {time_part}.{fraction}", "%Y-%m-%d %H:%M:%S.%f"
        )
        return parsed.replace(tzinfo=datetime.timezone.utc)

    if DATE_RE.match(text):
        parsed = datetime.datetime.strptime(text, "%Y-%m-%d")
        return parsed.replace(tzinfo=datetime.timezone.utc)

    raise ValueError(f"Data invalida: {value!r}")


def main():
    if not DATABASE_URL:
        print("ERRO: define a variavel de ambiente DATABASE_URL.", file=sys.stderr)
        sys.exit(1)
    if not os.path.exists(SQLITE_PATH):
        print(f"ERRO: SQLite nao encontrado em {SQLITE_PATH}.", file=sys.stderr)
        sys.exit(1)

    src = sqlite3.connect(SQLITE_PATH)
    src.row_factory = sqlite3.Row

    pg = psycopg2.connect(DATABASE_URL)
    pg.autocommit = False
    cur = pg.cursor()

    cur.execute(
        "SELECT table_name, column_name, data_type "
        "FROM information_schema.columns WHERE table_schema = 'public'"
    )
    pg_types = {(t, c): dt for t, c, dt in cur.fetchall()}

    if RESET_TARGET:
        cur.execute(
            'TRUNCATE "ContagensFisicas","PedidosEspeciais","Movimentos","Assinaturas",'
            '"Congregacoes","Publicacoes","Categorias","Users" CASCADE'
        )
        print("Destino limpo (TRUNCATE) antes de inserir.")

    for table in TABLES:
        rows = src.execute(f'SELECT * FROM "{table}"').fetchall()
        if not rows:
            print(f"{table}: 0 linhas (origem)")
            continue

        cols = list(rows[0].keys())
        collist = ",".join(f'"{c}"' for c in cols)
        placeholders = ",".join(["%s"] * len(cols))
        sql = f'INSERT INTO "{table}" ({collist}) VALUES ({placeholders}) ON CONFLICT DO NOTHING'

        payload = []
        for row in rows:
            values = []
            for col in cols:
                value = row[col]
                col_type = pg_types.get((table, col))
                if value is None:
                    values.append(None)
                elif col_type in ("timestamp with time zone", "timestamp without time zone", "date"):
                    values.append(parse_datetime(value))
                elif col_type == "boolean":
                    values.append(bool(value))
                else:
                    values.append(value)
            payload.append(values)

        cur.executemany(sql, payload)
        print(f"{table}: {len(payload)} linhas inseridas")

    pg.commit()

    print("\n--- Verificacao (origem vs destino) ---")
    ok = True
    for table in TABLES:
        src_count = src.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
        cur.execute(f'SELECT COUNT(*) FROM "{table}"')
        dst_count = cur.fetchone()[0]
        status = "OK" if src_count == dst_count else "DIFERENTE"
        if src_count != dst_count:
            ok = False
        print(f"{table}: sqlite={src_count} postgres={dst_count} [{status}]")

    cur.close()
    pg.close()
    src.close()

    if not ok:
        print("\nATENCAO: ha tabelas com contagens diferentes.", file=sys.stderr)
        sys.exit(2)
    print("\nMigracao concluida com sucesso.")


if __name__ == "__main__":
    main()
