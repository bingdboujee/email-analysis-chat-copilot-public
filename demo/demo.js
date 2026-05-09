const chatLog = document.querySelector("#chat-log");
const form = document.querySelector("#chat-form");
const input = document.querySelector("#question-input");

const syntheticResponses = [
  {
    question: "Which demo campaigns drove the strongest CTR last quarter?",
    answer:
      "The Spring Welcome Series led the demo dataset at 8.4% CTR, followed by Research Update Brief at 7.1% and Monthly Impact Digest at 6.6%.\n\nKey findings\n- Spring Welcome Series: 18.4K sends, 1,546 clicks, 8.4% CTR.\n- Research Update Brief: 12.9K sends, 916 clicks, 7.1% CTR.\n- Event Reminder A: high reach at 31.2K sends, but lower 3.9% CTR.\n\nVerification\nSynthetic cards used: DEMO-CARD-01 and DEMO-CARD-02. Date range: Jan 1-Mar 31, 2026. CTR = clicks / sends.",
    chart: true,
  },
  {
    question: "What should the team focus on next week?",
    answer:
      "Focus on scaling the welcome-series pattern while tightening the high-send reminder audience.\n\nRecommended actions\n- Reuse the shorter subject format from Spring Welcome Series.\n- Segment Event Reminder A before the next send to reduce broad low-intent reach.\n- Keep Research Update Brief as a benchmark for education-focused content.\n\nLimitations\nThis is synthetic portfolio data, so recommendations show the workflow rather than production results.",
    chart: false,
  },
];

const chartData = [
  { label: "Spring Welcome", ctr: 8.4, color: "#116466" },
  { label: "Research Brief", ctr: 7.1, color: "#2f8f88" },
  { label: "Impact Digest", ctr: 6.6, color: "#c98b2b" },
  { label: "Event Reminder", ctr: 3.9, color: "#b85b55" },
  { label: "Newsletter", ctr: 3.4, color: "#8b9c98" },
];

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function appendMessage(role, text, options = {}) {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  article.appendChild(bubble);

  if (options.typing) {
    article.classList.add("typing");
    bubble.innerHTML = "<i></i><i></i><i></i>";
  }

  if (options.chart) {
    article.appendChild(renderChartCard());
  }

  if (options.verification) {
    article.appendChild(renderVerification());
  }

  chatLog.appendChild(article);
  window.requestAnimationFrame(() => {
    article.classList.add("visible");
    article.scrollIntoView({ block: "end", behavior: "smooth" });
  });
  window.setTimeout(() => {
    article.scrollIntoView({ block: "end", behavior: "smooth" });
  }, 260);
  return article;
}

function renderChartCard() {
  const card = document.createElement("section");
  card.className = "chart-card";
  card.innerHTML = `
    <header>
      <div>
        <h2>Top demo campaigns by CTR</h2>
        <p>Synthetic email performance evidence</p>
      </div>
      <strong>Q1 2026</strong>
    </header>
    <div class="chart-wrap">
      <canvas width="720" height="280" aria-label="Synthetic CTR bar chart"></canvas>
    </div>
  `;

  window.requestAnimationFrame(() => drawChart(card.querySelector("canvas")));
  return card;
}

function drawChart(canvas) {
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const padding = { top: 20, right: 28, bottom: 54, left: 48 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxCtr = 10;

  context.clearRect(0, 0, width, height);
  context.font = "13px Inter, system-ui, sans-serif";
  context.strokeStyle = "#d8e0dc";
  context.lineWidth = 1;

  for (let tick = 0; tick <= maxCtr; tick += 2) {
    const y = padding.top + plotHeight - (tick / maxCtr) * plotHeight;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    context.fillStyle = "#60706d";
    context.fillText(`${tick}%`, 8, y + 4);
  }

  const gap = 18;
  const barWidth = (plotWidth - gap * (chartData.length - 1)) / chartData.length;
  chartData.forEach((item, index) => {
    const x = padding.left + index * (barWidth + gap);
    const barHeight = (item.ctr / maxCtr) * plotHeight;
    const y = padding.top + plotHeight - barHeight;

    context.fillStyle = item.color;
    roundRect(context, x, y, barWidth, barHeight, 7);
    context.fill();

    context.fillStyle = "#14201f";
    context.font = "700 14px Inter, system-ui, sans-serif";
    context.fillText(`${item.ctr.toFixed(1)}%`, x + 6, y - 8);

    context.save();
    context.translate(x + 4, height - 18);
    context.rotate(-0.42);
    context.fillStyle = "#60706d";
    context.font = "12px Inter, system-ui, sans-serif";
    context.fillText(item.label, 0, 0);
    context.restore();
  });
}

function roundRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function renderVerification() {
  const card = document.createElement("section");
  card.className = "verification-card";
  card.innerHTML = `
    <div class="verification-grid">
      <div>
        <span>Dataset</span>
        <strong>Synthetic Email Performance</strong>
      </div>
      <div>
        <span>Privacy</span>
        <strong>No raw rows or customer records</strong>
      </div>
      <div>
        <span>Metric rule</span>
        <strong>CTR = clicks / sends</strong>
      </div>
    </div>
  `;
  return card;
}

async function typeQuestion(question) {
  input.focus();
  input.value = "";
  for (const character of question) {
    input.value += character;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(18);
  }
}

async function submitQuestion(question, response) {
  await typeQuestion(question);
  await wait(280);
  appendMessage("user", question);
  input.value = "";

  const typing = appendMessage("assistant", "", { typing: true });
  await wait(900);
  typing.remove();

  appendMessage("assistant", response.answer, {
    chart: response.chart,
    verification: true,
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  const response = syntheticResponses[0];
  appendMessage("user", question);
  input.value = "";
  appendMessage("assistant", response.answer, {
    chart: true,
    verification: true,
  });
});

async function autoplay() {
  await wait(800);
  for (const item of syntheticResponses) {
    await submitQuestion(item.question, item);
    await wait(item.chart ? 2400 : 1600);
  }
  await wait(1200);
  window.__demoDone = true;
}

if (new URLSearchParams(window.location.search).get("autoplay") === "1") {
  autoplay();
}
