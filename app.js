const APP = {
  packageAlias: 'emailAnalysisChat',
  maxHistory: 8,
  welcome:
    'Ask me about email CTR, clicks, sends, unsubscribe behavior, acquisition channels, or weekly trends. I will answer from rendered Domo evidence and include verification metadata.',
};

const chatLog = document.getElementById('chat-log');
const chatForm = document.getElementById('chat-form');
const questionInput = document.getElementById('question-input');
const sendButton = document.getElementById('send-button');
const clearButton = document.getElementById('clear-chat');
const promptButtons = Array.from(document.querySelectorAll('.prompt-chip'));

let history = [];
let chartCount = 0;

function appendMessage(role, text, extra = {}) {
  const message = document.createElement('article');
  message.className = `message ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text || '';
  message.appendChild(bubble);

  if (extra.error) {
    bubble.classList.add('error');
  }

  if (extra.chartSpec) {
    message.appendChild(renderChartCard(extra.chartSpec));
  }

  if (extra.verification || extra.evidence) {
    message.appendChild(renderVerification(extra));
  }

  chatLog.appendChild(message);
  chatLog.scrollTop = chatLog.scrollHeight;
  return message;
}

function renderVerification(payload) {
  const details = document.createElement('details');
  details.className = 'meta-card';

  const summary = document.createElement('summary');
  summary.textContent = 'Show evidence and verification';
  details.appendChild(summary);

  const grid = document.createElement('div');
  grid.className = 'meta-grid';

  const verification = payload.verification || {};
  const dataset = verification.dataset || {};
  const dateRange = verification.dateRange || {};
  const cards = Array.isArray(verification.cardsUsed)
    ? verification.cardsUsed.map((card) => card.title || card.id).join(', ')
    : '';

  [
    ['DataSet', dataset.name || 'Configured email performance dataset'],
    ['Date range', dateRange.label || 'Current quarter'],
    ['Cards used', cards || 'Rendered KPI evidence'],
    ['Metric rules', 'Sends = distinct send events; CTR = clicks / sends'],
  ].forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'meta-item';
    item.innerHTML = `<span>${label}</span><strong>${escapeHtml(value)}</strong>`;
    grid.appendChild(item);
  });

  details.appendChild(grid);

  if (Array.isArray(payload.evidence) && payload.evidence.length > 0) {
    const evidenceText = document.createElement('div');
    evidenceText.className = 'bubble';
    evidenceText.textContent = payload.evidence
      .map((item) => `${item.title}\n${item.summary || ''}`)
      .join('\n\n');
    details.appendChild(evidenceText);
  }

  return details;
}

function renderChartCard(spec) {
  const card = document.createElement('section');
  card.className = 'chart-card';

  const header = document.createElement('div');
  header.className = 'chart-header';

  const title = document.createElement('h3');
  title.textContent = spec.title || 'Generated chart';

  const button = document.createElement('button');
  button.className = 'download-chart';
  button.type = 'button';
  button.textContent = 'Download PNG';

  header.append(title, button);

  const frame = document.createElement('div');
  frame.className = 'chart-frame';
  const canvas = document.createElement('canvas');
  const canvasId = `chart-${chartCount += 1}`;
  canvas.id = canvasId;
  frame.appendChild(canvas);

  card.append(header, frame);

  requestAnimationFrame(() => {
    const chart = createChart(canvas, spec);
    button.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = `${slugify(spec.title || 'email-analysis-chart')}.png`;
      link.href = chart.toBase64Image('image/png', 1);
      link.click();
    });
  });

  return card;
}

function createChart(canvas, spec) {
  const type = spec.type || 'bar';
  const labels = Array.isArray(spec.labels) ? spec.labels : [];
  const datasets = Array.isArray(spec.datasets) ? spec.datasets : [];
  const hasPercent = datasets.some((dataset) => dataset.unit === 'percent');
  const hasValue = datasets.some((dataset) => dataset.unit !== 'percent');

  return new Chart(canvas, {
    type,
    data: {
      labels,
      datasets: datasets.map((dataset, index) => ({
        type: dataset.type || type,
        label: dataset.label || `Metric ${index + 1}`,
        data: dataset.values || [],
        borderColor: dataset.color || (index === 0 ? '#116466' : '#c98b2b'),
        backgroundColor: dataset.backgroundColor || (index === 0 ? 'rgba(17, 100, 102, 0.72)' : 'rgba(201, 139, 43, 0.62)'),
        borderWidth: 2,
        tension: 0.28,
        yAxisID: dataset.yAxisID || (dataset.unit === 'percent' ? 'percent' : 'value'),
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
        },
        tooltip: {
          callbacks: {
            label(context) {
              const dataset = datasets[context.datasetIndex] || {};
              const value = context.parsed.y;
              return `${context.dataset.label}: ${formatMetric(value, dataset.unit)}`;
            },
          },
        },
      },
      scales: {
        value: {
          axis: 'y',
          display: hasValue,
          beginAtZero: true,
          ticks: {
            callback(value) {
              return Number(value).toLocaleString('en-US');
            },
          },
        },
        percent: {
          axis: 'y',
          display: hasPercent,
          beginAtZero: true,
          position: 'right',
          grid: {
            drawOnChartArea: false,
          },
          ticks: {
            callback(value) {
              return `${Number(value).toFixed(1)}%`;
            },
          },
        },
      },
    },
  });
}

function formatMetric(value, unit) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value || '');
  if (unit === 'percent') return `${number.toFixed(2)}%`;
  return number.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function slugify(value) {
  return String(value || 'chart')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'chart';
}

function compactHistory() {
  return history.slice(-APP.maxHistory).map((item) => ({
    role: item.role,
    content: String(item.content || '').slice(0, 1200),
  }));
}

function normalizeResponse(response) {
  return response && response.response ? response.response : response;
}

async function askCopilot(question) {
  const payload = {
    question,
    history: compactHistory(),
    options: {
      includeChart: true,
    },
    model: null,
  };

  const raw = await domo.post(`/domo/codeengine/v2/packages/${APP.packageAlias}`, payload);
  const response = normalizeResponse(raw);

  if (response && response.error) {
    throw new Error(response.message || 'Code Engine returned an error.');
  }

  return response || {};
}

async function handleSubmit(event) {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  appendMessage('user', question);
  history.push({ role: 'user', content: question });

  questionInput.value = '';
  sendButton.disabled = true;
  const loading = appendMessage('assistant', 'Analyzing rendered Domo evidence...');

  try {
    const response = await askCopilot(question);
    loading.remove();
    const answer = response.answer || 'I could not generate an answer from the available evidence.';
    appendMessage('assistant', answer, response);
    history.push({ role: 'assistant', content: answer });
  } catch (error) {
    loading.remove();
    const message = error && error.message ? error.message : String(error);
    appendMessage('assistant', message, { error: true });
  } finally {
    sendButton.disabled = false;
    questionInput.focus();
  }
}

function resetChat() {
  history = [];
  chartCount = 0;
  chatLog.innerHTML = '';
  appendMessage('assistant', APP.welcome);
  questionInput.focus();
}

promptButtons.forEach((button) => {
  button.addEventListener('click', () => {
    questionInput.value = button.textContent.trim();
    questionInput.focus();
  });
});

questionInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener('submit', handleSubmit);
clearButton.addEventListener('click', resetChat);
resetChat();
