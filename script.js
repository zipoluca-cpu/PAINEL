
/*
 APOEX AI
 CONFIGURAÇÕES FUTURAS:

 GOOGLE_MAPS_API_KEY = chave do Google Maps
 AI_API_URL = endereço do backend seguro da IA

 Nunca coloque a chave Gemini diretamente neste arquivo.
*/

const GOOGLE_MAPS_API_KEY = "";
const AI_API_URL = "";

const arquivos = {
    html: "",
    css: "",
    js: ""
};

let abaAtual = "html";
let mapa = null;
let lugares = [];
let lojaSelecionada = null;

// ELEMENTOS
const prompt = document.getElementById("prompt");
const statusIA = document.getElementById("status");
const codigo = document.getElementById("codigo");

// TROCAR ABAS DO EDITOR
document.querySelectorAll(".tab").forEach(botao => {
    botao.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach(b => {
            b.classList.remove("active");
        });

        botao.classList.add("active");

        abaAtual = botao.dataset.code;

        codigo.textContent = arquivos[abaAtual] ||
            "// Nenhum código gerado ainda.";
    });
});

// GERAR SITE COM IA
document.getElementById("gerar").addEventListener("click", async () => {

    const descricao = prompt.value.trim();
    const tipo = document.getElementById("tipo").value;

    if (!descricao) {
        statusIA.textContent = "Descreva o site primeiro.";
        return;
    }

    if (!AI_API_URL) {
        statusIA.textContent =
            "A interface está pronta! Falta configurar o servidor da IA para gerar códigos automaticamente.";
        return;
    }

    const botao = document.getElementById("gerar");
    botao.disabled = true;
    botao.textContent = "Gerando...";

    try {
        const resposta = await fetch(AI_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: descricao,
                projectType: tipo,
                language: "pt-BR"
            })
        });

        if (!resposta.ok) {
            throw new Error("Erro na conexão com a IA.");
        }

        const dados = await resposta.json();

        if (!dados.html || !dados.css || !dados.js) {
            throw new Error("A IA não retornou os três arquivos.");
        }

        arquivos.html = dados.html;
        arquivos.css = dados.css;
        arquivos.js = dados.js;

        trocarAba("html");

        statusIA.textContent = "Site gerado com sucesso!";

    } catch (erro) {
        statusIA.textContent = erro.message;
    } finally {
        botao.disabled = false;
        botao.textContent = "✦ Gerar código";
    }
});

function trocarAba(nome) {
    abaAtual = nome;

    document.querySelectorAll(".tab").forEach(b => {
        b.classList.toggle("active", b.dataset.code === nome);
    });

    codigo.textContent = arquivos[nome] || "";
}

// COPIAR CÓDIGO
document.getElementById("copiar").addEventListener("click", async () => {

    if (!arquivos[abaAtual]) {
        statusIA.textContent = "Não existe código para copiar.";
        return;
    }

    try {
        await navigator.clipboard.writeText(arquivos[abaAtual]);
        statusIA.textContent = "Código copiado!";
    } catch {
        statusIA.textContent = "Não foi possível copiar automaticamente.";
    }
});

// BAIXAR ARQUIVO
document.getElementById("baixar").addEventListener("click", () => {

    if (!arquivos[abaAtual]) {
        statusIA.textContent = "Gere o código antes de baixar.";
        return;
    }

    const blob = new Blob(
        [arquivos[abaAtual]],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `site.${abaAtual}`;

    link.click();

    URL.revokeObjectURL(url);
});

// CARREGAR GOOGLE MAPS
function carregarGoogleMaps() {

    return new Promise((resolve, reject) => {

        if (window.google?.maps?.importLibrary) {
            resolve();
            return;
        }

        if (!GOOGLE_MAPS_API_KEY) {
            reject(new Error(
                "Configure sua chave do Google Maps no script.js."
            ));
            return;
        }

        const script = document.createElement("script");

        script.src =
            `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&v=weekly`;

        script.async = true;

        script.onload = resolve;

        script.onerror = () => reject(
            new Error("Erro ao carregar o Google Maps.")
        );

        document.head.appendChild(script);
    });
}

// PESQUISAR LOJAS
document.getElementById("pesquisar").addEventListener("click", async () => {

    const categoria = document.getElementById("categoria").value.trim();
    const cidade = document.getElementById("cidade").value.trim();
    const statusMapa = document.getElementById("mapStatus");

    if (!categoria || !cidade) {
        statusMapa.textContent = "Informe a categoria e a cidade.";
        return;
    }

    const botao = document.getElementById("pesquisar");
    botao.disabled = true;
    statusMapa.textContent = "Conectando ao Google Maps...";

    try {
        await carregarGoogleMaps();

        const { Map } = await google.maps.importLibrary("maps");
        const { Place } = await google.maps.importLibrary("places");

        if (!mapa) {
            mapa = new Map(document.getElementById("map"), {
                center: { lat: -14.235, lng: -51.9253 },
                zoom: 4,
                mapTypeControl: false
            });
        }

        const pesquisa = await Place.searchByText({
            textQuery: `${categoria} em ${cidade}, Brasil`,
            fields: [
                "id",
                "displayName",
                "formattedAddress",
                "location",
                "rating",
                "nationalPhoneNumber",
                "googleMapsURI"
            ],
            maxResultCount: 15,
            language: "pt-BR",
            region: "BR"
        });

        lugares = pesquisa.places || [];
        lojaSelecionada = null;

        document.getElementById("criarLoja").disabled = true;

        mostrarLojas(lugares);

        const bounds = new google.maps.LatLngBounds();

        lugares.forEach(loja => {
            if (loja.location) {
                new google.maps.Marker({
                    map: mapa,
                    position: loja.location,
                    title: loja.displayName
                });

                bounds.extend(loja.location);
            }
        });

        if (lugares.length) {
            mapa.fitBounds(bounds);
        }

        statusMapa.textContent =
            `${lugares.length} estabelecimento(s) encontrado(s).`;

    } catch (erro) {
        statusMapa.textContent = erro.message;
    } finally {
        botao.disabled = false;
    }
});

// MOSTRAR RESULTADOS
function mostrarLojas(lista) {

    const resultados = document.getElementById("resultados");
    resultados.innerHTML = "";

    if (!lista.length) {
        resultados.innerHTML =
            '<p class="empty">Nenhuma loja encontrada.</p>';
        return;
    }

    lista.forEach((loja, indice) => {

        const card = document.createElement("div");
        card.className = "business";

        const titulo = document.createElement("h4");
        titulo.textContent = loja.displayName || "Estabelecimento";

        const endereco = document.createElement("p");
        endereco.textContent =
            loja.formattedAddress || "Endereço indisponível";

        const avaliacao = document.createElement("p");
        avaliacao.textContent = loja.rating
            ? `Avaliação: ${loja.rating} estrelas`
            : "Avaliação indisponível";

        const selecionar = document.createElement("button");
        selecionar.textContent = "Selecionar loja";

        selecionar.addEventListener("click", () => {
            lojaSelecionada = loja;
            document.getElementById("criarLoja").disabled = false;
            document.querySelectorAll(".business").forEach(el => {
                el.style.borderColor = "#1d3a56";
            });
            card.style.borderColor = "#39baff";
            document.getElementById("mapStatus").textContent =
                `${loja.displayName} selecionada.`;
        });

        card.append(titulo, endereco, avaliacao, selecionar);

        if (loja.googleMapsURI) {
            const link = document.createElement("a");
            link.href = loja.googleMapsURI;
            link.target = "_blank";
            link.rel = "noopener";
            link.textContent = "Abrir no Google Maps";
            card.appendChild(link);
        }

        resultados.appendChild(card);
    });
}

// CRIAR SITE PARA UMA LOJA
document.getElementById("criarLoja").addEventListener("click", () => {

    if (!lojaSelecionada) return;

    const loja = lojaSelecionada;

    prompt.value =
        `Crie um site profissional para ${loja.displayName}.
Endereço: ${loja.formattedAddress || "Não informado"}.
Telefone: ${loja.nationalPhoneNumber || "Não informado"}.
Avaliação: ${loja.rating || "Não informada"}.
Não invente serviços, preços ou horários. Gere HTML, CSS e JavaScript separados.`;

    document.getElementById("criador").scrollIntoView({
        behavior: "smooth"
    });

    statusIA.textContent =
        "Informações da loja adicionadas. Conecte a IA para gerar o site.";
});
