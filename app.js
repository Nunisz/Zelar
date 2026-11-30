(() => {
    "use strict";
    const M = window.Zelar, view = document.querySelector("#view"), modal = document.querySelector("#modal");
    const content = document.querySelector("#modal-content"), note = document.querySelector("#notice");
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
    const code = n => "#" + String(n).padStart(4, "0");
    const date = (s, time = false) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(new Date(s));
    const initials = name => name.split(" ").map(n => n[0]).slice(0, 2).join("");
    const profileLabel = p => p === "sindico" ? "Síndica" : "Morador" + (p === "lara" ? "a" : "");
    const icons = {
        plus: "M12 5v14M5 12h14", list: "M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1", clock: "M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", check: "m5 12 4 4 10-10", search: "m16 16 5 5M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0"
    };

    function icon(id) {
        return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'
            + icons[id] + '"/></svg>';
    }
    const house = '<svg class="architecture" aria-hidden="true" viewBox="0 0 330 210" fill="none" stroke="currentColor" stroke-width="1.4"><g transform="translate(5,6)"><path d="M-10 206 92 174l67 24 92-30 85 21M24 193V96l48-23 48 18v87M24 96l46 17 50-22m-50 22v69M87 82V44l64-29 62 24v123l-62 28-31-11m31 11V68L87 44m64 24 62-29m-1 41 36-16 45 18v94m-81-93 36 14 45-15m-45 15v83M15 199l12 4 64-21m65 20 91-28 63 14"/><g stroke-width="2"><path d="m37 111 21 8m-21 9 21 8m-21 9 21 8m-21 10 21 8m22-50 24-11m-24 27 24-11m-24 27 24-11m-24 27 24-11m61-84 32-14m-32 31 32-14m-32 31 32-14m-32 31 32-14m-32 31 32-14m-32 31 32-14m67-27 15-6m-15 23 15-6m-15 23 15-6"/></g><path d="M10 186q-17-15-6-28 7-9 14 0 10 13-8 28v16m293-29q-15-12-6-25 5-7 10-1 9 12-4 26v9"/></g></svg>';
    const opt = (v, label = v, selected = "") => '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
    const badge = j => '<span class="status s' + M.statuses.indexOf(j.status) + '">' + esc(j.status) + '</span>';
    const input = (label, name, max, value = "", req = true) => '<label class="field">'
        + label + '<input name="' + name + '" maxlength="' + max + '" value="' + esc(value) + '"'
        + (req ? ' required' : '') + '></label>';
    const areaText = (label, name, max = 600) => '<label class="field">' + label + '<textarea name="' + name + '" maxlength="' + max + '" required></textarea></label>';
    const select = (label, name, opts) => '<label class="field">' + label + '<select name="' + name + '" required>' + opts + '</select></label>';
    const actions = label => '<p class="error" role="alert"></p><div class="actions"><button class="primary" type="submit">' + label + '</button></div>';
    let profile = "lara", query = "", filter = "", noticeTimer;
    try {
        const s = sessionStorage.getItem("zelar-perfil");
        if (Object.hasOwn(M.people, s))
            profile = s;
    }
    catch {
    }

    function accessible(t) {
        return t && (profile === "sindico" || t.owner === profile);
    }

    function route() {
        return activeRoute || "inicio";
    }

    function notify(s) {
        clearTimeout(noticeTimer);
        note.textContent = s;
        noticeTimer = setTimeout(() => {
            note.textContent = "";
        }, 4800);
    }
    let activeRoute = "inicio";

    function go(s) {
        activeRoute = s;
        render();
        document.querySelector("#principal").focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }

    function pageTitle(v) {
        document.title = v + " | Zelar";
    }

    function showModal(title, body) {
        document.querySelector("#modal-title").textContent = title;
        content.innerHTML = body;
        if (!modal.open)
            modal.showModal();
    }
    document.querySelector("#close-modal").onclick = () => modal.close();
    modal.addEventListener("close", () => {
        if (route().startsWith("chamado/")) render();
    });
    modal.addEventListener("click", e => {
        if (e.target === modal) {
            const r = modal.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
                modal.close();
        }
    });

    function profileDialog() {
        const perfis = Object.entries(M.people).map(([id, nome]) => `
          <button type="button" class="role-item ${id === profile ? "active" : ""}" data-profile="${id}">
            <span class="avatar">${initials(nome)}</span>
            <span><strong>${esc(nome)}</strong><small>${profileLabel(id)}</small></span>
            ${id === profile ? "<em>Em uso</em>" : ""}
          </button>`).join("");
        showModal("Trocar perfil", perfis);
    }
    document.querySelector("#profile").onclick = profileDialog;
    document.querySelector(".brand").onclick = e => {
        e.preventDefault();
        go("inicio");
    };

    function listData(s) {
        const q = query.toLocaleLowerCase("pt-BR").trim();
        return s.tickets.filter(accessible).filter(t => !filter || M.job(s, t).status === filter).filter(t => !q || [code(t.id), t.title, t.spot, t.area, t.category].join(" ").toLocaleLowerCase("pt-BR").includes(q)).sort((a, b) => b.created.localeCompare(a.created) || b.id - a.id);
    }

    function drawList(state) {
        const lista = listData(state);
        const results = document.querySelector("#results");
        if (!lista.length) {
            const msg = filter || query.trim() ? "Nenhum chamado encontrado com estes filtros." : "Nenhum chamado registrado.";
            results.innerHTML = `<p class="empty">${msg}</p>`;
            return;
        }
        results.innerHTML = lista.map(protocolo => `
      <button class="line" type="button" data-ticket="${protocolo.id}">
        <span><small>${code(protocolo.id)} · ${esc(protocolo.area)}</small><strong class="row-title">${esc(protocolo.title)}</strong></span>
        <span class="mid">${date(protocolo.created, true)}</span>
        ${badge(M.job(state, protocolo))}
        <span class="end" aria-hidden="true">›</span>
      </button>`).join("");
    }

    function dashboard(state) {
        const admin = profile === "sindico";
        const protocolos = state.tickets.filter(accessible);
        const ids = new Set(protocolos.map(p => p.job));
        const reparos = state.jobs.filter(r => ids.has(r.id));
        const concluidos = reparos.filter(r => r.status === "Concluído").length;
        const totais = [
            ["Protocolos", protocolos.length, "list"],
            ["Em aberto", reparos.length - concluidos, "clock"],
            ["Serviços concluídos", concluidos, "check"]
        ];
        const atalho = admin
            ? `<button class="primary" data-action="review">${icon("list")}Ver pendências</button>`
            : `<button class="primary" data-action="new">${icon("plus")}Abrir chamado</button>`;
        const situacoes = M.statuses.map(s => opt(s, s, filter)).join("");
        pageTitle(admin ? "Painel da administração" : "Meus chamados");
        view.innerHTML = `
      <section class="hero">
        <div class="inner">
          <span class="place">Residencial Ipê</span>
          <h1>${admin ? "Gestão da manutenção" : "Manutenção do condomínio"}</h1>
          <p>${admin ? "Organize os reparos e dê retorno aos moradores." : "Registre um problema nas áreas comuns e acompanhe o reparo."}</p>
          ${atalho}
        </div>
        ${house}
      </section>
      <div class="stats">
        ${totais.map(([nome, valor, desenho]) => `<div class="stat"><span>${nome}</span><strong>${valor}</strong><i>${icon(desenho)}</i></div>`).join("")}
      </div>
      <section class="panel" id="lista">
        <div class="section-title"><h2>${admin ? "Chamados do condomínio" : "Meus chamados"}</h2></div>
        <div class="tools">
          <label class="search">
            ${icon("search")}<input type="search" id="find" value="${esc(query)}" aria-label="Buscar chamados" placeholder="Buscar por protocolo, título ou local">
          </label>
          <select id="filter" aria-label="Filtrar por situação">${opt("", "Todas as situações", filter)}${situacoes}</select>
        </div>
        <div id="results" class="list"></div>
      </section>
      <p class="demo-note">Os chamados ficam salvos neste navegador.</p>`;
        drawList(state);
        document.querySelector("#find").oninput = e => {
            query = e.target.value;
            drawList(M.read());
        };
        document.querySelector("#filter").onchange = e => {
            filter = e.target.value;
            drawList(M.read());
        };
    }

    function newTicket() {
        pageTitle("Abrir chamado");
        if (profile === "sindico") {
            go("inicio");
            return;
        }
        const areas = opt("", "Selecione a área") + M.areas.map(x => opt(x)).join("");
        const categorias = opt("", "Selecione a categoria") + M.categories.map(x => opt(x)).join("");
        view.innerHTML = `<div class="single">
          <button class="back" data-action="home">‹ Voltar aos chamados</button>
          <div class="page-title"><h1>Abrir chamado</h1><p>Onde fica o defeito e o que precisa de conserto?</p></div>
          <form class="panel" data-form="create">
            ${input("Título do chamado", "title", 80)}
            <div class="fields">${select("Área comum", "area", areas)}${select("Categoria", "category", categorias)}</div>
            ${input("Ponto de referência", "spot", 100)}
            <label class="field" for="descricao">Descrição do problema
              <textarea id="descricao" name="description" maxlength="900" aria-describedby="exemplo-descricao" required></textarea>
            </label>
            <p id="exemplo-descricao" class="hint dica-campo">Ex.: a torneira do tanque continua pingando depois de fechada.</p>
            <label class="field">Foto (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" name="file">
              <span class="hint">JPG, PNG ou WebP, até 5 MB.</span>
            </label>
            ${actions("Registrar chamado")}
          </form>
        </div>`;
    }

    function detail(state, id) {
        const protocolo = M.ticket(state, id);
        if (!accessible(protocolo)) {
            view.innerHTML = '<section class="panel"><h2>Protocolo indisponível neste perfil</h2><button class="back" data-action="home">Voltar aos chamados</button></section>';
            return;
        }
        const reparo = M.job(state, protocolo);
        const admin = profile === "sindico";
        const concluido = reparo.status === "Concluído";
        const vinculados = state.tickets.filter(item => item.job === reparo.id);
        const detalhes = [
            ["Área comum", protocolo.area], ["Ponto de referência", protocolo.spot],
            ["Categoria", protocolo.category], ["Prioridade", reparo.priority],
            ["Responsável", reparo.tech || "A definir"], ["Previsão", reparo.eta || "A definir"]
        ];
        const botoes = [];
        if (admin) {
            if (!concluido) {
                botoes.push('<button class="primary" data-action="update">Atualizar atendimento</button>');
                botoes.push('<button class="secondary" data-action="link">Vincular outro protocolo</button>');
            }
            if (vinculados.length > 1)
                botoes.push('<button class="secondary" data-action="unlink">Separar este protocolo</button>');
            const remover = concluido ? "Apagar protocolo" : "Remover chamado";
            botoes.push(`<button type="button" class="secondary danger" data-action="delete">${remover}</button>`);
        }
        else {
            botoes.push('<button class="secondary" data-action="note">Acrescentar informação</button>');
            if (concluido)
                botoes.push('<button class="primary" data-action="reopen">Informar que o problema continua</button>');
        }
        let grupo = "";
        if (vinculados.length > 1) {
            const links = admin
                ? '<div class="linklist">' + vinculados.map(p => `<button class="chip" data-ticket="${p.id}">${code(p.id)}</button>`).join("") + '</div>'
                : '<p class="hint">Seu protocolo acompanha o mesmo reparo de outro relato.</p>';
            grupo = `<div class="notes"><h3>Atendimento compartilhado</h3>${links}</div>`;
        }
        const notas = protocolo.contact.map(n => `<p><small>${date(n.at, true)}</small><br>${esc(n.text)}</p>`).join("");
        const eventos = reparo.events.slice().reverse().map(evento => `
      <li>
        <strong>${esc(evento.state)}</strong><small>${date(evento.at, true)}</small>
        <p class="long">${esc(evento.text)}</p>
      </li>`).join("");
        pageTitle(code(protocolo.id) + " " + protocolo.title);
        view.innerHTML = `
      <button class="back" data-action="home">‹ Voltar aos chamados</button>
      <div class="detail-top">
        <span class="sub">Protocolo ${code(protocolo.id)} · ${date(protocolo.created, true)}</span>
        <h1>${esc(protocolo.title)}</h1>${badge(reparo)}
      </div>
      <div class="columns">
        <div>
          <section class="panel">
            <h2>Detalhes do chamado</h2>
            <dl class="meta">${detalhes.map(([nome, valor]) => `<div><dt>${nome}</dt><dd>${esc(valor)}</dd></div>`).join("")}</dl>
            <h3>Relato de ${esc(M.people[protocolo.owner])}</h3>
            <p class="long">${esc(protocolo.description)}</p>
            ${protocolo.photo ? `<img class="photo" alt="Foto anexada ao relato" src="${esc(protocolo.photo)}">` : ""}
            ${notas ? `<div class="notes"><h3>Informações do solicitante</h3>${notas}</div>` : ""}
          </section>
          <section class="panel">
            <h2>Histórico do reparo</h2>
            <ol class="timeline">${eventos}</ol>
          </section>
        </div>
        <section class="panel">
          <h2>${admin ? "Gestão do atendimento" : "Acompanhamento"}</h2>
          <p class="hint">${admin ? "Registre as providências que os moradores poderão consultar." : "Consulte o histórico ou complemente seu relato."}</p>
          <div class="action-stack">${botoes.join("")}</div>
          ${grupo}
        </section>
      </div>`;
    }

    function showAction(action, s, t) {
        if (!accessible(t)) {
            render();
            return;
        }
        const j = M.job(s, t);
        const next = {
            "Aberto": ["Aberto", "Em análise"], "Em análise": ["Em análise", "Em atendimento"], "Em atendimento": ["Em atendimento", "Em análise", "Concluído"], "Concluído": []
        };
        let body = "", title = "", submit = "";
        if (action === "delete") {
            if (profile !== "sindico") return;
            const { compartilhado, revisao } = M.detalhesRemocao(s, t);
            const efeito = compartilhado ? "Os outros protocolos vinculados manterão o histórico do reparo."
                : "O histórico deste reparo também será apagado.";
            const verbo = j.status === "Concluído" ? "Apagar protocolo" : "Remover chamado";
            showModal(verbo + " " + code(t.id) + "?", `
              <form data-form="delete">
                <input type="hidden" name="id" value="${t.id}">
                <input type="hidden" name="revisao" value="${esc(revisao)}">
                <p><strong>${code(t.id)} · ${esc(t.title)}</strong> (${esc(j.status)}) será removido definitivamente. ${efeito}</p>
                <p class="error" role="alert"></p>
                <div class="actions">
                  <button type="button" class="secondary" data-action="cancel">Cancelar</button>
                  <button type="submit" class="primary danger-fill">Confirmar exclusão</button>
                </div>
              </form>`);
            content.querySelector('[data-action="cancel"]').focus();
            return;
        }
        if (action === "update") {
            title = "Atualizar atendimento";
            submit = "Salvar atualização";
            body = '<div class="fields">' + select("Situação", "status", next[j.status].map(x => opt(x, x, j.status)).join(""))
                + select("Prioridade", "priority", M.priorities.map(x => opt(x, x, j.priority)).join(""))
                + '</div>' + input("Responsável pelo serviço", "tech", 85, j.tech, false) + input("Previsão de atendimento", "eta", 80, j.eta, false)
                + areaText("Providência para os moradores", "text");
        }
        else if (action === "link") {
            title = "Vincular outro protocolo";
            const others = s.tickets.filter(v => v.job !== j.id && v.area === t.area && M.job(s, v).status !== "Concluído");
            if (!others.length) {
                showModal(title, '<p class="hint">Não há outro protocolo em aberto nesta área para vincular.</p>');
                return;
            }
            body = '<p class="hint">O protocolo escolhido passará a acompanhar o reparo de '
                + code(t.id) + '. Confira o ponto de referência antes de confirmar.</p>' + select("Protocolo da mesma área", "other", opt("", "Escolha um protocolo")
                + others.map(v => opt(String(v.id), code(v.id) + " · " + v.title + " · " + v.spot)).join(""))
                + areaText("Motivo do vínculo", "text", 400);
            submit = "Confirmar vínculo";
        }
        else {
            const data = { note: ["Acrescentar informação", "Observação para a administração", "Salvar informação"], reopen: ["Solicitar reabertura", "O que continua acontecendo?", "Reabrir atendimento"], unlink: ["Separar este protocolo", "Por que este relato precisa de outro atendimento?", "Separar protocolo"] }[action];
            if (!data)
                return;
            [title, , submit] = data;
            body = areaText(data[1], "text", action === "unlink" ? 400 : 600);
        }
        showModal(title, '<form data-form="' + action + '"><input type="hidden" name="id" value="' + t.id + '">' + body + actions(submit) + '</form>');
    }

    async function makePhoto(f) {
        if (!f || !f.size)
            return "";
        if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 5 * 1024 * 1024)
            throw Error("Use uma imagem JPG, PNG ou WebP de até 5 MB.");
        const url = URL.createObjectURL(f);
        try {
            const im = new Image();
            im.src = url;
            await im.decode();
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, 650 / Math.max(im.width, im.height));
            canvas.width = Math.max(1, Math.round(im.width * scale));
            canvas.height = Math.max(1, Math.round(im.height * scale));
            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
            const img = canvas.toDataURL("image/jpeg", .62);
            if (img.length > 240000)
                throw Error();
            return img;
        }
        catch {
            throw Error("Não foi possível processar essa foto. Escolha outra ou envie sem anexo.");
        }
        finally {
            URL.revokeObjectURL(url);
        }
    }

    function render() {
        const name = M.people[profile];
        document.querySelector("#profile").innerHTML = '<span class="avatar">' + initials(name)
            + '</span><span><strong>' + esc(name) + '</strong><small>' + profileLabel(profile) + ' · Trocar perfil</small></span><span class="chev"></span>';
        try {
            const s = M.read(), r = activeRoute || route();
            if (r === "novo")
                newTicket();
            else if (/^chamado\/\d+$/.test(r))
                detail(s, r.split("/")[1]);
            else
                dashboard(s);
            if (M.isTemporary() && document.querySelector(".demo-note"))
                document.querySelector(".demo-note").textContent = "O armazenamento está bloqueado. Os chamados ficam disponíveis até você fechar ou recarregar a página.";
        }
        catch {
            view.innerHTML = '<section class="panel"><h2>Armazenamento indisponível</h2><p>Permita o armazenamento de dados deste site no navegador e recarregue a página.</p></section>';
        }
    }
    document.addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b)
            return;
        if (b.dataset.profile) {
            profile = b.dataset.profile;
            try {
                sessionStorage.setItem("zelar-perfil", profile);
            }
            catch {
            }
            filter = "";
            query = "";
            modal.close();
            go("inicio");
            return;
        }
        if (b.dataset.ticket) {
            go("chamado/" + b.dataset.ticket);
            return;
        }
        const a = b.dataset.action;
        if (!a)
            return;
        if (a === "cancel") {
            modal.close();
            return;
        }
        if (a === "home") {
            go("inicio");
            return;
        }
        if (a === "new") {
            go("novo");
            return;
        }
        if (a === "review") {
            filter = "Aberto";
            query = "";
            render();
            document.querySelector("#lista").scrollIntoView({ block: "center" });
            return;
        }
        const s = M.read();
        showAction(a, s, M.ticket(s, route().split("/")[1]));
    });
    document.addEventListener("submit", async (e) => {
        const f = e.target.closest("form[data-form]");
        if (!f)
            return;
        e.preventDefault();
        const submit = f.querySelector('[type="submit"]');
        if (submit.disabled)
            return;
        const err = f.querySelector(".error");
        err.textContent = "";
        submit.disabled = true;
        const perfilDoEnvio = profile;
        try {
            const data = Object.fromEntries(new FormData(f)), action = f.dataset.form;
            if (action === "create") {
                data.photo = await makePhoto(data.file);
                delete data.file;
                if (!f.isConnected || profile !== perfilDoEnvio) return;
            }
            const id = await M.mutate(perfilDoEnvio, action, data);
            if (!f.isConnected || profile !== perfilDoEnvio) return;
            if (modal.open)
                modal.close();
            if (action === "delete") {
                go("inicio");
                notify("Protocolo " + code(id) + " apagado.");
            }
            else {
                go("chamado/" + id);
                notify(action === "create" ? "Chamado " + code(id) + " registrado." : "Alteração registrada no protocolo " + code(id) + ".");
            }
        }
        catch (x) {
            err.textContent = x.message || "Não foi possível salvar a alteração.";
            if (x.protocoloExistente) {
                const ver = document.createElement("button");
                ver.type = "button";
                ver.className = "chip";
                ver.dataset.ticket = x.protocoloExistente;
                ver.textContent = "Ver protocolo " + code(x.protocoloExistente);
                err.append(document.createElement("br"), ver);
            }
            submit.disabled = false;
        }
    });
    window.addEventListener("storage", e => {
        if (e.key === M.key && !modal.open && route() !== "novo")
            render();
    });
    M.initialize().then(render, render);
})();
