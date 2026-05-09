let codeengineRuntime;

try {
  codeengineRuntime = require('codeengine');
} catch (error) {
  codeengineRuntime = globalThis.codeengine;
}

const DATASET = {
  id: 'YOUR_EMAIL_PERFORMANCE_DATASET_ID',
  name: 'Your email performance dataset',
  rowCount: null,
};

const DEFAULT_DATE_RANGE = {
  start: '2026-01-01',
  end: '2026-03-31',
  label: 'Configured reporting period',
};

const CARDS = {
  performance: {
    id: 'YOUR_PERFORMANCE_CARD_ID',
    title: 'Email Performance Table',
  },
  trend: {
    id: 'YOUR_TREND_CARD_ID',
    title: 'Clicks and CTR By Date',
  },
  acquisition: {
    id: 'YOUR_ACQUISITION_CARD_ID',
    title: 'CTR by Acquisition Channels',
  },
};

const FIELD_CANDIDATES = {
  channel: ['Audience_Acquisition_Channel', 'Acquisition Channel', 'Channel', 'Source'],
  date: ['DateSent', 'Date Sent', 'Send Date', 'CalendarWeek', 'Week'],
  emailName: ['Name', 'Email Name', 'Campaign Name', 'Subject'],
};

const METRIC_DEFINITIONS = {
  sends: 'COUNT(DISTINCT send event id)',
  uniqueContacts: 'COUNT(DISTINCT contact id)',
  ctr: 'Clicks / COUNT(DISTINCT send event id)',
};

function safeText(value, max = 2000) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function isChinese(text) {
  return /[\u3400-\u9fff]/.test(String(text || ''));
}

function getDateRange(options) {
  const range = options && options.dateRange;
  if (
    range &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(range.start || '')) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(range.end || ''))
  ) {
    return {
      start: range.start,
      end: range.end,
      label: range.label || `${range.start} to ${range.end}`,
    };
  }

  return DEFAULT_DATE_RANGE;
}

function selectCards(question) {
  const normalized = String(question || '').toLowerCase();
  const selected = [];

  if (/channel|acquisition|source|来源|渠道/.test(normalized)) {
    selected.push(CARDS.acquisition);
  }

  if (/trend|week|weekly|date|over time|变化|趋势|每周|日期/.test(normalized)) {
    selected.push(CARDS.trend);
  }

  if (
    selected.length === 0 ||
    /email|best|top|perform|performance|ctr|click|send|unsubscribe|weak|strong|邮件|最好|最高|表现|点击|发送|退订/.test(
      normalized
    )
  ) {
    selected.push(CARDS.performance);
  }

  const seen = new Set();
  return selected.filter((card) => {
    if (seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  }).slice(0, 2);
}

function buildRenderBody(dateRange) {
  return {
    queryOverrides: {
      filters: [
        {
          column: 'et4ae5__DateSent__c',
          operand: 'BETWEEN',
          values: [dateRange.start, dateRange.end],
          dataType: 'DATE',
        },
      ],
    },
    width: 1200,
    height: 900,
    scale: 1,
    numTablePages: 1,
    treatLongsAsStrings: true,
    cardLoadContext: {},
  };
}

async function renderCard(card, dateRange) {
  if (!codeengineRuntime || !codeengineRuntime.sendRequest) {
    throw new Error('Code Engine runtime is not available.');
  }

  const rendered = await codeengineRuntime.sendRequest(
    'put',
    `/api/content/v1/cards/kpi/${card.id}/render?parts=title,data`,
    buildRenderBody(dateRange)
  );

  return {
    id: card.id,
    title: rendered && rendered.title ? rendered.title : card.title,
    rendered,
  };
}

function getDataBlock(renderedCard) {
  const datasources =
    renderedCard &&
    renderedCard.rendered &&
    renderedCard.rendered.chart &&
    renderedCard.rendered.chart.datasources;

  if (!datasources) return null;
  const source = Object.values(datasources)[0];
  return source && source.data ? source.data : null;
}

function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return null;
  const parsed = Number(value.replace(/[$,%\s,]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function recordFromRow(columns, row) {
  const record = {};
  columns.forEach((column, index) => {
    record[column] = row[index];
  });
  return record;
}

function recordsFromData(data) {
  if (!data || !Array.isArray(data.rows)) return [];
  const columns =
    Array.isArray(data.aliases) && data.aliases.length > 0
      ? data.aliases
      : data.columns || [];
  return data.rows.map((row) => recordFromRow(columns, row));
}

function metricValue(record, candidates) {
  for (const name of candidates) {
    const key = Object.keys(record).find(
      (candidate) => candidate.toLowerCase() === name.toLowerCase()
    );
    if (!key) continue;
    const number = toNumber(record[key]);
    if (number !== null) return number;
  }
  return null;
}

function fieldValue(record, candidates, fallback = '') {
  for (const name of candidates) {
    const key = Object.keys(record).find(
      (candidate) => candidate.toLowerCase() === name.toLowerCase()
    );
    if (key && record[key] !== undefined && record[key] !== null && record[key] !== '') {
      return record[key];
    }
  }
  return fallback;
}

function formatValue(value, unit) {
  const number = toNumber(value);
  if (number === null) return String(value || '');
  if (unit === 'percent') {
    const percent = Math.abs(number) <= 1 ? number * 100 : number;
    return `${percent.toFixed(2)}%`;
  }
  return number.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function summarizePerformance(records) {
  const topByCtr = [...records]
    .filter((record) => metricValue(record, ['Click Through Rate', 'CTR']) !== null)
    .sort(
      (a, b) =>
        metricValue(b, ['Click Through Rate', 'CTR']) -
        metricValue(a, ['Click Through Rate', 'CTR'])
    )
    .slice(0, 6);

  const topByClicks = [...records]
    .filter((record) => metricValue(record, ['Clicks']) !== null)
    .sort((a, b) => metricValue(b, ['Clicks']) - metricValue(a, ['Clicks']))
    .slice(0, 6);

  const highSendWeakCtr = [...records]
    .filter(
      (record) =>
        metricValue(record, ['# of Sends']) !== null &&
        metricValue(record, ['Click Through Rate', 'CTR']) !== null
    )
    .sort((a, b) => metricValue(b, ['# of Sends']) - metricValue(a, ['# of Sends']))
    .slice(0, 12)
    .sort(
      (a, b) =>
        metricValue(a, ['Click Through Rate', 'CTR']) -
        metricValue(b, ['Click Through Rate', 'CTR'])
    )
    .slice(0, 4);

  const formatRow = (record) =>
    `${fieldValue(record, FIELD_CANDIDATES.emailName, 'Unknown')} | sends ${formatValue(record['# of Sends'])} | clicks ${formatValue(record.Clicks)} | CTR ${formatValue(record['Click Through Rate'], 'percent')} | unsubscribe rate ${formatValue(record['Unsubscribe Rate'], 'percent')}`;

  return [
    `Rows rendered: ${records.length}`,
    `Top CTR rows:\n${topByCtr.map((record) => `- ${formatRow(record)}`).join('\n')}`,
    `Top click rows:\n${topByClicks.map((record) => `- ${formatRow(record)}`).join('\n')}`,
    `High-send weak-CTR rows:\n${highSendWeakCtr.map((record) => `- ${formatRow(record)}`).join('\n')}`,
  ].filter(Boolean).join('\n');
}

function summarizeGeneric(records, data) {
  const columns =
    Array.isArray(data && data.aliases) && data.aliases.length > 0
      ? data.aliases
      : data && data.columns
      ? data.columns
      : [];

  const lines = records.slice(0, 12).map((record) =>
    columns
      .filter((column) => record[column] !== undefined && record[column] !== '')
      .map((column) => {
        const value = /rate|ctr/i.test(column)
          ? formatValue(record[column], 'percent')
          : formatValue(record[column]);
        return `${column}: ${value}`;
      })
      .join(' | ')
  );

  return `Rows rendered: ${records.length}; columns: ${columns.join(', ')}\n${lines
    .map((line) => `- ${line}`)
    .join('\n')}`;
}

function summarizeAcquisition(records) {
  const topChannels = [...records]
    .filter((record) => metricValue(record, ['Click Through Rate']) !== null)
    .sort(
      (a, b) =>
        metricValue(b, ['Click Through Rate']) -
        metricValue(a, ['Click Through Rate'])
    )
    .slice(0, 12);

  return [
    `Rows rendered: ${records.length}`,
    'Top acquisition channels by CTR:',
    ...topChannels.map(
      (record) =>
        `- ${fieldValue(record, FIELD_CANDIDATES.channel, 'Unknown')} | CTR ${formatValue(record['Click Through Rate'], 'percent')}`
    ),
  ].join('\n');
}

function summarizeEvidence(renderedCards) {
  return renderedCards.map((card) => {
    const data = getDataBlock(card);
    const records = recordsFromData(data);
    const summary = card.id === CARDS.performance.id
      ? summarizePerformance(records)
      : card.id === CARDS.acquisition.id
      ? summarizeAcquisition(records)
      : summarizeGeneric(records, data);

    return {
      id: card.id,
      title: card.title,
      rowsRendered: records.length,
      summary,
    };
  });
}

function buildChartSpec(renderedCards, question) {
  const normalized = String(question || '').toLowerCase();
  const trendCard = renderedCards.find((card) => card.id === CARDS.trend.id);
  const acquisitionCard = renderedCards.find((card) => card.id === CARDS.acquisition.id);
  const performanceCard = renderedCards.find((card) => card.id === CARDS.performance.id);

  if (trendCard) {
    const records = recordsFromData(getDataBlock(trendCard));
    return {
      type: 'line',
      title: 'Clicks and CTR by week',
      labels: records.map((record) => fieldValue(record, FIELD_CANDIDATES.date, 'Unknown')),
      datasets: [
        {
          label: 'Clicks',
          values: records.map((record) => metricValue(record, ['Clicks']) || 0),
          unit: 'number',
          yAxisID: 'value',
          color: '#116466',
        },
        {
          label: 'CTR',
          values: records.map((record) => (metricValue(record, ['Click Through Rate']) || 0) * 100),
          unit: 'percent',
          yAxisID: 'percent',
          color: '#c98b2b',
        },
      ],
    };
  }

  if (acquisitionCard) {
    const records = recordsFromData(getDataBlock(acquisitionCard))
      .filter((record) => metricValue(record, ['Click Through Rate']) !== null)
      .sort(
        (a, b) =>
          metricValue(b, ['Click Through Rate']) -
          metricValue(a, ['Click Through Rate'])
      )
      .slice(0, 12);

    return {
      type: 'bar',
      title: 'CTR by acquisition channel',
      labels: records.map((record) => fieldValue(record, FIELD_CANDIDATES.channel, 'Unknown')),
      datasets: [
        {
          label: 'CTR',
          values: records.map((record) => (metricValue(record, ['Click Through Rate']) || 0) * 100),
          unit: 'percent',
          yAxisID: 'percent',
          color: '#116466',
        },
      ],
    };
  }

  if (performanceCard) {
    const metric = /click|点击/.test(normalized)
      ? 'Clicks'
      : /send|发送/.test(normalized)
      ? '# of Sends'
      : 'Click Through Rate';
    const unit = metric === 'Click Through Rate' ? 'percent' : 'number';
    const records = recordsFromData(getDataBlock(performanceCard))
      .filter((record) => metricValue(record, [metric]) !== null)
      .sort((a, b) => metricValue(b, [metric]) - metricValue(a, [metric]))
      .slice(0, 10);

    return {
      type: 'bar',
      title: `Top emails by ${metric}`,
      labels: records.map((record) => safeText(fieldValue(record, FIELD_CANDIDATES.emailName, 'Unknown'), 36)),
      datasets: [
        {
          label: metric,
          values: records.map((record) => {
            const value = metricValue(record, [metric]) || 0;
            return unit === 'percent' ? value * 100 : value;
          }),
          unit,
          yAxisID: unit === 'percent' ? 'percent' : 'value',
          color: '#116466',
        },
      ],
    };
  }

  return null;
}

function formatHistory(history) {
  if (!Array.isArray(history) || history.length === 0) return 'None';
  return history
    .slice(-6)
    .map((item) => `${item.role || 'unknown'}: ${safeText(item.content, 700)}`)
    .join('\n');
}

function normalizeAiOutput(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  if (typeof result.output === 'string') return result.output;
  if (typeof result.text === 'string') return result.text;
  if (typeof result.response === 'string') return result.response;
  if (Array.isArray(result.choices) && result.choices[0]) {
    return (
      result.choices[0].text ||
      (result.choices[0].message && result.choices[0].message.content) ||
      ''
    );
  }
  return JSON.stringify(result);
}

function buildPrompt(question, history, evidence, dateRange) {
  const language = isChinese(question) ? 'Chinese' : 'English';

  return `You are an email performance analysis copilot for Domo.

Answer language: ${language}.

Use only the rendered Domo evidence below. Do not invent data. Do not mention raw rows, private contact records, or SQL. If the evidence does not answer the question, say what is missing.

Metric rules:
- Email sends always mean ${METRIC_DEFINITIONS.sends}.
- Unique contacts always mean ${METRIC_DEFINITIONS.uniqueContacts}.
- Click Through Rate means clicks divided by distinct sends.
- Distinguish correlation, trend, and causation.

Default evidence scope:
- DataSet: ${DATASET.name} (${DATASET.id})
- Date range: ${dateRange.label} (${dateRange.start} to ${dateRange.end})

Recent conversation:
${formatHistory(history)}

Rendered evidence:
${evidence.map((card) => `Card: ${card.title} (${card.id})\n${card.summary}`).join('\n\n')}

User question:
${safeText(question, 2000)}

Output format:
- Start with the direct answer in 1-2 sentences.
- Then "Key findings" with 2-4 bullets and exact metrics.
- Then "Verification" with cards used, date range, and metric definitions.
- Then "Limitations" only if evidence is incomplete.`;
}

async function generateAnswer(question, history, evidence, dateRange, model) {
  const body = {
    input: buildPrompt(question, history, evidence, dateRange),
    promptTemplate: { template: '${input}' },
    modelConfiguration: {
      temperature: 0.15,
      max_tokens: 950,
    },
  };

  if (model) {
    body.model = model;
  }

  if (!codeengineRuntime || !codeengineRuntime.sendRequest) {
    throw new Error('Code Engine runtime is not available.');
  }

  const result = await codeengineRuntime.sendRequest('post', 'api/ai/v1/text/generation', body);
  return normalizeAiOutput(result);
}

async function emailAnalysisChat(question, history = [], options = {}, model = null) {
  const safeQuestion = safeText(question, 2000);
  if (!safeQuestion) {
    return {
      error: true,
      message: 'Question is required.',
    };
  }

  const dateRange = getDateRange(options || {});
  const cards = selectCards(safeQuestion);
  const renderedCards = [];
  const renderErrors = [];

  for (const card of cards) {
    try {
      renderedCards.push(await renderCard(card, dateRange));
    } catch (error) {
      renderErrors.push({
        id: card.id,
        title: card.title,
        message: error && error.message ? error.message : String(error),
      });
    }
  }

  if (renderedCards.length === 0) {
    return {
      error: true,
      message: `No evidence cards rendered successfully. ${renderErrors
        .map((item) => `${item.title}: ${item.message}`)
        .join('; ')}`,
    };
  }

  const evidence = summarizeEvidence(renderedCards);
  const answer = await generateAnswer(safeQuestion, history || [], evidence, dateRange, model);
  const chartSpec = options && options.includeChart === false
    ? null
    : buildChartSpec(renderedCards, safeQuestion);

  return {
    error: false,
    answer,
    chartSpec,
    evidence,
    verification: {
      dataset: DATASET,
      dateRange,
      cardsUsed: renderedCards.map((card) => ({
        id: card.id,
        title: card.title,
      })),
      metricDefinitions: {
        sends: METRIC_DEFINITIONS.sends,
        uniqueContacts: METRIC_DEFINITIONS.uniqueContacts,
        ctr: METRIC_DEFINITIONS.ctr,
      },
      renderErrors,
    },
  };
}

module.exports = { emailAnalysisChat };
