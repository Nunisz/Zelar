(function (root) {
    "use strict";
    const key = "zelar-condominio-demo-v1";
    const people = { lara: "Lara Costa", tiago: "Tiago Lima", sindico: "Ana Martins" };
    const areas = ["Lavanderia", "Garagem", "Hall de entrada", "Corredores", "Salão de festas", "Jardim", "Outra área comum"];
    const categories = ["Hidráulica", "Iluminação", "Conservação", "Limpeza", "Equipamentos", "Outros"];
    const statuses = ["Aberto", "Em análise", "Em atendimento", "Concluído"];
    const priorities = ["Normal", "Alta", "Baixa"];
    const limitePorMorador = 3;
    const janelaEmMinutos = 10;
    const janelaDeEnvios = janelaEmMinutos * 60000;
    let volatile = false, memory = null;

    function stored() {
        try {
            return root.localStorage.getItem(key);
        }
        catch {
            volatile = true;
            return memory;
        }
    }

    function persist(state) {
        const raw = JSON.stringify(state);
        if (volatile) {
            memory = raw;
            return;
        }
        try {
            root.localStorage.setItem(key, raw);
        }
        catch (e) {
            if (e.name === "SecurityError") {
                volatile = true;
                memory = raw;
                return;
            }
            throw new Error("Não foi possível salvar. Retire a foto ou libere espaço no navegador.");
        }
    }

    function clean(s, limit) {
        return typeof s === "string" ? s.trim().slice(0, limit) : "";
    }

    function check(condition, message) {
        if (!condition)
            throw new Error(message);
    }

    function seed() {
        return {
            v: 2, next: 1, tickets: [], jobs: [], enviosRecentes: []
        };
    }

    function read(saveMigration = false) {
        const raw = volatile ? memory : stored();
        if (!raw)
            return seed();
        const state = JSON.parse(raw);
        check((state.v === 1 || state.v === 2) && Array.isArray(state.tickets) && Array.isArray(state.jobs), "Não foi possível ler os dados deste navegador.");
        if (state.v === 1) {
            state.tickets = state.tickets.filter(t => t.id < 39 || t.id > 43);
            const activeJobs = new Set(state.tickets.map(t => t.job));
            state.jobs = state.jobs.filter(j => activeJobs.has(j.id));
            if (state.tickets.length === 0 && state.next === 44)
                state.next = 1;
            state.v = 2;
            if (saveMigration)
                persist(state);
        }
        return state;
    }

    function ticket(estado, id) {
        return estado.tickets.find(protocolo => protocolo.id === Number(id));
    }

    function job(estado, protocolo) {
        return estado.jobs.find(atendimento => atendimento.id === protocolo.job);
    }

    function detalhesRemocao(estado, protocolo) {
        const reparo = job(estado, protocolo);
        const compartilhado = estado.tickets.some(p => p.id !== protocolo.id && p.job === reparo.id);
        return { compartilhado, revisao: [reparo.id, reparo.status, compartilhado].join("|") };
    }

    function textField(valor, limite, title) {
        const texto = clean(valor, limite);
        check(texto.length > 0, "Informe " + title + ".");
        return texto;
    }

    function event(atendimento, text) {
        atendimento.events.push({ at: new Date().toISOString(), text, state: atendimento.status });
    }

    function allow(protocolo, perfil) {
        check(protocolo && (perfil === "sindico" || protocolo.owner === perfil), "Este protocolo não está disponível neste perfil.");
    }

    function textoParaComparar(texto) {
        return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    }

    function enviosNaJanela(estado, agora) {
        const envios = estado.enviosRecentes ?? estado.tickets.map(p => ({
            perfil: p.owner, hora: Date.parse(p.created)
        }));
        return envios.filter(e => e.hora > agora - janelaDeEnvios && e.hora <= agora);
    }

    function abrirChamado(estado, perfil, dados) {
        check(perfil !== "sindico", "Abra o chamado com um perfil de morador.");
        const title = textField(dados.title, 80, "um título");
        const spot = textField(dados.spot, 100, "o ponto de referência");
        const description = textField(dados.description, 900, "uma descrição");
        check(areas.includes(dados.area) && categories.includes(dados.category), "Selecione uma área e uma categoria.");

        const titulo = textoParaComparar(title);
        const ponto = textoParaComparar(spot);
        const descricao = textoParaComparar(description);
        check(titulo.replace(/ /g, "").length >= 3 && /\p{L}/u.test(titulo),
            "Identifique o problema no título. Use pelo menos 3 caracteres e inclua uma letra.");
        check(ponto, "Indique um ponto de referência, como o andar ou o número da vaga.");
        check(new Set(descricao.split(" ")).size >= 2 && descricao.replace(/ /g, "").length >= 8 && /\p{L}/u.test(descricao),
            "Descreva o defeito com pelo menos duas palavras diferentes e 8 letras ou números ao todo.");

        const duplicado = estado.tickets.find(p => p.owner === perfil &&
            p.area === dados.area && p.category === dados.category &&
            textoParaComparar(p.title) === titulo && textoParaComparar(p.spot) === ponto &&
            job(estado, p).status !== "Concluído");
        if (duplicado) {
            const erro = new Error("Você já tem um chamado em aberto com esse título, local e categoria. Para acrescentar informações, abra o protocolo existente.");
            erro.protocoloExistente = duplicado.id;
            throw erro;
        }
        const agora = Date.now();
        const recentes = enviosNaJanela(estado, agora);
        const doMorador = recentes.filter(e => e.perfil === perfil).sort((a, b) => b.hora - a.hora);
        if (doMorador.length >= limitePorMorador) {
            const proximoEnvio = doMorador[limitePorMorador - 1].hora + janelaDeEnvios;
            const espera = Math.ceil((proximoEnvio - agora) / 60000);
            throw new Error(`O limite é de ${limitePorMorador} chamados por morador em ${janelaEmMinutos} minutos. Tente novamente em ${espera} min.`);
        }

        const photo = dados.photo || "";
        check(typeof photo === "string" && (!photo || (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo) && photo.length <= 240000)), "A foto não pôde ser armazenada.");
        const id = estado.next++;
        const at = new Date(agora).toISOString();
        estado.tickets.push({
            id, owner: perfil, title, area: dados.area, category: dados.category, spot, description, photo, job: id, created: at, contact: []
        });
        estado.jobs.push({
            id, status: "Aberto", priority: "Normal", tech: "", eta: "",
            events: [{ at, text: "Relato recebido pela administração.", state: "Aberto" }]
        });
        recentes.push({ perfil, hora: agora });
        estado.enviosRecentes = recentes;
        return id;
    }

    function apply(estado, perfil, acao, dados) {
        check(Object.hasOwn(people, perfil), "Escolha um perfil para continuar.");
        if (acao === "create") return abrirChamado(estado, perfil, dados);
        const protocolo = ticket(estado, dados.id);
        allow(protocolo, perfil);
        const atendimento = job(estado, protocolo);
        if (acao === "note") {
            check(perfil !== "sindico", "Use o histórico do atendimento.");
            protocolo.contact.push({ at: new Date().toISOString(), text: textField(dados.text, 600, "a observação") });
            return protocolo.id;
        }
        if (acao === "reopen") {
            check(perfil !== "sindico" && atendimento.status === "Concluído", "Apenas o solicitante pode pedir a reabertura de um chamado concluído.");
            const reason = textField(dados.text, 600, "o motivo da reabertura");
            protocolo.contact.push({ at: new Date().toISOString(), text: reason });
            atendimento.status = "Em análise";
            event(atendimento, "Um solicitante informou que o problema continua. A administração revisará o reparo.");
            return protocolo.id;
        }
        check(perfil === "sindico", "Apenas o síndico pode alterar o atendimento.");
        if (acao === "delete") {
            const { compartilhado, revisao } = detalhesRemocao(estado, protocolo);
            check(dados.revisao === undefined || dados.revisao === revisao,
                "A situação ou o vínculo mudou. Feche esta janela e confira o chamado antes de removê-lo.");
            estado.enviosRecentes = enviosNaJanela(estado, Date.now());
            estado.tickets = estado.tickets.filter(outroProtocolo => outroProtocolo.id !== protocolo.id);
            if (!compartilhado) {
                estado.jobs = estado.jobs.filter(reparo => reparo.id !== atendimento.id);
            }
            return protocolo.id;
        }
        if (acao === "update") {
            check(statuses.includes(dados.status) && priorities.includes(dados.priority), "Selecione uma etapa e uma prioridade válidas.");
            const allowed = {
                "Aberto": ["Aberto", "Em análise"], "Em análise": ["Em análise", "Em atendimento"], "Em atendimento": ["Em atendimento", "Em análise", "Concluído"], "Concluído": ["Concluído"]
            };
            check(allowed[atendimento.status].includes(dados.status), "Esta mudança de etapa não está disponível.");
            check(atendimento.status !== "Concluído", "Este serviço já foi concluído.");
            const note = textField(dados.text, 600, "a providência que os moradores poderão acompanhar");
            const tech = clean(dados.tech, 85), eta = clean(dados.eta, 80);
            if (["Em atendimento", "Concluído"].includes(dados.status))
                check(tech, "Informe o responsável pelo serviço.");
            atendimento.status = dados.status;
            atendimento.priority = dados.priority;
            atendimento.tech = tech;
            atendimento.eta = eta;
            event(atendimento, note);
            return protocolo.id;
        }
        if (acao === "link") {
            const outroProtocolo = ticket(estado, dados.other);
            check(outroProtocolo && protocolo.job !== outroProtocolo.job, "Escolha outro atendimento.");
            const outroAtendimento = job(estado, outroProtocolo);
            check(atendimento.status !== "Concluído" && outroAtendimento.status !== "Concluído", "Selecione dois atendimentos em aberto.");
            check(protocolo.area === outroProtocolo.area, "Os chamados devem ser da mesma área comum.");
            const motivo = textField(dados.text, 400, "o motivo do vínculo");
            for (const linked of estado.tickets.filter(x => x.job === outroAtendimento.id)) {
                linked.job = atendimento.id;
            }
            estado.jobs = estado.jobs.filter(otherJob => otherJob.id !== outroAtendimento.id);
            event(atendimento, "Relatos da mesma ocorrência reunidos. " + motivo);
            return protocolo.id;
        }
        if (acao === "unlink") {
            check(estado.tickets.filter(x => x.job === protocolo.job).length > 1, "Este protocolo já tem atendimento próprio.");
            const motivo = textField(dados.text, 400, "o motivo da separação");
            const newJob = Math.max(estado.next, ...estado.jobs.map(x => x.id)) + 1;
            estado.next = Math.max(estado.next, newJob + 1);
            event(atendimento, "Um protocolo foi separado após revisão da administração.");
            estado.jobs.push({
                id: newJob, status: "Em análise", priority: atendimento.priority, tech: "", eta: "", events: [...atendimento.events.slice(0, -1), { at: new Date().toISOString(), text: "Atendimento separado. " + motivo, state: "Em análise" }]
            });
            protocolo.job = newJob;
            return protocolo.id;
        }
        throw new Error("Ação desconhecida.");
    }

    async function withStateLock(operation) {
        if (!volatile) {
            try {
                if (root.navigator?.locks?.request)
                    return await root.navigator.locks.request(key, operation);
            }
            catch (e) {
                if (e.name !== "SecurityError")
                    throw e;
            }
        }
        return operation();
    }

    function initialize() {
        return withStateLock(() => read(true));
    }

    function mutate(perfil, acao, dados) {
        return withStateLock(() => {
            const state = read();
            const id = apply(state, perfil, acao, dados);
            persist(state);
            return id;
        });
    }
    root.Zelar = {
        initialize, read, mutate, apply, seed, ticket, job, detalhesRemocao, people, areas, categories, statuses, priorities, key, isTemporary: () => volatile
    };
})(typeof window !== "undefined" ? window : globalThis);
