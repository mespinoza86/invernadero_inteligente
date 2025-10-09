let chartTemperatura, chartHumedad, chartHumedad2, chartGas, chartLuz;
let maximos = {};
let ultimasLecturasGrafico = [];
let ultimasLecturasTabla = [];
let chartCount = 20;
let tableCount = 20;

const selectChartCount = document.getElementById("selectChartCount");
const selectTableCount = document.getElementById("selectTableCount");
const updateChartBtn = document.getElementById("updateChartBtn");
const updateTableBtn = document.getElementById("updateTableBtn");
const toggleTableCheckbox = document.getElementById("toggleTable");
const tableWrapper = document.getElementById("tableWrapper");

// ==========================
// Cargar máximos al inicio
// ==========================
async function cargarMaximos() {
  try {
    const res = await fetch("/api/maximos");
    maximos = await res.json();
  } catch (err) {
    console.error("Error cargando valores máximos:", err);
    maximos = { temperatura: 28, humedad: { min: 40, max: 60 }, gas: 300, luz: 60 };
  }
}

// ==========================
// Actualizar gráficos
// ==========================
async function actualizarGraficos() {
  try {
    const limit = chartCount > 0 ? chartCount : 0;
    const res = await fetch(`/api/lecturas?limit=${limit}`);
    const data = await res.json();
    ultimasLecturasGrafico = data;

    actualizarGrafico("chartTemperatura", "Temperatura (°C)", data.map(d => new Date(d.fecha_hora).toLocaleString()), data.map(d => d.temperatura), "red", chartTemperatura);
    actualizarGrafico("chartHumedad", "Humedad (%)", data.map(d => new Date(d.fecha_hora).toLocaleString()), data.map(d => d.humedad), "blue", chartHumedad);
    actualizarGrafico("chartHumedad2", "Humedad 2 (%)", data.map(d => new Date(d.fecha_hora).toLocaleString()), data.map(d => d.agua), "purple", chartHumedad2);
    actualizarGrafico("chartGas", "Gas (ppm)", data.map(d => new Date(d.fecha_hora).toLocaleString()), data.map(d => d.gas), "orange", chartGas);
    actualizarGrafico("chartLuz", "Luz (%)", data.map(d => new Date(d.fecha_hora).toLocaleString()), data.map(d => d.luz), "green", chartLuz);

    if (data.length > 0) mostrarDatosRecientes(data[0]);
  } catch (err) {
    console.error("Error actualizando gráficos:", err);
  }
}

// ==========================
// Actualizar tabla
// ==========================
async function actualizarTablaTabla() {
  try {
    const limit = tableCount > 0 ? tableCount : 0;
    const res = await fetch(`/api/lecturas?limit=${limit}`);
    const data = await res.json();
    ultimasLecturasTabla = data;

    const tbody = document.querySelector("#tabla-sensores tbody");
    tbody.innerHTML = "";

    data.forEach((lectura) => {
      const fila = document.createElement("tr");
      const fecha = new Date(lectura.fecha_hora).toLocaleString();
      fila.innerHTML = `
        <td>${fecha}</td>
        <td>${lectura.temperatura.toFixed(2)}</td>
        <td>${lectura.humedad.toFixed(2)}</td>
        <td>${lectura.agua.toFixed(2)}</td>
        <td>${lectura.luz.toFixed(2)}</td>
        <td>${lectura.gas.toFixed(2)}</td>
      `;

      if (maximos.temperatura && lectura.temperatura > maximos.temperatura) fila.cells[1].style.backgroundColor = "#ffcccc";

      const humedadAlta = lectura.humedad > maximos.humedad.max;
      const humedad2Alta = lectura.agua > maximos.humedad.max;
      if (humedadAlta && humedad2Alta) {
        fila.cells[2].style.backgroundColor = "#cce5ff";
        fila.cells[3].style.backgroundColor = "#cce5ff";
      }

      if (maximos.gas && lectura.gas > maximos.gas) fila.cells[5].style.backgroundColor = "#ffe5b4";
      if (maximos.luz && lectura.luz > maximos.luz) fila.cells[4].style.backgroundColor = "#fff9b0";

      tbody.appendChild(fila);
    });
  } catch (err) {
    console.error("Error actualizando tabla:", err);
  }
}

// ==========================
// Panel Datos Recientes
// ==========================
function mostrarDatosRecientes(latest) {
  const updateItem = (id, valor, excedido, max) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("red-alert", excedido);
    el.innerHTML = excedido 
      ? `${valor} <span class="max">(Máx: ${max})</span>` 
      : valor;
  };

  const humedadAlta = latest.humedad > maximos.humedad.max;
  const humedad2Alta = latest.agua > maximos.humedad.max;
  const humedadExcedida = humedadAlta && humedad2Alta;

  updateItem("latest-temperatura", `Temperatura: ${latest.temperatura.toFixed(2)} °C`, latest.temperatura > maximos.temperatura, maximos.temperatura);
  updateItem("latest-humedad", `Humedad: ${latest.humedad.toFixed(2)} %`, humedadExcedida, maximos.humedad.max);
  updateItem("latest-humedad2", `Humedad_2: ${latest.agua.toFixed(2)} %`, humedadExcedida, maximos.humedad.max);
  updateItem("latest-luz", `Luz: ${latest.luz.toFixed(2)} %`, maximos.luz && latest.luz > maximos.luz, maximos.luz);
  updateItem("latest-gas", `Gas: ${latest.gas.toFixed(2)}`, latest.gas > maximos.gas, maximos.gas);
}

// ==========================
// Gráficos
// ==========================
function actualizarGrafico(id, label, labels, data, color, chartInstance) {
  if (!chartInstance) {
    const ctx = document.getElementById(id).getContext("2d");
    chartInstance = new Chart(ctx, {
      type: "line",
      data: { labels, datasets: [{ label, data, borderColor: color, fill: false, tension: 0.3, pointRadius: 3 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: { duration: 400 }, plugins: { legend: { display: true } }, scales: { x: { display: false } } }
    });
    if (id === "chartTemperatura") chartTemperatura = chartInstance;
    if (id === "chartHumedad") chartHumedad = chartInstance;
    if (id === "chartHumedad2") chartHumedad2 = chartInstance;
    if (id === "chartGas") chartGas = chartInstance;
    if (id === "chartLuz") chartLuz = chartInstance;
  } else {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.update();
  }
}

// ==========================
// Botones de actualización
// ==========================
updateChartBtn.addEventListener("click", () => {
  chartCount = selectChartCount.value === "all" ? 0 : parseInt(selectChartCount.value);
  actualizarGraficos();
});

updateTableBtn.addEventListener("click", () => {
  tableCount = selectTableCount.value === "all" ? 0 : parseInt(selectTableCount.value);
  actualizarTablaTabla();
});

// ==========================
// Toggle tabla
// ==========================
toggleTableCheckbox.addEventListener("change", () => {
  tableWrapper.style.display = toggleTableCheckbox.checked ? "none" : "block";
});

// ==========================
// Toggle gráficas individuales
// ==========================
document.querySelectorAll(".chart-toggle").forEach(checkbox => {
  checkbox.addEventListener("change", () => {
    const card = document.getElementById(`card-${checkbox.dataset.target}`);
    if (card) {
      card.style.display = checkbox.checked ? "block" : "none";
    }
  });
});

// ==========================
// Inicializar
// ==========================
window.onload = async () => {
  await cargarMaximos();
  actualizarGraficos();
  actualizarTablaTabla();

  setInterval(() => {
    if (ultimasLecturasGrafico.length > 0) mostrarDatosRecientes(ultimasLecturasGrafico[0]);
  }, 1000);
};
