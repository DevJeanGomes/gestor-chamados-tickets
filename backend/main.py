from datetime import datetime
from typing import Literal, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.database import get_conexao, init_db

app = FastAPI(title="Gestor de Chamados API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()


class ChamadoCreate(BaseModel):
    titulo: str = Field(..., min_length=3, max_length=100)
    descricao: str = Field(..., min_length=3, max_length=300)
    prioridade: Literal["baixa", "media", "alta"] = "media"


class ChamadoStatusUpdate(BaseModel):
    status: Literal["ABERTO", "EM_ANDAMENTO", "RESOLVIDO"]


@app.get("/chamados")
def listar_chamados(status: Optional[Literal["ABERTO", "EM_ANDAMENTO", "RESOLVIDO"]] = Query(default=None)):
    query = "SELECT id, titulo, descricao, prioridade, status, criado_em FROM chamados"
    params = []

    if status:
        query += " WHERE status = ?"
        params.append(status)

    query += " ORDER BY id DESC"

    with get_conexao() as conn:
        rows = conn.execute(query, params).fetchall()
        itens = [dict(r) for r in rows]

        todos = conn.execute("SELECT status FROM chamados").fetchall()
        contadores = {
            "ABERTO": sum(1 for r in todos if r["status"] == "ABERTO"),
            "EM_ANDAMENTO": sum(1 for r in todos if r["status"] == "EM_ANDAMENTO"),
            "RESOLVIDO": sum(1 for r in todos if r["status"] == "RESOLVIDO"),
        }

    return {"itens": itens, "contadores": contadores}


@app.post("/chamados", status_code=201)
def criar_chamado(payload: ChamadoCreate):
    agora = datetime.now().strftime("%d/%m/%Y %H:%M")
    with get_conexao() as conn:
        cursor = conn.execute(
            """
            INSERT INTO chamados (titulo, descricao, prioridade, status, criado_em)
            VALUES (?, ?, ?, 'ABERTO', ?)
            """,
            (payload.titulo.strip(), payload.descricao.strip(), payload.prioridade, agora),
        )
        conn.commit()
        novo_id = cursor.lastrowid
        row = conn.execute(
            "SELECT id, titulo, descricao, prioridade, status, criado_em FROM chamados WHERE id = ?",
            (novo_id,),
        ).fetchone()
    return dict(row)


@app.patch("/chamados/{chamado_id}/status")
def atualizar_status(chamado_id: int, payload: ChamadoStatusUpdate):
    with get_conexao() as conn:
        cursor = conn.execute(
            "UPDATE chamados SET status = ? WHERE id = ?",
            (payload.status, chamado_id),
        )
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Chamado não encontrado")
        row = conn.execute(
            "SELECT id, titulo, descricao, prioridade, status, criado_em FROM chamados WHERE id = ?",
            (chamado_id,),
        ).fetchone()
    return dict(row)


@app.delete("/chamados/{chamado_id}", status_code=204)
def remover_chamado(chamado_id: int):
    with get_conexao() as conn:
        cursor = conn.execute("DELETE FROM chamados WHERE id = ?", (chamado_id,))
        conn.commit()
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Chamado não encontrado")