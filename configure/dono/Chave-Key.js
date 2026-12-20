const axios = require('axios');

// Configurações da sua API
const API_URL = "https://goku-black-api.serveousercontent.com";
// Sua Key gerada no painel
const API_KEY = "GOKU-BLACK-F1260328"; 

async function buscarFilme(nomeFilme) {
  try {
    const resposta = await axios.get(`${API_URL}/api/filmes/buscar`, {
      params: {
        nome: nomeFilme,
        key: API_KEY
      }
    });
    return resposta.data;
  } catch (error) {
    console.error("Erro na consulta da API:", error.response?.data || error.message);
    return null;
  }
}

// Função para utilizar o Media Downloader da API
async function baixarMidia(urlMidia) {
  try {
    const resposta = await axios.get(`${API_URL}/download`, {
      params: {
        url: urlMidia,
        key: API_KEY
      }
    });
    return resposta.data;
  } catch (error) {
    console.error("Erro no Media Downloader:", error.response?.data || error.message);
    return null;
  }
}

module.exports = { buscarFilme, baixarMidia, API_KEY };