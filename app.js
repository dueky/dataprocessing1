const GRADE_COLORS = { S: "#fbbf24", A: "#34d399", B: "#60a5fa", C: "#f87171" };
const GRADE_ORDER = ["S", "A", "B", "C"];

let allEmployees = [];
let charts = {};

const $ = (id) => document.getElementById(id);

function formatSalary(n) {
  if (n >= 1e8) return `${(n / 1e8).toFixed(1)}억`;
  return `${Math.round(n / 1e4).toLocaleString()}만`;
}

function formatNum(n, digits = 1) {
  return Number(n).toFixed(digits);
}

function avg(arr, key) {
  if (!arr.length) return 0;
  return arr.reduce((s, r) => s + r[key], 0) / arr.length;
}

function groupBy(arr, key) {
  return arr.reduce((acc, row) => {
    const k = row[key];
    (acc[k] = acc[k] || []).push(row);
    return acc;
  }, {});
}

function getFiltered() {
  const dept = $("filterDept").value;
  const title = $("filterTitle").value;
  const grade = $("filterGrade").value;
  const search = $("searchName").value.trim().toLowerCase();

  return allEmployees.filter((e) => {
    if (dept && e["부서"] !== dept) return false;
    if (title && e["직함"] !== title) return false;
    if (grade && e["성과 평가 등급"] !== grade) return false;
    if (search) {
      const hay = `${e["이름"]}${e["사원번호"]}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function computeStats(rows) {
  const gradeCounts = Object.fromEntries(GRADE_ORDER.map((g) => [g, 0]));
  rows.forEach((r) => { gradeCounts[r["성과 평가 등급"]]++; });

  const deptStats = Object.entries(groupBy(rows, "부서")).map(([부서, list]) => ({
    부서,
    인원: list.length,
    KPI: avg(list, "KPI 달성도(%)"),
    프로젝트: avg(list, "프로젝트 완수율(%)"),
    MBO: avg(list, "MBO 목표 달성도(%)"),
    역량: avg(list, "역량 평가 점수"),
    연봉: avg(list, "연봉(원)"),
  }));

  const titleStats = Object.entries(groupBy(rows, "직함")).map(([직함, list]) => ({
    직함,
    인원: list.length,
    KPI: avg(list, "KPI 달성도(%)"),
    역량: avg(list, "역량 평가 점수"),
    연봉: avg(list, "연봉(원)"),
  }));

  const gradeStats = GRADE_ORDER.map((g) => {
    const list = rows.filter((r) => r["성과 평가 등급"] === g);
    return {
      "성과 평가 등급": g,
      인원: list.length,
      KPI: list.length ? avg(list, "KPI 달성도(%)") : 0,
      프로젝트: list.length ? avg(list, "프로젝트 완수율(%)") : 0,
      MBO: list.length ? avg(list, "MBO 목표 달성도(%)") : 0,
      역량: list.length ? avg(list, "역량 평가 점수") : 0,
      연봉: list.length ? avg(list, "연봉(원)") : 0,
    };
  });

  return {
    total: rows.length,
    avg_kpi: avg(rows, "KPI 달성도(%)"),
    avg_project: avg(rows, "프로젝트 완수율(%)"),
    avg_mbo: avg(rows, "MBO 목표 달성도(%)"),
    avg_competency: avg(rows, "역량 평가 점수"),
    avg_salary: avg(rows, "연봉(원)"),
    grade_counts: gradeCounts,
    dept_stats: deptStats,
    title_stats: titleStats,
    grade_stats: gradeStats,
  };
}

function updateKpis(stats) {
  $("kpiTotal").textContent = stats.total;
  $("kpiAvg").textContent = formatNum(stats.avg_kpi);
  $("kpiProject").textContent = formatNum(stats.avg_project);
  $("kpiMbo").textContent = formatNum(stats.avg_mbo);
  $("kpiCompetency").textContent = formatNum(stats.avg_competency, 2);
  $("kpiSalary").textContent = formatSalary(stats.avg_salary);
  $("totalBadge").textContent = `전체 ${allEmployees.length}명`;
}

function chartDefaults() {
  Chart.defaults.color = "#94a3b8";
  Chart.defaults.borderColor = "rgba(148,163,184,0.12)";
  Chart.defaults.font.family = "'Noto Sans KR', sans-serif";
}

function destroyChart(key) {
  if (charts[key]) {
    charts[key].destroy();
    charts[key] = null;
  }
}

function updateGradeChart(stats) {
  destroyChart("grade");
  const ctx = $("gradeChart").getContext("2d");
  charts.grade = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: GRADE_ORDER,
      datasets: [{
        data: GRADE_ORDER.map((g) => stats.grade_counts[g]),
        backgroundColor: GRADE_ORDER.map((g) => GRADE_COLORS[g]),
        borderWidth: 0,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: {
        legend: { position: "bottom", labels: { padding: 16, usePointStyle: true } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const total = stats.total || 1;
              const pct = ((ctx.raw / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${ctx.raw}명 (${pct}%)`;
            },
          },
        },
      },
    },
  });
}

function updateDeptChart(stats) {
  destroyChart("dept");
  const labels = stats.dept_stats.map((d) => d.부서);
  const ctx = $("deptChart").getContext("2d");
  charts.dept = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "KPI 달성도", data: stats.dept_stats.map((d) => d.KPI), backgroundColor: "rgba(56,189,248,0.75)", borderRadius: 6 },
        { label: "프로젝트 완수율", data: stats.dept_stats.map((d) => d.프로젝트), backgroundColor: "rgba(129,140,248,0.75)", borderRadius: 6 },
        { label: "MBO 달성도", data: stats.dept_stats.map((d) => d.MBO), backgroundColor: "rgba(52,211,153,0.75)", borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } },
        x: { grid: { display: false } },
      },
      plugins: { legend: { position: "top" } },
    },
  });
}

function updateGradeBarChart(stats) {
  destroyChart("gradeBar");
  const labels = stats.grade_stats.map((g) => g["성과 평가 등급"]);
  const ctx = $("gradeBarChart").getContext("2d");
  charts.gradeBar = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "KPI", data: stats.grade_stats.map((g) => g.KPI), backgroundColor: "rgba(56,189,248,0.7)", borderRadius: 4 },
        { label: "프로젝트", data: stats.grade_stats.map((g) => g.프로젝트), backgroundColor: "rgba(129,140,248,0.7)", borderRadius: 4 },
        { label: "MBO", data: stats.grade_stats.map((g) => g.MBO), backgroundColor: "rgba(52,211,153,0.7)", borderRadius: 4 },
        { label: "역량(×20)", data: stats.grade_stats.map((g) => g.역량 * 20), backgroundColor: "rgba(251,191,36,0.7)", borderRadius: 4 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, max: 100 },
        x: { grid: { display: false } },
      },
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              if (ctx.dataset.label === "역량(×20)") {
                return ` 역량: ${formatNum(ctx.raw / 20, 2)}점`;
              }
              return ` ${ctx.dataset.label}: ${formatNum(ctx.raw)}%`;
            },
          },
        },
      },
    },
  });
}

function updateTitleChart(stats) {
  destroyChart("title");
  const labels = stats.title_stats.map((t) => t.직함);
  const ctx = $("titleChart").getContext("2d");
  charts.title = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "평균 연봉 (억)",
          data: stats.title_stats.map((t) => t.연봉 / 1e8),
          backgroundColor: "rgba(56,189,248,0.6)",
          borderRadius: 6,
          yAxisID: "y",
        },
        {
          label: "역량 점수",
          data: stats.title_stats.map((t) => t.역량),
          type: "line",
          borderColor: "#fbbf24",
          backgroundColor: "#fbbf24",
          pointRadius: 5,
          yAxisID: "y1",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { position: "left", title: { display: true, text: "연봉 (억)" }, beginAtZero: true },
        y1: { position: "right", min: 2, max: 5, grid: { drawOnChartArea: false }, title: { display: true, text: "역량" } },
        x: { grid: { display: false } },
      },
    },
  });
}

function updateScatterChart(rows) {
  destroyChart("scatter");
  const ctx = $("scatterChart").getContext("2d");
  const datasets = GRADE_ORDER.map((g) => {
    const subset = rows.filter((r) => r["성과 평가 등급"] === g);
    return {
      label: `${g}등급`,
      data: subset.map((r) => ({
        x: r["KPI 달성도(%)"],
        y: r["프로젝트 완수율(%)"],
        r: Math.max(4, r["역량 평가 점수"] * 3),
        name: r["이름"],
        mbo: r["MBO 목표 달성도(%)"],
      })),
      backgroundColor: GRADE_COLORS[g] + "99",
      borderColor: GRADE_COLORS[g],
    };
  }).filter((d) => d.data.length > 0);

  charts.scatter = new Chart(ctx, {
    type: "bubble",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: "KPI 달성도 (%)" }, min: 45, max: 105 },
        y: { title: { display: true, text: "프로젝트 완수율 (%)" }, min: 45, max: 105 },
      },
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const p = ctx.raw;
              return [
                ` ${p.name}`,
                ` KPI: ${formatNum(p.x)}%`,
                ` 프로젝트: ${formatNum(p.y)}%`,
                ` MBO: ${formatNum(p.mbo)}%`,
              ];
            },
          },
        },
      },
    },
  });
}

function buildInsights(rows, stats) {
  const list = $("insightList");
  list.innerHTML = "";

  if (!rows.length) {
    list.innerHTML = "<li>필터 조건에 맞는 데이터가 없습니다.</li>";
    return;
  }

  const topKpi = [...rows].sort((a, b) => b["KPI 달성도(%)"] - a["KPI 달성도(%)"])[0];
  const topDept = [...stats.dept_stats].sort((a, b) => b.KPI - a.KPI)[0];
  const topGrade = GRADE_ORDER.reduce((best, g) =>
    stats.grade_counts[g] > (stats.grade_counts[best] || 0) ? g : best, "S");
  const sRatio = ((stats.grade_counts.S / stats.total) * 100).toFixed(0);
  const lowMbo = rows.filter((r) => r["MBO 목표 달성도(%)"] < 60).length;

  const items = [
    [`최고 KPI`, `${topKpi["이름"]} (${topKpi["부서"]}) — KPI ${formatNum(topKpi["KPI 달성도(%)"])}%`],
    [`부서 1위`, `${topDept.부서} — 평균 KPI ${formatNum(topDept.KPI)}% (인원 ${topDept.인원}명)`],
    [`등급 분포`, `${topGrade}등급이 ${stats.grade_counts[topGrade]}명으로 가장 많음 · S등급 비율 ${sRatio}%`],
    [`MBO 주의`, `MBO 60% 미만 ${lowMbo}명 — 목표 재설정 또는 지원 검토 필요`],
    [`평균 성과`, `KPI ${formatNum(stats.avg_kpi)}% · 프로젝트 ${formatNum(stats.avg_project)}% · 역량 ${formatNum(stats.avg_competency, 2)}점`],
  ];

  items.forEach(([label, text]) => {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${label}</strong><span>${text}</span>`;
    list.appendChild(li);
  });
}

function renderTable(rows) {
  const sortKey = $("sortBy").value;
  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (typeof av === "number") return bv - av;
    return String(av).localeCompare(String(bv), "ko");
  });

  $("tableCount").textContent = `${sorted.length}명 표시 중`;
  const tbody = $("tableBody");
  tbody.innerHTML = sorted.map((r) => {
    const g = r["성과 평가 등급"];
    return `<tr>
      <td class="num">${r["사원번호"]}</td>
      <td>${r["이름"]}</td>
      <td>${r["직함"]}</td>
      <td>${r["부서"]}</td>
      <td class="num">${formatSalary(r["연봉(원)"])}</td>
      <td class="num">${formatNum(r["KPI 달성도(%)"])}%</td>
      <td class="num">${formatNum(r["프로젝트 완수율(%)"])}%</td>
      <td class="num">${formatNum(r["MBO 목표 달성도(%)"])}%</td>
      <td class="num">${formatNum(r["역량 평가 점수"], 2)}</td>
      <td><span class="grade-pill grade-pill--${g}">${g}</span></td>
    </tr>`;
  }).join("");
}

function refresh() {
  const rows = getFiltered();
  const stats = computeStats(rows);
  updateKpis(stats);
  updateGradeChart(stats);
  updateDeptChart(stats);
  updateGradeBarChart(stats);
  updateTitleChart(stats);
  updateScatterChart(rows);
  buildInsights(rows, stats);
  renderTable(rows);
}

function populateFilters(summary) {
  const fill = (el, values) => {
    values.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      el.appendChild(opt);
    });
  };
  fill($("filterDept"), summary.departments);
  fill($("filterTitle"), summary.titles);
  fill($("filterGrade"), summary.grades);
}

function bindEvents() {
  ["filterDept", "filterTitle", "filterGrade", "sortBy"].forEach((id) => {
    $(id).addEventListener("change", refresh);
  });
  $("searchName").addEventListener("input", refresh);
  $("resetFilters").addEventListener("click", () => {
    $("filterDept").value = "";
    $("filterTitle").value = "";
    $("filterGrade").value = "";
    $("searchName").value = "";
    refresh();
  });
}

async function init() {
  chartDefaults();
  try {
    const res = await fetch("/api/data");
    if (!res.ok) throw new Error("API 응답 오류");
    const data = await res.json();
    allEmployees = data.employees;
    populateFilters(data.summary);
    $("updatedAt").textContent = `기준: 성과급데이터.xlsx · ${allEmployees.length}명`;
    bindEvents();
    refresh();
  } catch (err) {
    $("updatedAt").textContent = "데이터 로드 실패 — server.py 실행 후 새로고침";
    console.error(err);
  } finally {
    $("loading").classList.add("is-hidden");
  }
}

document.addEventListener("DOMContentLoaded", init);
