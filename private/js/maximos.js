document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("formMaximos");
  const inputs = form.querySelectorAll("input");

  try {
    // Cargar máximos desde la BD
    const res = await fetch("/api/maximos");
    if (res.ok) {
      const data = await res.json();
      if (data) {
        if (data.temperatura) form.temperatura.value = data.temperatura;
        if (data.humedad?.min) form.humedad_min.value = data.humedad.min;
        if (data.humedad?.max) form.humedad_max.value = data.humedad.max;
        if (data.gas) form.gas.value = data.gas;
        if (data.luz) form.luz.value = data.luz;

        // Aplicar estilo gris a los valores precargados
        inputs.forEach((input) => {
          if (input.value) {
            input.classList.add("precargado");
          }
        });
      }
    }
  } catch (err) {
    console.error("Error cargando máximos:", err);
  }

  // Cuando el usuario escriba, cambiar el color a negro
  inputs.forEach((input) => {
    input.addEventListener("input", () => {
      input.classList.remove("precargado");
    });
  });

  // Guardar máximos
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const res = await fetch("/api/maximos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error("Error en la respuesta del servidor");

      const result = await res.json();
      document.getElementById("mensaje").innerText =
        result.mensaje || "Hubo un error, los datos no se guardaron";
    } catch (err) {
      console.error("Error:", err);
      document.getElementById("mensaje").innerText =
        "Hubo un error, los datos no se guardaron";
    }
  });
});
