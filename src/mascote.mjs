/* Mega Predictor: mascote interativo */
const identity = document.querySelector(".identity");
const picture = identity?.querySelector("picture");
if (picture && !identity.querySelector(".mascote-trigger")) {
    const image = picture.querySelector("img");
    const label = identity.querySelector("h1")?.parentElement;
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "mascote-trigger";
    trigger.setAttribute("aria-label", "Jacaré: exibir seis números aleatórios");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.title = "Clique no jacaré";
    picture.before(trigger);
    trigger.append(picture);
    const feed = document.createElement("span");
    feed.className = "mascote-feed";
    feed.setAttribute("aria-hidden", "true");
    trigger.append(feed);

    const fmt = n => String(n).padStart(2, "0");
    // Sorteio uniforme e sem reposição; não utiliza qualquer dado histórico.
    function randomInt(max) {
        const limit = 0x100000000 - (0x100000000 % max);
        const value = new Uint32Array(1);
        do { crypto.getRandomValues(value); } while (value[0] >= limit);
        return value[0] % max;
    }
    function shuffle60() {
        const pool = Array.from({length: 60}, (_, i) => i + 1);
        for (let i = pool.length - 1; i > 0; i--) {
            const j = randomInt(i + 1);
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        return pool;
    }
    let fila = shuffle60();
    function nextFeed() {
        if (!fila.length) fila = shuffle60();
        feed.textContent = fmt(fila.pop());
    }
    nextFeed();
    feed.addEventListener("animationiteration", nextFeed);

    // Recalcula a trajetória sem alterar as dimensões do cabeçalho.
    // O GIF original é quadrado e contém margem transparente acima/abaixo.
    function locateMouth() {
        if (!image || !image.naturalWidth || !label) return;
        const b = trigger.getBoundingClientRect();
        const img = image.getBoundingClientRect();
        const title = label.getBoundingClientRect();
        const current = image.currentSrc || image.src;
        const isAvatar = /avatar/i.test(current);
        const isWide = image.naturalWidth > 1.35 * image.naturalHeight;
        const fx = isAvatar ? .11 : isWide ? .055 : .065;
        const fy = isAvatar ? .43 : isWide ? .31 : .435;
        const x = img.left - b.left + img.width * fx;
        const y = img.top - b.top + img.height * fy;
        const w = feed.getBoundingClientRect().width || 10;
        const start = title.right - b.left + w / 2 + 1;
        const travel = Math.max(2, Math.min(28, x - start));
        feed.style.setProperty("--boca-x", x + "px");
        feed.style.setProperty("--boca-y", y + "px");
        feed.style.setProperty("--trajeto", travel + "px");
    }
    image?.addEventListener("load", locateMouth);
    window.addEventListener("resize", locateMouth);
    if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(locateMouth);
        observer.observe(trigger);
        if (label) observer.observe(label);
    }
    document.fonts?.ready.then(locateMouth);
    locateMouth();

    const popup = document.createElement("dialog");
    popup.className = "mascote-dialog";
    popup.setAttribute("aria-labelledby", "mascote-popup-title");
    popup.setAttribute("aria-describedby", "mascote-aviso");
    popup.innerHTML = `
        <h2 id="mascote-popup-title">Seus números da sorte agora</h2>
        <div class="mascote-dezenas" aria-label="Seis números escolhidos ao acaso"></div>
        <p class="mascote-aviso" id="mascote-aviso">Uma brincadeira aleatória, sem previsão de resultados ou aumento das chances de ganhar.</p>
        <form method="dialog"><button type="submit" autofocus>Fechar</button></form>
    `;
    document.body.append(popup);
    trigger.addEventListener("click", () => {
        const numbers = shuffle60().slice(0, 6).sort((a, b) => a - b);
        const balls = numbers.map(n => {
            const ball = document.createElement("span");
            ball.textContent = fmt(n);
            return ball;
        });
        popup.querySelector(".mascote-dezenas").replaceChildren(...balls);
        if (!popup.open) popup.showModal();
    });
    popup.addEventListener("click", e => {
        if (e.target !== popup) return;
        const r = popup.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right ||
            e.clientY < r.top || e.clientY > r.bottom) popup.close();
    });
}
