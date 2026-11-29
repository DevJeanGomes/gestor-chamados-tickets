const API_URL = "http://127.0.0.1:8000";
const STORAGE_KEY = "gestor_chamados_tickets_v1";

const form = document.getElementById("formChamado");
const lista = document.getElementById("listaChamados");
const modoConexao = document.getElementById("modoConexao");
const botoesFiltro = document.querySelectorAll(".filtro");

const spansContador = document.querySelectorAll(".pill span");
const valoresContador = document.querySelectorAll(".pill strong");

let filtroStatus = "";

function lerLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function salvarLocal(itens) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(itens));
}

function calcularContadores(itens) {
  return {
    ABERTO: itens.filter((i) => i.status === "ABERTO").length,
    EM_ANDAMENTO: itens.filter((i) => i.status === "EM_ANDAMENTO").length,
    RESOLVIDO: itens.filter((i) => i.status === "RESOLVIDO").length,
  };
}

function renderizar(data, online) {
  modoConexao.textContent = online
    ? "API FastAPI + SQLite ativa"
    : "Modo offline • salvo no navegador";

  valoresContador[0].textContent = data.contadores.ABERTO;
  valoresContador[1].textContent = data.contadores.EM_ANDAMENTO;
  valoresContador[2].textContent = data.contadores.RESOLVIDO;

  spansContador[0].textContent = "Abertos";
  spansContador[1].textContent = "Em Andamento";
  spansContador[2].textContent = "Resolvidos";

  lista.innerHTML = "";
  if (data.itens.length === 0) {
    lista.innerHTML = `<li class="ticket"><p class="data">Nenhum chamado encontrado para este filtro.</p></li>`;
    return;
  }

  data.itens.forEach((item) => {
    const li = document.createElement("li");
    li.className = "ticket";

    const selectStatus = document.createElement("select");
    selectStatus.setAttribute("aria-label", "Alterar status do chamado");
    [
      { val: "ABERTO", label: "Aberto" },
      { val: "EM_ANDAMENTO", label: "Em Andamento" },
      { val: "RESOLVIDO", label: "Resolvido" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.val;
      option.textContent = opt.label;
      if (item.status === opt.val) option.selected = true;
      selectStatus.appendChild(option);
    });

    selectStatus.addEventListener("change", async () => {
      const novoStatus = selectStatus.value;
      try {
        const resp = await fetch(`${API_URL}/chamados/${item.id}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: novoStatus }),
        });
        if (!resp.ok) throw new Error();
      } catch {
        const atualizados = lerLocal().map((t) =>
          t.id === item.id ? { ...t, status: novoStatus } : t
        );
        salvarLocal(atualizados);
      }
      carregarChamados();
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-excluir";
    btnDel.textContent = "Excluir";
    btnDel.addEventListener("click", async () => {
      try {
        const resp = await fetch(`${API_URL}/chamados/${item.id}`, { method: "DELETE" });
        if (!resp.ok) throw new Error();
      } catch {
        salvarLocal(lerLocal().filter((t) => t.id !== item.id));
      }
      carregarChamados();
    });

    const labelStatus =
      item.status === "EM_ANDAMENTO"
        ? "Em Andamento"
        : item.status === "RESOLVIDO"
        ? "Resolvido"
        : "Aberto";

    li.innerHTML = `
      <div class="ticket-cabeca">
        <strong>#${item.id} • ${item.titulo}</strong>
        <div class="badges">
          <span class="badge prio-${item.prioridade}">${item.prioridade.toUpperCase()}</span>
          <span class="badge st-${item.status}">${labelStatus}</span>
        </div>
      </div>
      <p>${item.descricao}</p>
      <div class="ticket-base">
        <span class="data">Criado em ${item.criado_em}</span>
        <div class="controles-ticket"></div>
      </div>
    `;

    li.querySelector(".controles-ticket").append(selectStatus, btnDel);
    lista.appendChild(li);
  });
}

async function carregarChamados() {
  const query = filtroStatus ? `?status=${filtroStatus}` : "";
  try {
    const resp = await fetch(`${API_URL}/chamados${query}`);
    if (!resp.ok) throw new Error();
    const data = await resp.json();
    renderizar(data, true);
  } catch {
    const todos = lerLocal();
    const filtrados = filtroStatus ? todos.filter((t) => t.status === filtroStatus) : todos;
    renderizar({ itens: filtrados, contadores: calcularContadores(todos) }, false);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    titulo: document.getElementById("titulo").value.trim(),
    descricao: document.getElementById("descricao").value.trim(),
    prioridade: document.getElementById("prioridade").value,
  };

  try {
    const resp = await fetch(`${API_URL}/chamados`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error();
  } catch {
    const todos = lerLocal();
    const agora = new Date().toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    todos.unshift({
      id: Date.now(),
      ...payload,
      status: "ABERTO",
      criado_em: agora,
    });
    salvarLocal(todos);
  }

  form.reset();
  document.getElementById("prioridade").value = "media";
  carregarChamados();
});

botoesFiltro.forEach((btn) => {
  btn.addEventListener("click", () => {
    filtroStatus = btn.dataset.status;
    botoesFiltro.forEach((b) => b.classList.toggle("ativo", b === btn));
    carregarChamados();
  });
});

carregarChamados();