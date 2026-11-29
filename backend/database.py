import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "chamados.db"


def get_conexao():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_conexao() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS chamados (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                titulo TEXT NOT NULL,
                descricao TEXT NOT NULL,
                prioridade TEXT NOT NULL CHECK(prioridade IN ('baixa', 'media', 'alta')),
                status TEXT NOT NULL CHECK(status IN ('ABERTO', 'EM_ANDAMENTO', 'RESOLVIDO')),
                criado_em TEXT NOT NULL
            )
            """
        )
        conn.commit()