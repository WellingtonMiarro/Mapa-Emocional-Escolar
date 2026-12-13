// ========================================
// MAPA EMOCIONAL ESCOLAR - JavaScript
// ========================================

// Configuração da API Gemini (Google AI - GRATUITA)
// Obtenha sua chave em: https://makersuite.google.com/app/apikey
const GEMINI_API_KEY = 'SUA_CHAVE_API_AQUI'; // Substituir pela chave real
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

// Estado da aplicação
let currentQuestion = 1;
const totalQuestions = 5;
let surveyData = [];

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    loadStatistics();
    updateMap();
    
    // Event Listeners
    document.getElementById('emotional-survey').addEventListener('submit', handleSurveySubmit);
    document.getElementById('stress-slider').addEventListener('input', updateStressValue);
    
    // Navigation buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.target.dataset.view;
            showView(view);
        });
    });
});

// ========================================
// NAVEGAÇÃO
// ========================================

function showView(viewName) {
    // Atualizar navegação
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-view="${viewName}"]`).classList.add('active');
    
    // Atualizar views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(`${viewName}-view`).classList.add('active');
    
    // Carregar dados específicos da view
    if (viewName === 'map') {
        updateMap();
    } else if (viewName === 'analytics') {
        updateAnalytics();
    }
}

// ========================================
// QUESTIONÁRIO
// ========================================

function nextQuestion() {
    const currentQ = document.querySelector(`.question[data-question="${currentQuestion}"]`);
    const inputs = currentQ.querySelectorAll('input[required]');
    
    // Validar se campos obrigatórios foram preenchidos
    let isValid = true;
    inputs.forEach(input => {
        if (input.type === 'radio') {
            const radioGroup = document.querySelectorAll(`input[name="${input.name}"]`);
            const checked = Array.from(radioGroup).some(radio => radio.checked);
            if (!checked) isValid = false;
        }
    });
    
    if (!isValid) {
        alert('Por favor, responda esta questão antes de continuar.');
        return;
    }
    
    if (currentQuestion < totalQuestions) {
        currentQuestion++;
        updateSurveyUI();
    }
}

function previousQuestion() {
    if (currentQuestion > 1) {
        currentQuestion--;
        updateSurveyUI();
    }
}

function updateSurveyUI() {
    // Atualizar questões
    document.querySelectorAll('.question').forEach(q => {
        q.classList.remove('active');
    });
    document.querySelector(`.question[data-question="${currentQuestion}"]`).classList.add('active');
    
    // Atualizar progresso
    const progress = (currentQuestion / totalQuestions) * 100;
    document.getElementById('survey-progress').style.width = `${progress}%`;
    document.getElementById('current-question').textContent = currentQuestion;
    
    // Atualizar botões
    document.getElementById('prev-btn').disabled = currentQuestion === 1;
    
    if (currentQuestion === totalQuestions) {
        document.getElementById('next-btn').style.display = 'none';
        document.getElementById('submit-btn').style.display = 'block';
    } else {
        document.getElementById('next-btn').style.display = 'block';
        document.getElementById('submit-btn').style.display = 'none';
    }
}

function updateStressValue(e) {
    document.getElementById('stress-value').textContent = e.target.value;
}

function handleSurveySubmit(e) {
    e.preventDefault();
    
    // Coletar dados do formulário
    const formData = new FormData(e.target);
    const response = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        feeling: formData.get('feeling'),
        stress: parseInt(formData.get('stress')),
        environment: formData.get('environment'),
        location: formData.get('location'),
        comments: formData.get('comments') || ''
    };
    
    // Salvar no localStorage
    saveSurveyResponse(response);
    
    // Mostrar mensagem de sucesso
    document.getElementById('emotional-survey').style.display = 'none';
    document.getElementById('survey-success').style.display = 'block';
    
    // Atualizar estatísticas
    loadStatistics();
}

function resetSurvey() {
    currentQuestion = 1;
    document.getElementById('emotional-survey').reset();
    document.getElementById('emotional-survey').style.display = 'block';
    document.getElementById('survey-success').style.display = 'none';
    updateSurveyUI();
}

// ========================================
// ARMAZENAMENTO DE DADOS
// ========================================

function saveSurveyResponse(response) {
    let responses = getSurveyResponses();
    responses.push(response);
    localStorage.setItem('surveyResponses', JSON.stringify(responses));
}

function getSurveyResponses() {
    const data = localStorage.getItem('surveyResponses');
    return data ? JSON.parse(data) : [];
}

// ========================================
// ESTATÍSTICAS
// ========================================

function loadStatistics() {
    const responses = getSurveyResponses();
    const locations = [...new Set(responses.map(r => r.location))];
    
    document.getElementById('total-responses').textContent = responses.length;
    document.getElementById('locations-mapped').textContent = locations.length;
    document.getElementById('ai-insights').textContent = Math.min(responses.length, 10);
}

// ========================================
// MAPA EMOCIONAL
// ========================================

// ========================================
// MAPA EMOCIONAL (SATÉLITE / LEAFLET)
// ========================================

// Coordenadas da E. E. Waldemir Barros da Silva (Rua Palmácia, 1147 - Vila Moreninha II).
// Ajuste fino: use o botão "Ajustar pontos" no mapa para arrastar cada ponto ao local exato.
const SCHOOL_COORDS = [-20.51800, -54.55750];
const SCHOOL_NAME = 'E. E. Waldemir Barros da Silva';
const DEFAULT_ZOOM = 18;

// Posições padrão dos pontos espalhadas ao redor do prédio (serão refinadas pelo usuário)
const DEFAULT_MARKER_POSITIONS = {
    'sala-aula':  [-20.51780, -54.55778],
    'patio':      [-20.51805, -54.55738],
    'biblioteca': [-20.51828, -54.55782],
    'refeitorio': [-20.51785, -54.55718],
    'corredores': [-20.51808, -54.55758],
    'quadra':     [-20.51835, -54.55733]
};

const LOCATION_ICONS = {
    'sala-aula': '🏫',
    'patio': '🌳',
    'biblioteca': '📚',
    'refeitorio': '🍽️',
    'corredores': '🚶',
    'quadra': '⚽'
};

let leafletMap = null;
let emotionMarkers = {};
let schoolCenterMarker = null;
let editMode = false;

function getMarkerPositions() {
    const saved = localStorage.getItem('mapMarkerPositions');
    if (saved) {
        try {
            return { ...DEFAULT_MARKER_POSITIONS, ...JSON.parse(saved) };
        } catch (e) {
            return { ...DEFAULT_MARKER_POSITIONS };
        }
    }
    return { ...DEFAULT_MARKER_POSITIONS };
}

function initEmotionMap() {
    if (leafletMap) return;
    const container = document.getElementById('emotion-map');
    if (!container || typeof L === 'undefined') return;

    leafletMap = L.map('emotion-map', {
        center: SCHOOL_COORDS,
        zoom: DEFAULT_ZOOM,
        scrollWheelZoom: true
    });

    // Camadas de satélite (Esri World Imagery - gratuito, sem chave de API)
    const satelite = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 20, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics' }
    );

    // Rótulos de ruas/locais para sobrepor ao satélite (camada híbrida)
    const rotulos = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 20, attribution: '' }
    );

    const hibrido = L.layerGroup([satelite, rotulos]);

    const ruas = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© OpenStreetMap'
    });

    hibrido.addTo(leafletMap); // padrão: satélite com nomes de ruas

    L.control.layers({
        'Satélite + ruas': hibrido,
        'Satélite puro': satelite,
        'Mapa de ruas': ruas
    }, null, { position: 'topright' }).addTo(leafletMap);

    // Marcador da escola
    schoolCenterMarker = L.marker(SCHOOL_COORDS, {
        icon: L.divIcon({ className: 'school-center-icon', html: '🏫', iconSize: [30, 30] }),
        interactive: true,
        zIndexOffset: 1000
    }).addTo(leafletMap);
    schoolCenterMarker.bindPopup(`<div class="map-popup"><h4>${SCHOOL_NAME}</h4><p>Rua Palmácia, 1147 — Vila Moreninha II, Campo Grande/MS</p></div>`);
}

function buildMarkerIcon(location, color, count) {
    const pulseClass = (color === '#f87171') ? 'pulse' : ''; // pulsa só onde a sobrecarga é maior
    return L.divIcon({
        className: 'emotion-marker',
        html: `
            <div class="emotion-marker-dot ${pulseClass}" style="background:${color};"></div>
            <div class="emotion-marker-label">${LOCATION_ICONS[location] || '📍'} ${getLocationName(location)}</div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -14]
    });
}

function buildPopupHtml(location, stats) {
    if (!stats) {
        return `<div class="map-popup"><h4>${getLocationName(location)}</h4><p>Ainda sem participações neste local.</p></div>`;
    }
    const avgStress = (stats.totalStress / stats.count).toFixed(1);
    const level = calculateEmotionLevel(stats);
    return `
        <div class="map-popup">
            <h4>${LOCATION_ICONS[location] || '📍'} ${getLocationName(location)}</h4>
            <p><strong>${stats.count}</strong> participação(ões)</p>
            <p>Nível médio de estresse: <strong>${avgStress}/10</strong></p>
            <p class="popup-status">${getStatusText(level)}</p>
        </div>
    `;
}

function updateMap() {
    const responses = getSurveyResponses();
    const locationStats = calculateLocationStats(responses);

    // Os cards de detalhes são atualizados sempre, independentemente do mapa
    updateLocationCards(locationStats);

    initEmotionMap();
    if (!leafletMap) return;

    const positions = getMarkerPositions();

    Object.keys(DEFAULT_MARKER_POSITIONS).forEach(location => {
        const stats = locationStats[location];
        const color = stats ? getEmotionColor(calculateEmotionLevel(stats)) : '#94a3b8';
        const count = stats ? stats.count : 0;
        const latlng = positions[location];

        if (!emotionMarkers[location]) {
            const marker = L.marker(latlng, {
                icon: buildMarkerIcon(location, color, count),
                draggable: editMode
            }).addTo(leafletMap);
            emotionMarkers[location] = marker;
        } else {
            emotionMarkers[location].setLatLng(latlng);
            emotionMarkers[location].setIcon(buildMarkerIcon(location, color, count));
        }
        emotionMarkers[location].bindPopup(buildPopupHtml(location, stats));
    });

    // Garante que os tiles renderizem corretamente quando a view passa a ser visível
    setTimeout(() => leafletMap.invalidateSize(), 200);
}

function recenterMap() {
    if (leafletMap) {
        leafletMap.setView(SCHOOL_COORDS, DEFAULT_ZOOM);
    }
}

function toggleEditMode() {
    editMode = !editMode;
    const editBtn = document.getElementById('edit-toggle-btn');
    const saveBtn = document.getElementById('save-positions-btn');
    const resetBtn = document.getElementById('reset-positions-btn');
    const hint = document.getElementById('map-edit-hint');

    Object.values(emotionMarkers).forEach(marker => {
        if (editMode) {
            marker.dragging.enable();
        } else {
            marker.dragging.disable();
        }
    });

    if (editMode) {
        editBtn.textContent = '✖️ Sair do ajuste';
        editBtn.classList.add('btn-primary');
        saveBtn.style.display = 'inline-flex';
        resetBtn.style.display = 'inline-flex';
        hint.style.display = 'block';
    } else {
        editBtn.textContent = '✏️ Ajustar pontos';
        editBtn.classList.remove('btn-primary');
        saveBtn.style.display = 'none';
        resetBtn.style.display = 'none';
        hint.style.display = 'none';
    }
}

function saveMarkerPositions() {
    const positions = {};
    Object.entries(emotionMarkers).forEach(([location, marker]) => {
        const ll = marker.getLatLng();
        positions[location] = [ll.lat, ll.lng];
    });
    localStorage.setItem('mapMarkerPositions', JSON.stringify(positions));
    if (editMode) toggleEditMode();
    alert('Posições dos pontos salvas! Elas ficarão guardadas neste navegador.');
}

function resetMarkerPositions() {
    if (!confirm('Restaurar as posições padrão dos pontos?')) return;
    localStorage.removeItem('mapMarkerPositions');
    const positions = getMarkerPositions();
    Object.entries(emotionMarkers).forEach(([location, marker]) => {
        marker.setLatLng(positions[location]);
    });
    if (editMode) toggleEditMode();
}

function calculateLocationStats(responses) {
    const stats = {};
    
    responses.forEach(response => {
        if (!stats[response.location]) {
            stats[response.location] = {
                count: 0,
                totalStress: 0,
                feelings: {},
                environments: {}
            };
        }
        
        stats[response.location].count++;
        stats[response.location].totalStress += response.stress;
        
        // Contar sentimentos
        if (!stats[response.location].feelings[response.feeling]) {
            stats[response.location].feelings[response.feeling] = 0;
        }
        stats[response.location].feelings[response.feeling]++;
        
        // Contar avaliações do ambiente
        if (!stats[response.location].environments[response.environment]) {
            stats[response.location].environments[response.environment] = 0;
        }
        stats[response.location].environments[response.environment]++;
    });
    
    return stats;
}

function calculateEmotionLevel(stats) {
    const avgStress = stats.totalStress / stats.count;
    
    if (avgStress <= 3) return 'bem-estar';
    if (avgStress <= 6) return 'atencao';
    return 'sobrecarga';
}

function getEmotionColor(level) {
    const colors = {
        'bem-estar': '#4ade80',
        'atencao': '#fbbf24',
        'sobrecarga': '#f87171'
    };
    return colors[level] || '#94a3b8';
}

function getLocationName(location) {
    const names = {
        'sala-aula': 'Sala de Aula',
        'patio': 'Pátio',
        'biblioteca': 'Biblioteca',
        'refeitorio': 'Refeitório',
        'corredores': 'Corredores',
        'quadra': 'Quadra'
    };
    return names[location] || location;
}

function updateLocationCards(locationStats) {
    const container = document.getElementById('location-cards');
    container.innerHTML = '';
    
    Object.entries(locationStats).forEach(([location, stats]) => {
        const avgStress = (stats.totalStress / stats.count).toFixed(1);
        const emotionLevel = calculateEmotionLevel(stats);
        const color = getEmotionColor(emotionLevel);
        
        const card = document.createElement('div');
        card.className = 'info-card';
        card.innerHTML = `
            <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem;">
                <div style="width: 16px; height: 16px; border-radius: 50%; background: ${color};"></div>
                <h3 style="margin: 0;">${getLocationName(location)}</h3>
            </div>
            <p><strong>Participações:</strong> ${stats.count}</p>
            <p><strong>Nível médio de estresse:</strong> ${avgStress}/10</p>
            <p><strong>Status:</strong> ${getStatusText(emotionLevel)}</p>
        `;
        container.appendChild(card);
    });
}

function getStatusText(level) {
    const texts = {
        'bem-estar': '✅ Bem-estar',
        'atencao': '⚠️ Atenção',
        'sobrecarga': '🔴 Sobrecarga emocional'
    };
    return texts[level] || 'Sem dados';
}

// ========================================
// ANÁLISES E GRÁFICOS
// ========================================

let emotionChart, locationChart;

function updateAnalytics() {
    const responses = getSurveyResponses();
    
    if (responses.length === 0) {
        return;
    }
    
    // Gráfico de distribuição emocional
    updateEmotionChart(responses);
    
    // Gráfico por localização
    updateLocationChart(responses);
    
    // Carregar insights da IA
    if (responses.length >= 3) {
        loadAIInsights();
    }
}

function updateEmotionChart(responses) {
    const feelings = {};
    responses.forEach(r => {
        feelings[r.feeling] = (feelings[r.feeling] || 0) + 1;
    });
    
    const ctx = document.getElementById('emotion-chart');
    if (!ctx) return;
    
    if (emotionChart) {
        emotionChart.destroy();
    }
    
    emotionChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(feelings).map(f => getFeelingLabel(f)),
            datasets: [{
                data: Object.values(feelings),
                backgroundColor: [
                    '#4ade80',
                    '#60a5fa',
                    '#a78bfa',
                    '#fbbf24',
                    '#f87171'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

function updateLocationChart(responses) {
    const locationStats = calculateLocationStats(responses);
    const locations = Object.keys(locationStats);
    const avgStress = locations.map(loc => 
        (locationStats[loc].totalStress / locationStats[loc].count).toFixed(1)
    );
    
    const ctx = document.getElementById('location-chart');
    if (!ctx) return;
    
    if (locationChart) {
        locationChart.destroy();
    }
    
    locationChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: locations.map(loc => getLocationName(loc)),
            datasets: [{
                label: 'Nível Médio de Estresse',
                data: avgStress,
                backgroundColor: avgStress.map(stress => {
                    if (stress <= 3) return '#4ade80';
                    if (stress <= 6) return '#fbbf24';
                    return '#f87171';
                })
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 10
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

function getFeelingLabel(feeling) {
    const labels = {
        'muito-bem': 'Muito Bem',
        'bem': 'Bem',
        'neutro': 'Neutro',
        'preocupado': 'Preocupado',
        'sobrecarregado': 'Sobrecarregado'
    };
    return labels[feeling] || feeling;
}

// ========================================
// INTEGRAÇÃO COM IA (GEMINI)
// ========================================

async function generateAIInsights() {
    const btn = document.getElementById('generate-insights-btn');
    const container = document.getElementById('ai-insights-container');
    
    btn.disabled = true;
    btn.textContent = 'Gerando análises...';
    
    container.innerHTML = `
        <div class="insight-loading">
            <div class="spinner"></div>
            <p>Analisando dados com IA...</p>
        </div>
    `;
    
    try {
        await loadAIInsights();
        btn.textContent = 'Gerar Novas Análises';
    } catch (error) {
        console.error('Erro ao gerar insights:', error);
        container.innerHTML = `
            <div class="insight-item">
                <h4>⚠️ Atenção</h4>
                <p>Para usar a análise com IA, você precisa configurar sua chave API do Google Gemini. 
                Obtenha gratuitamente em: <a href="https://makersuite.google.com/app/apikey" target="_blank">Google AI Studio</a></p>
            </div>
        `;
    } finally {
        btn.disabled = false;
    }
}

async function loadAIInsights() {
    const responses = getSurveyResponses();
    
    if (responses.length < 3) {
        document.getElementById('ai-insights-container').innerHTML = `
            <div class="insight-item">
                <h4>📊 Dados Insuficientes</h4>
                <p>Precisamos de pelo menos 3 participações para gerar análises significativas com IA.</p>
            </div>
        `;
        return;
    }
    
    // Preparar dados para análise
    const locationStats = calculateLocationStats(responses);
    const summary = prepareSummaryForAI(responses, locationStats);
    
    // Chamar API Gemini
    try {
        const insights = await callGeminiAPI(summary);
        displayAIInsights(insights);
        generateSuggestions(insights, locationStats);
    } catch (error) {
        console.error('Erro na API:', error);
        displayFallbackInsights(locationStats);
    }
}

function prepareSummaryForAI(responses, locationStats) {
    return {
        totalResponses: responses.length,
        avgStress: (responses.reduce((sum, r) => sum + r.stress, 0) / responses.length).toFixed(1),
        locations: Object.entries(locationStats).map(([loc, stats]) => ({
            location: getLocationName(loc),
            count: stats.count,
            avgStress: (stats.totalStress / stats.count).toFixed(1),
            dominantFeeling: Object.entries(stats.feelings)
                .sort((a, b) => b[1] - a[1])[0][0]
        })),
        timeframe: 'última semana'
    };
}

async function callGeminiAPI(summary) {
    if (GEMINI_API_KEY === 'SUA_CHAVE_API_AQUI') {
        throw new Error('API key não configurada');
    }
    
    const prompt = `
Você é um especialista em psicologia educacional e análise de dados. Analise os seguintes dados sobre o bem-estar emocional em uma escola:

Total de participações: ${summary.totalResponses}
Nível médio de estresse geral: ${summary.avgStress}/10

Dados por localização:
${summary.locations.map(loc => `
- ${loc.location}: ${loc.count} participações, estresse médio ${loc.avgStress}/10, sentimento dominante: ${getFeelingLabel(loc.dominantFeeling)}
`).join('')}

Gere 3 insights importantes e objetivos sobre esses dados, focando em:
1. Padrões emocionais identificados
2. Locais que necessitam atenção
3. Aspectos positivos do ambiente escolar

Seja direto, educativo e construtivo. Cada insight deve ter um título e uma explicação de 2-3 linhas.
Formate a resposta como JSON com estrutura: [{"title": "...", "description": "..."}]
`;

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            contents: [{
                parts: [{
                    text: prompt
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 1000,
            }
        })
    });
    
    if (!response.ok) {
        throw new Error('Erro na API Gemini');
    }
    
    const data = await response.json();
    const text = data.candidates[0].content.parts[0].text;
    
    // Extrair JSON da resposta
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
    }
    
    return [];
}

function displayAIInsights(insights) {
    const container = document.getElementById('ai-insights-container');
    
    if (!insights || insights.length === 0) {
        displayFallbackInsights();
        return;
    }
    
    container.innerHTML = insights.map(insight => `
        <div class="insight-item">
            <h4>💡 ${insight.title}</h4>
            <p>${insight.description}</p>
        </div>
    `).join('');
}

function displayFallbackInsights(locationStats) {
    const container = document.getElementById('ai-insights-container');
    const responses = getSurveyResponses();
    
    if (!locationStats) {
        locationStats = calculateLocationStats(responses);
    }
    
    const avgStress = (responses.reduce((sum, r) => sum + r.stress, 0) / responses.length).toFixed(1);
    
    // Identificar local com maior estresse
    const highestStressLocation = Object.entries(locationStats)
        .sort((a, b) => (b[1].totalStress/b[1].count) - (a[1].totalStress/a[1].count))[0];
    
    // Identificar local com menor estresse
    const lowestStressLocation = Object.entries(locationStats)
        .sort((a, b) => (a[1].totalStress/a[1].count) - (b[1].totalStress/b[1].count))[0];
    
    const insights = [
        {
            title: 'Panorama Geral',
            description: `Com base em ${responses.length} participações, o nível médio de estresse na escola é ${avgStress}/10. ${avgStress <= 5 ? 'Isso indica um ambiente relativamente equilibrado.' : 'Este valor sugere necessidade de atenção ao bem-estar estudantil.'}`
        },
        {
            title: 'Local de Atenção',
            description: `O ${getLocationName(highestStressLocation[0])} apresenta o maior índice de estresse (${(highestStressLocation[1].totalStress/highestStressLocation[1].count).toFixed(1)}/10). Recomenda-se investigar os fatores que podem estar contribuindo para este resultado.`
        },
        {
            title: 'Ambiente Positivo',
            description: `O ${getLocationName(lowestStressLocation[0])} destaca-se positivamente com menor índice de estresse (${(lowestStressLocation[1].totalStress/lowestStressLocation[1].count).toFixed(1)}/10). As práticas deste espaço podem servir de referência.`
        }
    ];
    
    container.innerHTML = insights.map(insight => `
        <div class="insight-item">
            <h4>💡 ${insight.title}</h4>
            <p>${insight.description}</p>
        </div>
    `).join('');
}

function generateSuggestions(insights, locationStats) {
    const container = document.getElementById('suggestions-container');
    
    const suggestions = [
        {
            icon: '🎯',
            text: 'Implementar rodas de conversa semanais sobre saúde mental e bem-estar emocional'
        },
        {
            icon: '🌱',
            text: 'Criar espaços de relaxamento com atividades de mindfulness e respiração'
        },
        {
            icon: '📅',
            text: 'Revisar a distribuição de atividades e prazos para reduzir sobrecarga'
        },
        {
            icon: '🤝',
            text: 'Fortalecer a rede de apoio com psicólogos, orientadores e professores'
        },
        {
            icon: '🎨',
            text: 'Promover atividades artísticas e culturais como válvulas de escape emocional'
        }
    ];
    
    container.innerHTML = suggestions.map(suggestion => `
        <div class="suggestion-item">
            <span class="suggestion-icon">${suggestion.icon}</span>
            <span class="suggestion-text">${suggestion.text}</span>
        </div>
    `).join('');
}

// ========================================
// UTILITÁRIOS
// ========================================

function initializeApp() {
    // Adicionar dados de exemplo se não houver dados
    const responses = getSurveyResponses();
    if (responses.length === 0) {
        addSampleData();
    }
}

function addSampleData() {
    // Dados de exemplo para demonstração
    const sampleResponses = [
        {
            id: Date.now() - 86400000,
            timestamp: new Date(Date.now() - 86400000).toISOString(),
            feeling: 'bem',
            stress: 4,
            environment: 'acolhedor',
            location: 'sala-aula',
            comments: ''
        },
        {
            id: Date.now() - 82800000,
            timestamp: new Date(Date.now() - 82800000).toISOString(),
            feeling: 'neutro',
            stress: 6,
            environment: 'neutro',
            location: 'patio',
            comments: ''
        },
        {
            id: Date.now() - 79200000,
            timestamp: new Date(Date.now() - 79200000).toISOString(),
            feeling: 'muito-bem',
            stress: 2,
            environment: 'muito-acolhedor',
            location: 'biblioteca',
            comments: ''
        }
    ];
    
    localStorage.setItem('surveyResponses', JSON.stringify(sampleResponses));
}

// Exportar dados (para relatórios)
function exportData() {
    const responses = getSurveyResponses();
    const dataStr = JSON.stringify(responses, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `mapa-emocional-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
}

// Limpar todos os dados
function clearAllData() {
    if (confirm('Tem certeza que deseja limpar todos os dados? Esta ação não pode ser desfeita.')) {
        localStorage.removeItem('surveyResponses');
        location.reload();
    }
}

// ========================================
// CONSOLE INFO
// ========================================

console.log('%c🧠 Mapa Emocional Escolar', 'font-size: 20px; font-weight: bold; color: #6366f1;');
console.log('%cVersão 1.0 - Desenvolvido para Feira Científica', 'color: #64748b;');
console.log('%c\nFunções disponíveis no console:', 'font-weight: bold; margin-top: 10px;');
console.log('- exportData() : Exportar dados em JSON');
console.log('- clearAllData() : Limpar todos os dados');
console.log('- getSurveyResponses() : Ver respostas coletadas');
console.log('\nPara configurar a IA, adicione sua chave API do Google Gemini na constante GEMINI_API_KEY');
console.log('Obtenha gratuitamente em: https://makersuite.google.com/app/apikey');