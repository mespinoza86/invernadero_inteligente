let chartTemperatura, chartHumedad, chartGas, chartLuz;
let maximos = {}; 
let ultimasLecturas = []; // Guardar últimas lecturas para refrescar

async function cargarMaximos() {
  try {
    const res = await fetch("/api/maximos");
    maximos = await res.json();
  } catch (err) {
    console.error("Error cargando valores máximos:", err);
    // Valores por defecto si no hay datos
    maximos = {
      temperatura: 28,
      humedad: { min: 40, max: 60 },
      gas: 300,
      luz: 20,
    };
  }
}

async function cargarLecturas() {
  try {
    const res = await fetch("/api/lecturas");
    let data = await res.json();

    // Mantener solo los últimos 20 registros
    data = data.slice(0, 20);

    // Comparar si los datos son iguales a los anteriores
    if (JSON.stringify(data) === JSON.stringify(ultimasLecturas)) return;

    // Guardar los nuevos datos
    ultimasLecturas = data;

    // Actualizar tabla
    const tbody = document.querySelector("#tabla-sensores tbody");
    tbody.innerHTML = "";

    const fechas = [];
    const temperaturas = [];
    const humedades = [];
    const gases = [];
    const luces = [];

    data.forEach((lectura) => {
      const fila = document.createElement("tr");
      const fecha = new Date(lectura.fecha_hora).toLocaleString();

      fila.innerHTML = `
        <td>${fecha}</td>
        <td>${lectura.temperatura.toFixed(2)}</td>
        <td>${lectura.agua.toFixed(2)}</td>
        <td>${lectura.luz.toFixed(2)}</td>
        <td>${lectura.humedad.toFixed(2)}</td>
        <td>${lectura.gas.toFixed(2)}</td>
      `;

      // Colorear celdas según máximos/minimos
      if (maximos.temperatura && lectura.temperatura > maximos.temperatura)
        fila.cells[1].style.backgroundColor = "#ffcccc"; 

      if (maximos.humedad) {
        if (lectura.humedad < maximos.humedad.min || lectura.humedad > maximos.humedad.max)
          fila.cells[4].style.backgroundColor = "#cce5ff"; 
      }

      if (maximos.gas && lectura.gas > maximos.gas)
        fila.cells[5].style.backgroundColor = "#ffe5b4"; 

      if (maximos.luz && lectura.luz < maximos.luz)
        fila.cells[3].style.backgroundColor = "#fff9b0"; 

      tbody.appendChild(fila);

      // Guardar datos para las gráficas
      fechas.unshift(fecha);
      temperaturas.unshift(lectura.temperatura);
      humedades.unshift(lectura.humedad);
      gases.unshift(lectura.gas);
      luces.unshift(lectura.luz);
    });

    // Actualizar gráficas
    renderChart("chartTemperatura", "Temperatura (°C)", fechas, temperaturas, "red", chartTemperatura);
    renderChart("chartHumedad", "Humedad (%)", fechas, humedades, "blue", chartHumedad);
    renderChart("chartGas", "Gas (ppm)", fechas, gases, "orange", chartGas);
    renderChart("chartLuz", "Luz (%)", fechas, luces, "green", chartLuz);

  } catch (err) {
    console.error("Error cargando lecturas:", err);
  }
}

function renderChart(id, label, labels, data, color, chartInstance) {
  const ctx = document.getElementById(id).getContext("2d");

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: label,
          data: data,
          borderColor: color,
          fill: false, // solo línea
          tension: 0.3,
          pointRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 800, // duración de la animación (ms)
        easing: "easeOutQuart" // animación suave
      },
      plugins: {
        legend: { display: true, position: "top" },
      },
      scales: {
        x: { display: false },
      },
    },
  });

  if (id === "chartTemperatura") chartTemperatura = chartInstance;
  if (id === "chartHumedad") chartHumedad = chartInstance;
  if (id === "chartGas") chartGas = chartInstance;
  if (id === "chartLuz") chartLuz = chartInstance;
}

// Inicializar
window.onload = async () => {
  await cargarMaximos();
  cargarLecturas();

  // Revisar continuamente si hay nuevos datos
  setInterval(cargarLecturas, 1000);
};
