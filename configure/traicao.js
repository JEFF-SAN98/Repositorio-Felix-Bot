// configure/traicao.js
const pendenciasTraicao = new Map();

/**
 * Registra um novo pedido de traição
 */
function criarPendenciaTraicao(idChat, autor, alvo, traido) {
    pendenciasTraicao.set(idChat, {
        autor,     // Quem puxou o comando (solteiro)
        alvo,      // Quem foi convidado pra trair (casado)
        traido,    // O cônjuge do alvo
        fase: 'AGUARDANDO_RESPOSTA_ALVO' // 'AGUARDANDO_RESPOSTA_ALVO' ou 'AGUARDANDO_DECISAO_DIVORCIO'
    });
}

/**
 * Obtém a pendência ativa do chat
 */
function obterPendenciaTraicao(idChat) {
    return pendenciasTraicao.get(idChat);
}

/**
 * Atualiza a fase da pendência
 */
function atualizarFaseTraicao(idChat, novaFase) {
    const pendencia = pendenciasTraicao.get(idChat);
    if (pendencia) {
        pendencia.fase = novaFase;
        pendenciasTraicao.set(idChat, pendencia);
    }
}

/**
 * Limpa a pendência do chat
 */
function limparPendenciaTraicao(idChat) {
    pendenciasTraicao.delete(idChat);
}

module.exports = {
    criarPendenciaTraicao,
    obterPendenciaTraicao,
    atualizarFaseTraicao,
    limparPendenciaTraicao
};